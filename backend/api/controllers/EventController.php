<?php
declare(strict_types=1);

/**
 * UniEvents — Event Management Controller
 * Handles public discovery, event details, organizer/admin CRUD, secure banner uploads, and status transitions.
 */
final class EventController
{
    public const ALLOWED_CATEGORIES = ['Workshop', 'Seminar', 'Hackathon', 'Cultural', 'Competition'];
    public const ALLOWED_STATUSES = ['upcoming', 'ongoing', 'completed', 'cancelled'];
    public const ALLOWED_CERT_POLICIES = ['attended_only', 'all_registered'];

    private const SUMMARY_COLUMNS = '
        event_id, created_by, organizer_name, organizer_department,
        title, description, category, venue, event_date, start_time, end_time,
        reg_deadline, max_seats, banner_url, cert_policy, status,
        certificates_issued, created_at, registered_count, attended_count, seats_left
    ';

    /**
     * GET /api/events
     * Public discovery feed querying vw_event_summary with optional category, status, search, and mine filters.
     */
    public static function list(): never
    {
        $pdo = Database::getConnection();
        $authUser = AuthMiddleware::authenticate(false);

        $where = [];
        $params = [];

        $category = Validator::sanitizeString($_GET['category'] ?? '');
        if ($category !== '' && strtolower($category) !== 'all') {
            if (!in_array($category, self::ALLOWED_CATEGORIES, true)) {
                Response::validationError(['category' => 'Unsupported event category filter.']);
            }
            $where[] = 'category = :category';
            $params[':category'] = $category;
        }

        $status = strtolower(Validator::sanitizeString($_GET['status'] ?? ''));
        if ($status !== '' && $status !== 'all') {
            if (!in_array($status, self::ALLOWED_STATUSES, true)) {
                Response::validationError(['status' => 'Unsupported event status filter.']);
            }
            $where[] = 'status = :status';
            $params[':status'] = $status;
        }

        $search = Validator::sanitizeString($_GET['search'] ?? '');
        if ($search !== '') {
            $like = '%' . $search . '%';
            $where[] = '(title LIKE :search_title OR venue LIKE :search_venue OR organizer_department LIKE :search_dept)';
            $params[':search_title'] = $like;
            $params[':search_venue'] = $like;
            $params[':search_dept']  = $like;
        }

        $mine = ($_GET['mine'] ?? '') === '1' || ($_GET['mine'] ?? '') === 'true';
        if ($mine) {
            if ($authUser === null) {
                Response::error('Authentication required to filter your managed events.', 401);
            }
            if (!in_array($authUser['role'], ['organizer', 'admin'], true)) {
                Response::error('Only organizers and administrators can list managed events.', 403);
            }
            // Organizers strictly see their own events; admins can view own with mine=1 or all without mine
            if ($authUser['role'] === 'organizer') {
                $where[] = 'created_by = :created_by';
                $params[':created_by'] = (int) $authUser['user_id'];
            }
        }

        $sql = 'SELECT ' . self::SUMMARY_COLUMNS . ' FROM vw_event_summary';
        if ($where !== []) {
            $sql .= ' WHERE ' . implode(' AND ', $where);
        }
        $sql .= ' ORDER BY event_date ASC, start_time ASC';

        $stmt = $pdo->prepare($sql);
        $stmt->execute($params);
        $rows = $stmt->fetchAll();

        // Batch-lookup current user registrations in a single query (zero N+1)
        $userRegMap = [];
        if ($authUser !== null && $rows !== []) {
            $eventIds = array_map(static fn (array $r): int => (int) $r['event_id'], $rows);
            $placeholders = [];
            $regParams = [':user_id' => (int) $authUser['user_id']];
            foreach ($eventIds as $idx => $eid) {
                $key = ':eid_' . $idx;
                $placeholders[] = $key;
                $regParams[$key] = $eid;
            }

            $regStmt = $pdo->prepare(
                'SELECT event_id, reg_id, ticket_code, is_attended
                 FROM registrations
                 WHERE user_id = :user_id AND event_id IN (' . implode(', ', $placeholders) . ')'
            );
            $regStmt->execute($regParams);
            foreach ($regStmt->fetchAll() as $regRow) {
                $userRegMap[(int) $regRow['event_id']] = [
                    'reg_id'      => (int) $regRow['reg_id'],
                    'ticket_code' => $regRow['ticket_code'],
                    'is_attended' => (int) $regRow['is_attended'],
                ];
            }
        }

        $events = array_map(
            static function (array $row) use ($userRegMap): array {
                $formatted = self::formatEventSummary($row);
                $formatted['user_registration'] = $userRegMap[$formatted['event_id']] ?? null;
                return $formatted;
            },
            $rows
        );

        Response::success('Events retrieved successfully.', [
            'events' => $events,
            'total'  => count($events),
        ]);
    }

    /**
     * GET /api/events/{id}
     * Public event details endpoint; attaches user_registration when a valid Bearer JWT is supplied.
     */
    public static function show(int $eventId): never
    {
        if ($eventId <= 0) {
            Response::error('Invalid event identifier.', 400);
        }

        $pdo = Database::getConnection();
        $event = self::fetchEventSummaryById($pdo, $eventId);
        if ($event === null) {
            Response::error('Event not found.', 404);
        }

        $userRegistration = null;
        $authUser = AuthMiddleware::authenticate(false);
        if ($authUser !== null) {
            $regStmt = $pdo->prepare(
                'SELECT reg_id, ticket_code, is_attended, checkin_method, checked_in_at, registered_at
                 FROM registrations
                 WHERE event_id = :event_id AND user_id = :user_id
                 LIMIT 1'
            );
            $regStmt->execute([
                ':event_id' => $eventId,
                ':user_id'  => (int) $authUser['user_id'],
            ]);
            $regRow = $regStmt->fetch();
            if ($regRow) {
                $userRegistration = [
                    'reg_id'         => (int) $regRow['reg_id'],
                    'ticket_code'    => $regRow['ticket_code'],
                    'is_attended'    => (int) $regRow['is_attended'],
                    'checkin_method' => $regRow['checkin_method'],
                    'checked_in_at'  => $regRow['checked_in_at'],
                    'registered_at'  => $regRow['registered_at'],
                ];
            }
        }

        $event['user_registration'] = $userRegistration;

        Response::success('Event details retrieved.', [
            'event' => $event,
        ]);
    }

    /**
     * POST /api/events
     * Protected (organizer, admin). Supports multipart/form-data (with optional banner) or JSON.
     */
    public static function create(): never
    {
        $authUser = AuthMiddleware::requireRoles(['organizer', 'admin']);
        $allowedKeys = [
            'title',
            'description',
            'category',
            'venue',
            'event_date',
            'start_time',
            'end_time',
            'reg_deadline',
            'max_seats',
            'cert_policy',
        ];

        $payload = self::extractPayload($allowedKeys);
        $validated = self::validateEventFields($payload, true);

        $bannerUrl = null;
        if (self::hasBannerUpload()) {
            $bannerUrl = self::storeBannerUpload($_FILES['banner']);
        }

        $pdo = Database::getConnection();
        try {
            $stmt = $pdo->prepare(
                'INSERT INTO events (
                    created_by, title, description, category, venue,
                    event_date, start_time, end_time, reg_deadline,
                    max_seats, banner_url, cert_policy, status
                 ) VALUES (
                    :created_by, :title, :description, :category, :venue,
                    :event_date, :start_time, :end_time, :reg_deadline,
                    :max_seats, :banner_url, :cert_policy, :status
                 )'
            );
            $stmt->execute([
                ':created_by'   => (int) $authUser['user_id'],
                ':title'        => $validated['title'],
                ':description'  => $validated['description'],
                ':category'     => $validated['category'],
                ':venue'        => $validated['venue'],
                ':event_date'   => $validated['event_date'],
                ':start_time'   => $validated['start_time'],
                ':end_time'     => $validated['end_time'],
                ':reg_deadline' => $validated['reg_deadline'],
                ':max_seats'    => $validated['max_seats'],
                ':banner_url'   => $bannerUrl,
                ':cert_policy'  => $validated['cert_policy'],
                ':status'       => 'upcoming',
            ]);
        } catch (Throwable $e) {
            if ($bannerUrl !== null) {
                self::deleteBannerFile($bannerUrl);
            }
            throw $e;
        }

        $eventId = (int) $pdo->lastInsertId();
        $created = self::fetchEventSummaryById($pdo, $eventId);

        Response::success('Event created successfully.', [
            'event' => $created,
        ], 201);
    }

    /**
     * PUT /api/events/{id} (or POST /api/events/{id} with _method=PUT for multipart banner replacement)
     * Protected (organizer owner or admin). Enforces max_seats >= registered_count.
     */
    public static function update(int $eventId): never
    {
        if ($eventId <= 0) {
            Response::error('Invalid event identifier.', 400);
        }

        $authUser = AuthMiddleware::requireRoles(['organizer', 'admin']);
        $pdo = Database::getConnection();

        $existing = self::fetchEventSummaryById($pdo, $eventId);
        if ($existing === null) {
            Response::error('Event not found.', 404);
        }

        AuthMiddleware::requireEventOwnership($authUser, (int) $existing['created_by']);

        if (in_array($existing['status'], ['cancelled', 'completed'], true)) {
            Response::error(
                'Completed or cancelled events cannot be modified.',
                409
            );
        }

        $allowedKeys = [
            'title',
            'description',
            'category',
            'venue',
            'event_date',
            'start_time',
            'end_time',
            'reg_deadline',
            'max_seats',
            'cert_policy',
            '_method',
        ];

        $payload = self::extractPayload($allowedKeys);
        $dateChanged = isset($payload['event_date']) && trim((string) $payload['event_date']) !== $existing['event_date'];
        $validated = self::validateEventFields($payload, $dateChanged);

        if ($validated['max_seats'] < (int) $existing['registered_count']) {
            Response::validationError([
                'max_seats' => sprintf(
                    'Maximum seats cannot be lower than current registrations (%d).',
                    (int) $existing['registered_count']
                ),
            ]);
        }

        $newBannerUrl = $existing['banner_url'];
        $uploadedBannerUrl = null;
        if (self::hasBannerUpload()) {
            $uploadedBannerUrl = self::storeBannerUpload($_FILES['banner']);
            $newBannerUrl = $uploadedBannerUrl;
        }

        try {
            $stmt = $pdo->prepare(
                'UPDATE events
                 SET title = :title,
                     description = :description,
                     category = :category,
                     venue = :venue,
                     event_date = :event_date,
                     start_time = :start_time,
                     end_time = :end_time,
                     reg_deadline = :reg_deadline,
                     max_seats = :max_seats,
                     banner_url = :banner_url,
                     cert_policy = :cert_policy
                 WHERE event_id = :event_id'
            );
            $stmt->execute([
                ':title'        => $validated['title'],
                ':description'  => $validated['description'],
                ':category'     => $validated['category'],
                ':venue'        => $validated['venue'],
                ':event_date'   => $validated['event_date'],
                ':start_time'   => $validated['start_time'],
                ':end_time'     => $validated['end_time'],
                ':reg_deadline' => $validated['reg_deadline'],
                ':max_seats'    => $validated['max_seats'],
                ':banner_url'   => $newBannerUrl,
                ':cert_policy'  => $validated['cert_policy'],
                ':event_id'     => $eventId,
            ]);
        } catch (Throwable $e) {
            if ($uploadedBannerUrl !== null) {
                self::deleteBannerFile($uploadedBannerUrl);
            }
            throw $e;
        }

        // Safely remove replaced banner file after DB commit succeeds
        if ($uploadedBannerUrl !== null && $existing['banner_url'] !== null) {
            self::deleteBannerFile($existing['banner_url']);
        }

        // Log governance override when edited by an admin
        if ($authUser['role'] === 'admin') {
            AuditLogger::log(
                $pdo,
                (int) $authUser['user_id'],
                'ADMIN_EVENT_UPDATED',
                'events',
                $eventId,
                [
                    'title'      => $validated['title'],
                    'created_by' => (int) $existing['created_by'],
                ]
            );
        }

        $updated = self::fetchEventSummaryById($pdo, $eventId);

        Response::success('Event updated successfully.', [
            'event' => $updated,
        ]);
    }

    /**
     * PATCH /api/events/{id}/status
     * Protected (organizer owner or admin). Transitions lifecycle status and logs cancellations.
     */
    public static function changeStatus(int $eventId): never
    {
        if ($eventId <= 0) {
            Response::error('Invalid event identifier.', 400);
        }

        $authUser = AuthMiddleware::requireRoles(['organizer', 'admin']);
        $pdo = Database::getConnection();

        $existing = self::fetchEventSummaryById($pdo, $eventId);
        if ($existing === null) {
            Response::error('Event not found.', 404);
        }

        AuthMiddleware::requireEventOwnership($authUser, (int) $existing['created_by']);

        $body = Validator::parseJsonBody(['status']);
        $errors = [];
        $nextStatus = Validator::validateEnum(
            $body,
            'status',
            'Status',
            self::ALLOWED_STATUSES,
            $errors
        );

        if ($errors !== [] || $nextStatus === null) {
            Response::validationError($errors);
        }

        $currentStatus = $existing['status'];
        if ($currentStatus === $nextStatus) {
            Response::success('Event status is already up to date.', ['event' => $existing]);
        }

        $allowedTransitions = [
            'upcoming'  => ['ongoing', 'completed', 'cancelled'],
            'ongoing'   => ['completed', 'cancelled'],
            'completed' => [],
            'cancelled' => [],
        ];

        if (!in_array($nextStatus, $allowedTransitions[$currentStatus] ?? [], true)) {
            Response::error(
                "Cannot transition event status from '{$currentStatus}' to '{$nextStatus}'.",
                409
            );
        }

        $stmt = $pdo->prepare('UPDATE events SET status = :status WHERE event_id = :event_id');
        $stmt->execute([
            ':status'   => $nextStatus,
            ':event_id' => $eventId,
        ]);

        if ($nextStatus === 'cancelled') {
            AuditLogger::log(
                $pdo,
                (int) $authUser['user_id'],
                'EVENT_CANCELLED',
                'events',
                $eventId,
                [
                    'title'           => $existing['title'],
                    'previous_status' => $currentStatus,
                ]
            );
        }

        $updated = self::fetchEventSummaryById($pdo, $eventId);

        Response::success("Event status updated to {$nextStatus}.", [
            'event' => $updated,
        ]);
    }

    /**
     * Extract and strictly whitelist payload from multipart/form-data or JSON.
     */
    private static function extractPayload(array $allowedKeys): array
    {
        $contentType = strtolower($_SERVER['CONTENT_TYPE'] ?? '');
        if (str_contains($contentType, 'multipart/form-data')) {
            $unexpected = array_diff(array_keys($_POST), $allowedKeys);
            if ($unexpected !== []) {
                $errors = [];
                foreach ($unexpected as $field) {
                    $errors[(string) $field] = 'Unexpected field is not permitted.';
                }
                Response::error('Request contains unsupported fields.', 400, $errors);
            }
            return $_POST;
        }

        return Validator::parseJsonBody($allowedKeys);
    }

    /**
     * Validate all event fields and temporal rules using Validator.php.
     */
    private static function validateEventFields(array $payload, bool $requireFutureDate): array
    {
        $errors = [];

        $title       = Validator::requireString($payload, 'title', 'Event title', 3, 200, $errors);
        $description = Validator::requireString($payload, 'description', 'Description', 10, 5000, $errors, true);
        $category    = Validator::validateEnum($payload, 'category', 'Category', self::ALLOWED_CATEGORIES, $errors);
        $venue       = Validator::requireString($payload, 'venue', 'Venue', 2, 150, $errors);
        $maxSeats    = Validator::validateInt($payload, 'max_seats', 'Maximum seats', 1, 100000, $errors);
        $certPolicy  = Validator::validateEnum(
            $payload,
            'cert_policy',
            'Certificate policy',
            self::ALLOWED_CERT_POLICIES,
            $errors,
            'attended_only'
        );

        $eventDate   = Validator::sanitizeString($payload['event_date'] ?? '');
        $startTime   = Validator::sanitizeString($payload['start_time'] ?? '');
        $endTime     = Validator::sanitizeString($payload['end_time'] ?? '');
        $regDeadline = Validator::sanitizeString($payload['reg_deadline'] ?? '');

        Validator::validateEventSchedule(
            $eventDate,
            $startTime,
            $endTime,
            $regDeadline,
            $errors,
            $requireFutureDate
        );

        if ($errors !== []) {
            Response::validationError($errors);
        }

        return [
            'title'        => $title,
            'description'  => $description,
            'category'     => $category,
            'venue'        => $venue,
            'event_date'   => $eventDate,
            'start_time'   => self::normalizeTime($startTime),
            'end_time'     => self::normalizeTime($endTime),
            'reg_deadline' => self::normalizeDateTime($regDeadline),
            'max_seats'    => (int) $maxSeats,
            'cert_policy'  => $certPolicy,
        ];
    }

    private static function normalizeTime(string $time): string
    {
        return strlen($time) === 5 ? $time . ':00' : $time;
    }

    private static function normalizeDateTime(string $dateTime): string
    {
        $normalized = str_replace('T', ' ', trim($dateTime));
        return strlen($normalized) === 16 ? $normalized . ':00' : $normalized;
    }

    private static function hasBannerUpload(): bool
    {
        return isset($_FILES['banner'])
            && is_array($_FILES['banner'])
            && ($_FILES['banner']['error'] ?? UPLOAD_ERR_NO_FILE) !== UPLOAD_ERR_NO_FILE;
    }

    /**
     * Validate binary MIME via finfo_file() and save banner with random 32-char hex filename.
     */
    private static function storeBannerUpload(array $file): string
    {
        $check = Validator::validateUploadedImage($file);
        if (!$check['valid']) {
            Response::validationError(['banner' => $check['error']]);
        }

        $uploadDir = realpath(__DIR__ . '/../uploads/banners');
        if ($uploadDir === false || !is_writable($uploadDir)) {
            Response::error('Banner upload directory is unavailable.', 500);
        }

        $filename = bin2hex(random_bytes(16)) . '.' . $check['extension'];
        $destination = $uploadDir . DIRECTORY_SEPARATOR . $filename;

        if (!move_uploaded_file((string) $file['tmp_name'], $destination)) {
            Response::error('Failed to store uploaded banner image.', 500);
        }

        return '/api/uploads/banners/' . $filename;
    }

    /**
     * Safely delete an existing banner file strictly inside uploads/banners/.
     */
    private static function deleteBannerFile(string $bannerUrl): void
    {
        $basename = basename($bannerUrl);
        if ($basename === '' || !preg_match('/^[a-f0-9]{32}\.(jpg|png|webp)$/i', $basename)) {
            return;
        }

        $uploadDir = realpath(__DIR__ . '/../uploads/banners');
        if ($uploadDir === false) {
            return;
        }

        $targetPath = realpath($uploadDir . DIRECTORY_SEPARATOR . $basename);
        if ($targetPath !== false && str_starts_with($targetPath, $uploadDir) && is_file($targetPath)) {
            @unlink($targetPath);
        }
    }

    private static function fetchEventSummaryById(PDO $pdo, int $eventId): ?array
    {
        $stmt = $pdo->prepare(
            'SELECT ' . self::SUMMARY_COLUMNS . ' FROM vw_event_summary WHERE event_id = :event_id LIMIT 1'
        );
        $stmt->execute([':event_id' => $eventId]);
        $row = $stmt->fetch();

        return $row ? self::formatEventSummary($row) : null;
    }

    private static function formatEventSummary(array $row): array
    {
        return [
            'event_id'             => (int) $row['event_id'],
            'created_by'           => (int) $row['created_by'],
            'organizer_name'       => $row['organizer_name'],
            'organizer_department' => $row['organizer_department'],
            'title'                => $row['title'],
            'description'          => $row['description'],
            'category'             => $row['category'],
            'venue'                => $row['venue'],
            'event_date'           => $row['event_date'],
            'start_time'           => $row['start_time'],
            'end_time'             => $row['end_time'],
            'reg_deadline'         => $row['reg_deadline'],
            'max_seats'            => (int) $row['max_seats'],
            'banner_url'           => $row['banner_url'],
            'cert_policy'          => $row['cert_policy'],
            'status'               => $row['status'],
            'certificates_issued'  => (int) $row['certificates_issued'],
            'created_at'           => $row['created_at'],
            'registered_count'     => (int) $row['registered_count'],
            'attended_count'       => (int) $row['attended_count'],
            'seats_left'           => max(0, (int) $row['seats_left']),
        ];
    }
}
