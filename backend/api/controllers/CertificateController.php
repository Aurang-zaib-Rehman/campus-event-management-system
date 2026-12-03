<?php
declare(strict_types=1);

/**
 * UniEvents — Verifiable Certificate Issuance, Public Verification & Revocation Controller
 */
final class CertificateController
{
    private const ALLOWED_MODES = ['attended_only', 'all_registered'];
    private const UID_PATTERN = '/^CERT-\d{4}-[A-Z0-9]{6,12}$/';

    /**
     * POST /api/events/{id}/issue-certificates
     * Protected (organizer owner or admin).
     * Completes the event and idempotently issues unique CERT-YYYY-XXXXXX codes to newly eligible participants.
     */
    public static function issueBulk(int $eventId): never
    {
        if ($eventId <= 0) {
            Response::error('Invalid event identifier.', 400);
        }

        $authUser = AuthMiddleware::requireRoles(['organizer', 'admin']);
        $pdo = Database::getConnection();

        $eventStmt = $pdo->prepare(
            'SELECT event_id, created_by, title, cert_policy, status
             FROM events
             WHERE event_id = :event_id
             LIMIT 1'
        );
        $eventStmt->execute([':event_id' => $eventId]);
        $event = $eventStmt->fetch();

        if (!$event) {
            Response::error('Event not found.', 404);
        }

        AuthMiddleware::requireEventOwnership($authUser, (int) $event['created_by']);

        if ($event['status'] === 'cancelled') {
            Response::error('Certificates cannot be issued for a cancelled event.', 409);
        }

        $body = Validator::parseJsonBody(['mode']);
        $errors = [];
        $mode = Validator::validateEnum(
            $body,
            'mode',
            'Issuance mode',
            self::ALLOWED_MODES,
            $errors,
            (string) $event['cert_policy']
        );

        if ($errors !== [] || $mode === null) {
            Response::validationError($errors);
        }

        // Fetch eligible registrations and check whether each already holds a certificate
        $eligibleSql = '
            SELECT r.reg_id, c.cert_id
            FROM registrations r
            LEFT JOIN certificates c ON c.reg_id = r.reg_id
            WHERE r.event_id = :event_id
        ';
        if ($mode === 'attended_only') {
            $eligibleSql .= ' AND r.is_attended = 1';
        }

        $eligibleStmt = $pdo->prepare($eligibleSql);
        $eligibleStmt->execute([':event_id' => $eventId]);
        $eligibleRows = $eligibleStmt->fetchAll();

        $totalEligible = count($eligibleRows);
        if ($totalEligible === 0) {
            Response::error(
                'No eligible participants found. Mark attendance first or switch issuance mode.',
                422
            );
        }

        $pdo->beginTransaction();
        try {
            $updateEventStmt = $pdo->prepare(
                'UPDATE events
                 SET status = :status,
                     cert_policy = :cert_policy,
                     certificates_issued = 1
                 WHERE event_id = :event_id'
            );
            $updateEventStmt->execute([
                ':status'      => 'completed',
                ':cert_policy' => $mode,
                ':event_id'    => $eventId,
            ]);

            $insertCertStmt = $pdo->prepare(
                'INSERT INTO certificates (reg_id, certificate_uid, status)
                 VALUES (:reg_id, :certificate_uid, :status)'
            );

            $issuedCount = 0;
            $year = date('Y');

            foreach ($eligibleRows as $row) {
                if ($row['cert_id'] !== null) {
                    continue; // Idempotent: preserve existing certificate UIDs
                }

                $inserted = false;
                for ($attempt = 0; $attempt < 8; $attempt++) {
                    $uid = sprintf('CERT-%s-%06d', $year, random_int(100000, 999999));
                    try {
                        $insertCertStmt->execute([
                            ':reg_id'          => (int) $row['reg_id'],
                            ':certificate_uid' => $uid,
                            ':status'          => 'valid',
                        ]);
                        $inserted = true;
                        $issuedCount++;
                        break;
                    } catch (PDOException $e) {
                        if ($e->getCode() !== '23000') {
                            throw $e;
                        }
                        // Retry on rare UID collision
                    }
                }

                if (!$inserted) {
                    throw new RuntimeException('Unable to generate a unique certificate identifier.');
                }
            }

            AuditLogger::log(
                $pdo,
                (int) $authUser['user_id'],
                'CERTIFICATES_ISSUED',
                'events',
                $eventId,
                [
                    'mode'           => $mode,
                    'issued_count'   => $issuedCount,
                    'total_eligible' => $totalEligible,
                ]
            );

            $pdo->commit();

            $message = $issuedCount > 0
                ? "Event completed and {$issuedCount} verifiable certificate(s) issued."
                : 'Event completed. All eligible participants already hold issued certificates.';

            Response::success($message, [
                'event_id'       => $eventId,
                'mode'           => $mode,
                'issued_count'   => $issuedCount,
                'total_eligible' => $totalEligible,
            ]);
        } catch (Throwable $e) {
            if ($pdo->inTransaction()) {
                $pdo->rollBack();
            }
            throw $e;
        }
    }

    /**
     * GET /api/participant/certificates
     * Protected (participant, organizer). Returns all earned certificates for the logged-in user.
     */
    public static function myCertificates(): never
    {
        $authUser = AuthMiddleware::requireRoles(['participant', 'organizer']);
        $pdo = Database::getConnection();

        $stmt = $pdo->prepare(
            'SELECT
                c.cert_id,
                c.reg_id,
                c.certificate_uid,
                c.status,
                c.revoked_reason,
                c.revoked_at,
                c.issued_at,
                e.event_id,
                e.title AS event_title,
                e.category AS event_category,
                e.venue AS event_venue,
                e.event_date,
                org.full_name AS organizer_name,
                org.department AS organizer_department,
                stu.full_name AS student_name,
                stu.reg_no AS student_reg_no,
                stu.department AS student_department
             FROM certificates c
             JOIN registrations r ON c.reg_id = r.reg_id
             JOIN events e ON r.event_id = e.event_id
             JOIN users org ON e.created_by = org.user_id
             JOIN users stu ON r.user_id = stu.user_id
             WHERE r.user_id = :user_id
             ORDER BY c.issued_at DESC'
        );
        $stmt->execute([':user_id' => (int) $authUser['user_id']]);

        $certificates = array_map(
            static fn (array $row): array => [
                'cert_id'         => (int) $row['cert_id'],
                'reg_id'          => (int) $row['reg_id'],
                'certificate_uid' => $row['certificate_uid'],
                'status'          => $row['status'],
                'revoked_reason'  => $row['revoked_reason'],
                'revoked_at'      => $row['revoked_at'],
                'issued_at'       => $row['issued_at'],
                'participant'     => [
                    'full_name'  => $row['student_name'],
                    'reg_no'     => $row['student_reg_no'],
                    'department' => $row['student_department'],
                ],
                'event'           => [
                    'event_id'             => (int) $row['event_id'],
                    'title'                => $row['event_title'],
                    'category'             => $row['event_category'],
                    'venue'                => $row['event_venue'],
                    'event_date'           => $row['event_date'],
                    'organizer_name'       => $row['organizer_name'],
                    'organizer_department' => $row['organizer_department'],
                ],
            ],
            $stmt->fetchAll()
        );

        Response::success('Certificates retrieved.', [
            'certificates' => $certificates,
            'total'        => count($certificates),
        ]);
    }

    /**
     * GET /api/certificates/verify/{uid}
     * Public unauthenticated verification lookup for external verifiers and QR scans.
     */
    public static function verifyPublic(string $rawUid): never
    {
        $uid = strtoupper(Validator::sanitizeString(urldecode($rawUid)));
        if (!preg_match(self::UID_PATTERN, $uid)) {
            Response::error('Invalid certificate ID format. Expected pattern: CERT-YYYY-XXXXXX.', 400);
        }

        $pdo = Database::getConnection();
        $stmt = $pdo->prepare(
            'SELECT
                c.certificate_uid,
                c.status,
                c.revoked_reason,
                c.revoked_at,
                c.issued_at,
                stu.full_name AS student_name,
                stu.reg_no AS student_reg_no,
                stu.department AS student_department,
                e.title AS event_title,
                e.category AS event_category,
                e.venue AS event_venue,
                e.event_date,
                org.full_name AS organizer_name,
                org.department AS organizer_department
             FROM certificates c
             JOIN registrations r ON c.reg_id = r.reg_id
             JOIN users stu ON r.user_id = stu.user_id
             JOIN events e ON r.event_id = e.event_id
             JOIN users org ON e.created_by = org.user_id
             WHERE c.certificate_uid = :uid
             LIMIT 1'
        );
        $stmt->execute([':uid' => $uid]);
        $row = $stmt->fetch();

        if (!$row) {
            Response::error('Certificate ID was not found in official university records.', 404);
        }

        Response::success('Certificate record retrieved.', [
            'certificate' => [
                'status'          => $row['status'],
                'certificate_uid' => $row['certificate_uid'],
                'issued_at'       => $row['issued_at'],
                'revoked_reason'  => $row['revoked_reason'],
                'revoked_at'      => $row['revoked_at'],
                'participant'     => [
                    'full_name'  => $row['student_name'],
                    'reg_no'     => $row['student_reg_no'],
                    'department' => $row['student_department'],
                ],
                'event'           => [
                    'title'                => $row['event_title'],
                    'category'             => $row['event_category'],
                    'venue'                => $row['event_venue'],
                    'event_date'           => $row['event_date'],
                    'organizer_name'       => $row['organizer_name'],
                    'organizer_department' => $row['organizer_department'],
                ],
            ],
        ]);
    }

    /**
     * PATCH /api/admin/certificates/{uid}/revoke
     * Protected (admin only). Permanently revokes a fraudulent certificate and logs CERT_REVOKED.
     */
    public static function revoke(string $rawUid): never
    {
        $authUser = AuthMiddleware::requireRoles(['admin']);

        $uid = strtoupper(Validator::sanitizeString(urldecode($rawUid)));
        if (!preg_match(self::UID_PATTERN, $uid)) {
            Response::validationError([
                'certificate_uid' => 'Invalid certificate ID format (expected CERT-YYYY-XXXXXX).',
            ]);
        }

        $body = Validator::parseJsonBody(['reason']);
        $errors = [];
        $reason = Validator::requireString($body, 'reason', 'Revocation reason', 5, 255, $errors);
        if ($errors !== []) {
            Response::validationError($errors);
        }

        $pdo = Database::getConnection();
        $stmt = $pdo->prepare(
            'SELECT cert_id, status FROM certificates WHERE certificate_uid = :uid LIMIT 1'
        );
        $stmt->execute([':uid' => $uid]);
        $cert = $stmt->fetch();

        if (!$cert) {
            Response::error('Certificate ID not found.', 404);
        }

        if ($cert['status'] === 'revoked') {
            Response::error('This certificate has already been revoked.', 409);
        }

        $updateStmt = $pdo->prepare(
            'UPDATE certificates
             SET status = :status,
                 revoked_reason = :reason,
                 revoked_by = :admin_id,
                 revoked_at = NOW()
             WHERE cert_id = :cert_id'
        );
        $updateStmt->execute([
            ':status'   => 'revoked',
            ':reason'   => $reason,
            ':admin_id' => (int) $authUser['user_id'],
            ':cert_id'  => (int) $cert['cert_id'],
        ]);

        AuditLogger::log(
            $pdo,
            (int) $authUser['user_id'],
            'CERT_REVOKED',
            'certificates',
            (int) $cert['cert_id'],
            [
                'certificate_uid' => $uid,
                'reason'          => $reason,
            ]
        );

        Response::success("Certificate {$uid} has been revoked.", [
            'certificate_uid' => $uid,
            'status'          => 'revoked',
            'revoked_reason'  => $reason,
        ]);
    }
}
