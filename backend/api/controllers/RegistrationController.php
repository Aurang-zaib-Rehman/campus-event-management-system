<?php
declare(strict_types=1);

/**
 * UniEvents — Registration, Cryptographic QR Ticketing & Gate Check-In Controller
 */
final class RegistrationController
{
    /**
     * POST /api/events/{id}/register
     * Protected (participant, organizer).
     * Runs inside an InnoDB transaction with SELECT ... FOR UPDATE row locking to prevent overbooking.
     */
    public static function register(int $eventId): never
    {
        if ($eventId <= 0) {
            Response::error('Invalid event identifier.', 400);
        }

        $authUser = AuthMiddleware::requireRoles(['participant', 'organizer']);
        $userId = (int) $authUser['user_id'];
        $pdo = Database::getConnection();

        $pdo->beginTransaction();
        try {
            // Row-level InnoDB lock on target event row to serialize concurrent last-seat bookings
            $eventStmt = $pdo->prepare(
                'SELECT event_id, created_by, title, venue, event_date, start_time, end_time,
                        max_seats, reg_deadline, status, (NOW() > reg_deadline) AS is_deadline_passed
                 FROM events
                 WHERE event_id = :event_id
                 FOR UPDATE'
            );
            $eventStmt->execute([':event_id' => $eventId]);
            $event = $eventStmt->fetch();

            if (!$event) {
                self::rollbackAndError($pdo, 'Event not found.', 404);
            }

            if ((int) $event['created_by'] === $userId) {
                self::rollbackAndError($pdo, 'Organizers cannot register for their own event.', 403);
            }

            if (!in_array($event['status'], ['upcoming', 'ongoing'], true)) {
                self::rollbackAndError($pdo, 'Registrations are closed for this event.', 409);
            }

            if ((int) $event['is_deadline_passed'] === 1) {
                self::rollbackAndError($pdo, 'The registration deadline for this event has passed.', 409);
            }

            // Prevent duplicate registration cleanly before checking capacity
            $dupStmt = $pdo->prepare(
                'SELECT reg_id FROM registrations WHERE event_id = :event_id AND user_id = :user_id LIMIT 1'
            );
            $dupStmt->execute([
                ':event_id' => $eventId,
                ':user_id'  => $userId,
            ]);
            if ($dupStmt->fetch()) {
                self::rollbackAndError($pdo, 'You are already registered for this event.', 409);
            }

            // Count booked seats under the active row lock
            $countStmt = $pdo->prepare(
                'SELECT COUNT(*) AS booked_count FROM registrations WHERE event_id = :event_id'
            );
            $countStmt->execute([':event_id' => $eventId]);
            $bookedCount = (int) $countStmt->fetchColumn();

            if ($bookedCount >= (int) $event['max_seats']) {
                self::rollbackAndError($pdo, 'Event has reached maximum seat capacity.', 409);
            }

            // Generate cryptographically secure 64-char SHA-256 QR token
            $ticketCode = hash('sha256', random_bytes(32) . ':' . $eventId . ':' . $userId);

            $insertStmt = $pdo->prepare(
                'INSERT INTO registrations (event_id, user_id, ticket_code)
                 VALUES (:event_id, :user_id, :ticket_code)'
            );
            $insertStmt->execute([
                ':event_id'    => $eventId,
                ':user_id'     => $userId,
                ':ticket_code' => $ticketCode,
            ]);

            $regId = (int) $pdo->lastInsertId();
            $pdo->commit();

            Response::success('Registration confirmed. Your Digital Event Pass is ready.', [
                'registration' => [
                    'reg_id'      => $regId,
                    'event_id'    => $eventId,
                    'event_title' => $event['title'],
                    'ticket_code' => $ticketCode,
                    'is_attended' => 0,
                    'seats_left'  => max(0, (int) $event['max_seats'] - ($bookedCount + 1)),
                ],
            ], 201);
        } catch (PDOException $e) {
            if ($pdo->inTransaction()) {
                $pdo->rollBack();
            }
            if ($e->getCode() === '23000') {
                Response::error('You are already registered for this event.', 409);
            }
            throw $e;
        } catch (Throwable $e) {
            if ($pdo->inTransaction()) {
                $pdo->rollBack();
            }
            throw $e;
        }
    }

    /**
     * DELETE /api/events/{id}/register
     * Protected (participant, organizer). Releases booked seat prior to deadline and check-in.
     */
    public static function cancel(int $eventId): never
    {
        if ($eventId <= 0) {
            Response::error('Invalid event identifier.', 400);
        }

        $authUser = AuthMiddleware::requireRoles(['participant', 'organizer']);
        $userId = (int) $authUser['user_id'];
        $pdo = Database::getConnection();

        $stmt = $pdo->prepare(
            'SELECT r.reg_id, r.is_attended, e.status, e.reg_deadline,
                    (NOW() >= e.reg_deadline) AS is_deadline_passed
             FROM registrations r
             JOIN events e ON r.event_id = e.event_id
             WHERE r.event_id = :event_id AND r.user_id = :user_id
             LIMIT 1'
        );
        $stmt->execute([
            ':event_id' => $eventId,
            ':user_id'  => $userId,
        ]);
        $row = $stmt->fetch();

        if (!$row) {
            Response::error('Active registration not found for this event.', 404);
        }

        if ((int) $row['is_attended'] === 1) {
            Response::error('Cannot cancel registration after attendance has been checked in.', 409);
        }

        if ((int) $row['is_deadline_passed'] === 1) {
            Response::error('Cancellation is closed because the registration deadline has passed.', 409);
        }

        $delStmt = $pdo->prepare('DELETE FROM registrations WHERE reg_id = :reg_id');
        $delStmt->execute([':reg_id' => (int) $row['reg_id']]);

        Response::success('Registration cancelled and seat released.', [
            'event_id' => $eventId,
            'reg_id'   => (int) $row['reg_id'],
        ]);
    }

    /**
     * GET /api/participant/tickets
     * Protected (participant, organizer). Returns all Digital Event Passes for the authenticated user.
     */
    public static function myTickets(): never
    {
        $authUser = AuthMiddleware::requireRoles(['participant', 'organizer']);
        $pdo = Database::getConnection();

        $stmt = $pdo->prepare(
            'SELECT
                r.reg_id,
                r.event_id,
                r.ticket_code,
                r.is_attended,
                r.checkin_method,
                r.checked_in_at,
                r.registered_at,
                e.title AS event_title,
                e.category AS event_category,
                e.venue AS event_venue,
                e.event_date,
                e.start_time,
                e.end_time,
                e.reg_deadline,
                e.status AS event_status,
                e.cert_policy,
                (NOW() >= e.reg_deadline) AS is_deadline_passed,
                org.full_name AS organizer_name,
                org.department AS organizer_department
             FROM registrations r
             JOIN events e ON r.event_id = e.event_id
             JOIN users org ON e.created_by = org.user_id
             WHERE r.user_id = :user_id
             ORDER BY e.event_date ASC, e.start_time ASC'
        );
        $stmt->execute([':user_id' => (int) $authUser['user_id']]);

        $tickets = array_map(
            static function (array $row) use ($authUser): array {
                $isAttended = (int) $row['is_attended'];
                $deadlinePassed = (int) $row['is_deadline_passed'] === 1;
                $eventActive = in_array($row['event_status'], ['upcoming', 'ongoing'], true);

                return [
                    'reg_id'               => (int) $row['reg_id'],
                    'event_id'             => (int) $row['event_id'],
                    'ticket_code'          => $row['ticket_code'],
                    'is_attended'          => $isAttended,
                    'checkin_method'       => $row['checkin_method'],
                    'checked_in_at'        => $row['checked_in_at'],
                    'registered_at'        => $row['registered_at'],
                    'event_title'          => $row['event_title'],
                    'event_category'       => $row['event_category'],
                    'event_venue'          => $row['event_venue'],
                    'event_date'           => $row['event_date'],
                    'start_time'           => $row['start_time'],
                    'end_time'             => $row['end_time'],
                    'reg_deadline'         => $row['reg_deadline'],
                    'event_status'         => $row['event_status'],
                    'cert_policy'          => $row['cert_policy'],
                    'organizer_name'       => $row['organizer_name'],
                    'organizer_department' => $row['organizer_department'],
                    'can_cancel'           => ($isAttended === 0 && !$deadlinePassed && $eventActive),
                    'participant'          => [
                        'full_name'  => $authUser['full_name'],
                        'reg_no'     => $authUser['reg_no'],
                        'department' => $authUser['department'],
                        'email'      => $authUser['email'],
                    ],
                ];
            },
            $stmt->fetchAll()
        );

        Response::success('Digital passes retrieved.', [
            'tickets' => $tickets,
            'total'   => count($tickets),
        ]);
    }

    /**
     * GET /api/events/{id}/roster
     * Protected (organizer owner or admin). Supports ?search= and ?attendance= filters.
     */
    public static function roster(int $eventId): never
    {
        if ($eventId <= 0) {
            Response::error('Invalid event identifier.', 400);
        }

        $authUser = AuthMiddleware::requireRoles(['organizer', 'admin']);
        $pdo = Database::getConnection();

        $eventStmt = $pdo->prepare(
            'SELECT event_id, created_by, organizer_name, organizer_department, title, category,
                    venue, event_date, start_time, end_time, max_seats, cert_policy, status,
                    certificates_issued, registered_count, attended_count, seats_left
             FROM vw_event_summary
             WHERE event_id = :event_id
             LIMIT 1'
        );
        $eventStmt->execute([':event_id' => $eventId]);
        $event = $eventStmt->fetch();

        if (!$event) {
            Response::error('Event not found.', 404);
        }

        AuthMiddleware::requireEventOwnership($authUser, (int) $event['created_by']);

        $where = ['r.event_id = :event_id'];
        $params = [':event_id' => $eventId];

        $search = Validator::sanitizeString($_GET['search'] ?? '');
        if ($search !== '') {
            $like = '%' . $search . '%';
            $where[] = '(u.full_name LIKE :search_name OR u.reg_no LIKE :search_reg OR u.email LIKE :search_email)';
            $params[':search_name']  = $like;
            $params[':search_reg']   = $like;
            $params[':search_email'] = $like;
        }

        $attendance = strtolower(Validator::sanitizeString($_GET['attendance'] ?? ''));
        if ($attendance === 'attended') {
            $where[] = 'r.is_attended = 1';
        } elseif ($attendance === 'pending') {
            $where[] = 'r.is_attended = 0';
        } elseif ($attendance !== '' && $attendance !== 'all') {
            Response::validationError(['attendance' => 'Attendance filter must be all, attended, or pending.']);
        }

        $rosterSql = '
            SELECT
                r.reg_id,
                r.event_id,
                r.user_id,
                r.is_attended,
                r.checkin_method,
                r.checked_in_at,
                r.registered_at,
                u.full_name,
                u.email,
                u.reg_no,
                u.department,
                chk.full_name AS checked_in_by_name
            FROM registrations r
            JOIN users u ON r.user_id = u.user_id
            LEFT JOIN users chk ON r.checked_in_by = chk.user_id
            WHERE ' . implode(' AND ', $where) . '
            ORDER BY r.is_attended DESC, r.registered_at ASC
        ';

        $rosterStmt = $pdo->prepare($rosterSql);
        $rosterStmt->execute($params);

        $attendees = array_map(
            static fn (array $row): array => [
                'reg_id'             => (int) $row['reg_id'],
                'event_id'           => (int) $row['event_id'],
                'user_id'            => (int) $row['user_id'],
                'full_name'          => $row['full_name'],
                'email'              => $row['email'],
                'reg_no'             => $row['reg_no'],
                'department'         => $row['department'],
                'is_attended'        => (int) $row['is_attended'],
                'checkin_method'     => $row['checkin_method'],
                'checked_in_at'      => $row['checked_in_at'],
                'checked_in_by_name' => $row['checked_in_by_name'],
                'registered_at'      => $row['registered_at'],
            ],
            $rosterStmt->fetchAll()
        );

        Response::success('Event roster retrieved.', [
            'event' => [
                'event_id'            => (int) $event['event_id'],
                'title'               => $event['title'],
                'category'            => $event['category'],
                'venue'               => $event['venue'],
                'event_date'          => $event['event_date'],
                'start_time'          => $event['start_time'],
                'end_time'            => $event['end_time'],
                'cert_policy'         => $event['cert_policy'],
                'status'              => $event['status'],
                'certificates_issued' => (int) $event['certificates_issued'],
            ],
            'summary' => [
                'max_seats'        => (int) $event['max_seats'],
                'registered_count' => (int) $event['registered_count'],
                'attended_count'   => (int) $event['attended_count'],
                'seats_left'       => max(0, (int) $event['seats_left']),
            ],
            'attendees' => $attendees,
        ]);
    }

    /**
     * POST /api/events/{id}/checkin
     * Protected (organizer owner or admin).
     * Accepts { ticket_code } (QR gate scan) OR { reg_id } (manual roster check-in).
     */
    public static function checkIn(int $eventId): never
    {
        if ($eventId <= 0) {
            Response::error('Invalid event identifier.', 400);
        }

        $authUser = AuthMiddleware::requireRoles(['organizer', 'admin']);
        $pdo = Database::getConnection();

        $eventStmt = $pdo->prepare(
            'SELECT event_id, created_by, title, status FROM events WHERE event_id = :event_id LIMIT 1'
        );
        $eventStmt->execute([':event_id' => $eventId]);
        $event = $eventStmt->fetch();

        if (!$event) {
            Response::error('Event not found.', 404);
        }

        AuthMiddleware::requireEventOwnership($authUser, (int) $event['created_by']);

        if ($event['status'] === 'cancelled') {
            Response::error('Gate check-in is disabled for cancelled events.', 409);
        }

        $body = Validator::parseJsonBody(['ticket_code', 'reg_id']);
        $hasTicketCode = isset($body['ticket_code']) && trim((string) $body['ticket_code']) !== '';
        $hasRegId = isset($body['reg_id']) && $body['reg_id'] !== '' && $body['reg_id'] !== null;

        if (!$hasTicketCode && !$hasRegId) {
            Response::validationError([
                'ticket_code' => 'Provide either a QR ticket_code or a registration reg_id.',
            ]);
        }

        $checkinMethod = $hasTicketCode ? 'qr_scan' : 'manual';

        if ($hasTicketCode) {
            $ticketCode = Validator::sanitizeString($body['ticket_code']);
            $regStmt = $pdo->prepare(
                'SELECT r.reg_id, r.event_id, r.user_id, r.is_attended, r.checked_in_at,
                        u.full_name, u.reg_no, u.department, u.email
                 FROM registrations r
                 JOIN users u ON r.user_id = u.user_id
                 WHERE r.ticket_code = :ticket_code
                 LIMIT 1'
            );
            $regStmt->execute([':ticket_code' => $ticketCode]);
            $reg = $regStmt->fetch();

            if (!$reg) {
                Response::error('Invalid ticket for this event.', 404);
            }

            if ((int) $reg['event_id'] !== $eventId) {
                Response::error('Invalid ticket: this pass belongs to a different event.', 400);
            }
        } else {
            $regId = filter_var($body['reg_id'], FILTER_VALIDATE_INT);
            if ($regId === false || $regId <= 0) {
                Response::validationError(['reg_id' => 'Invalid registration identifier.']);
            }

            $regStmt = $pdo->prepare(
                'SELECT r.reg_id, r.event_id, r.user_id, r.is_attended, r.checked_in_at,
                        u.full_name, u.reg_no, u.department, u.email
                 FROM registrations r
                 JOIN users u ON r.user_id = u.user_id
                 WHERE r.reg_id = :reg_id AND r.event_id = :event_id
                 LIMIT 1'
            );
            $regStmt->execute([
                ':reg_id'   => (int) $regId,
                ':event_id' => $eventId,
            ]);
            $reg = $regStmt->fetch();

            if (!$reg) {
                Response::error('Registration record not found for this event.', 404);
            }
        }

        $participant = [
            'user_id'    => (int) $reg['user_id'],
            'full_name'  => $reg['full_name'],
            'reg_no'     => $reg['reg_no'],
            'department' => $reg['department'],
            'email'      => $reg['email'],
        ];

        // Replay / duplicate scan protection with structured 409 payload for amber scanner alert
        if ((int) $reg['is_attended'] === 1) {
            Response::json(
                false,
                'Participant is already checked in.',
                [
                    'already_checked_in' => true,
                    'checked_in_at'      => $reg['checked_in_at'],
                    'participant'        => $participant,
                ],
                null,
                409
            );
        }

        $updateStmt = $pdo->prepare(
            'UPDATE registrations
             SET is_attended = 1,
                 checkin_method = :method,
                 checked_in_by = :checker_id,
                 checked_in_at = NOW()
             WHERE reg_id = :reg_id'
        );
        $updateStmt->execute([
            ':method'     => $checkinMethod,
            ':checker_id' => (int) $authUser['user_id'],
            ':reg_id'     => (int) $reg['reg_id'],
        ]);

        if ($checkinMethod === 'manual') {
            AuditLogger::log(
                $pdo,
                (int) $authUser['user_id'],
                'MANUAL_CHECKIN',
                'registrations',
                (int) $reg['reg_id'],
                [
                    'event_id'       => $eventId,
                    'participant_id' => (int) $reg['user_id'],
                    'reg_no'         => $reg['reg_no'],
                ]
            );
        }

        $tsStmt = $pdo->prepare('SELECT checked_in_at FROM registrations WHERE reg_id = :reg_id LIMIT 1');
        $tsStmt->execute([':reg_id' => (int) $reg['reg_id']]);
        $checkedInAt = $tsStmt->fetchColumn() ?: date('Y-m-d H:i:s');

        Response::success('Check-in confirmed.', [
            'reg_id'         => (int) $reg['reg_id'],
            'checkin_method' => $checkinMethod,
            'checked_in_at'  => $checkedInAt,
            'participant'    => $participant,
        ]);
    }

    private static function rollbackAndError(PDO $pdo, string $message, int $statusCode): never
    {
        if ($pdo->inTransaction()) {
            $pdo->rollBack();
        }
        Response::error($message, $statusCode);
    }
}
