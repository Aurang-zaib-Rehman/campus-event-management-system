<?php
declare(strict_types=1);

/**
 * UniEvents — Super Admin Governance & Campus Analytics Controller
 */
final class AdminController
{
    private const ALLOWED_ROLES = ['participant', 'organizer', 'admin'];

    /**
     * GET /api/admin/users
     * Protected (admin only). Lists registered users with optional ?role= and ?search= filters.
     */
    public static function listUsers(): never
    {
        AuthMiddleware::requireRoles(['admin']);
        $pdo = Database::getConnection();

        $where = [];
        $params = [];

        $role = strtolower(Validator::sanitizeString($_GET['role'] ?? ''));
        if ($role !== '' && $role !== 'all') {
            if (!in_array($role, self::ALLOWED_ROLES, true)) {
                Response::validationError(['role' => 'Unsupported user role filter.']);
            }
            $where[] = 'role = :role';
            $params[':role'] = $role;
        }

        $search = Validator::sanitizeString($_GET['search'] ?? '');
        if ($search !== '') {
            $like = '%' . $search . '%';
            $where[] = '(full_name LIKE :s_name OR email LIKE :s_email OR reg_no LIKE :s_reg OR department LIKE :s_dept)';
            $params[':s_name']  = $like;
            $params[':s_email'] = $like;
            $params[':s_reg']   = $like;
            $params[':s_dept']  = $like;
        }

        $sql = 'SELECT user_id, full_name, email, reg_no, department, role, is_active, created_at FROM users';
        if ($where !== []) {
            $sql .= ' WHERE ' . implode(' AND ', $where);
        }
        $sql .= " ORDER BY FIELD(role, 'admin', 'organizer', 'participant'), created_at DESC";

        $stmt = $pdo->prepare($sql);
        $stmt->execute($params);

        $users = array_map(
            static fn (array $row): array => [
                'user_id'    => (int) $row['user_id'],
                'full_name'  => $row['full_name'],
                'email'      => $row['email'],
                'reg_no'     => $row['reg_no'],
                'department' => $row['department'],
                'role'       => $row['role'],
                'is_active'  => (int) $row['is_active'],
                'created_at' => $row['created_at'],
            ],
            $stmt->fetchAll()
        );

        Response::success('Users retrieved.', [
            'users' => $users,
            'total' => count($users),
        ]);
    }

    /**
     * PATCH /api/admin/users/{id}/role
     * Protected (admin only). Updates user role and/or active status and writes ROLE_UPDATED audit log.
     */
    public static function updateUserRole(int $targetUserId): never
    {
        if ($targetUserId <= 0) {
            Response::error('Invalid user identifier.', 400);
        }

        $authUser = AuthMiddleware::requireRoles(['admin']);
        $pdo = Database::getConnection();

        $fetchStmt = $pdo->prepare(
            'SELECT user_id, full_name, email, reg_no, department, role, is_active, created_at
             FROM users
             WHERE user_id = :user_id
             LIMIT 1'
        );
        $fetchStmt->execute([':user_id' => $targetUserId]);
        $target = $fetchStmt->fetch();

        if (!$target) {
            Response::error('User account not found.', 404);
        }

        $body = Validator::parseJsonBody(['role', 'is_active']);
        if (!array_key_exists('role', $body) && !array_key_exists('is_active', $body)) {
            Response::validationError([
                'role' => 'Provide role and/or is_active to update.',
            ]);
        }

        $errors = [];
        $nextRole = array_key_exists('role', $body)
            ? Validator::validateEnum($body, 'role', 'Role', self::ALLOWED_ROLES, $errors)
            : (string) $target['role'];

        $nextActive = (int) $target['is_active'];
        if (array_key_exists('is_active', $body)) {
            $parsedActive = filter_var($body['is_active'], FILTER_VALIDATE_INT);
            if ($parsedActive === false || !in_array($parsedActive, [0, 1], true)) {
                $errors['is_active'] = 'Account active status must be 0 or 1.';
            } else {
                $nextActive = $parsedActive;
            }
        }

        if ($errors !== [] || $nextRole === null) {
            Response::validationError($errors);
        }

        // Prevent super admins from demoting or suspending themselves
        if ($targetUserId === (int) $authUser['user_id']) {
            if ($nextRole !== 'admin' || $nextActive !== 1) {
                Response::error('Administrators cannot demote or suspend their own account.', 400);
            }
        }

        $updateStmt = $pdo->prepare(
            'UPDATE users SET role = :role, is_active = :is_active WHERE user_id = :user_id'
        );
        $updateStmt->execute([
            ':role'      => $nextRole,
            ':is_active' => $nextActive,
            ':user_id'   => $targetUserId,
        ]);

        AuditLogger::log(
            $pdo,
            (int) $authUser['user_id'],
            'ROLE_UPDATED',
            'users',
            $targetUserId,
            [
                'target_email'    => $target['email'],
                'previous_role'   => $target['role'],
                'new_role'        => $nextRole,
                'previous_active' => (int) $target['is_active'],
                'new_active'      => $nextActive,
            ]
        );

        $updatedUser = [
            'user_id'    => (int) $target['user_id'],
            'full_name'  => $target['full_name'],
            'email'      => $target['email'],
            'reg_no'     => $target['reg_no'],
            'department' => $target['department'],
            'role'       => $nextRole,
            'is_active'  => $nextActive,
            'created_at' => $target['created_at'],
        ];

        Response::success('User governance settings updated.', [
            'user' => $updatedUser,
        ]);
    }

    /**
     * GET /api/admin/analytics
     * Protected (admin only). Returns campus-wide KPIs, top participating departments, and recent audit trail.
     */
    public static function analytics(): never
    {
        AuthMiddleware::requireRoles(['admin']);
        $pdo = Database::getConnection();

        $totalEvents = (int) $pdo->query('SELECT COUNT(*) FROM events')->fetchColumn();
        $totalParticipants = (int) $pdo->query(
            "SELECT COUNT(*) FROM users WHERE role = 'participant'"
        )->fetchColumn();

        $regStats = $pdo->query(
            'SELECT COUNT(*) AS total_reg, COALESCE(SUM(is_attended), 0) AS total_attended
             FROM registrations'
        )->fetch();
        $totalRegistrations = (int) ($regStats['total_reg'] ?? 0);
        $totalAttended = (int) ($regStats['total_attended'] ?? 0);
        $attendanceRate = $totalRegistrations > 0
            ? round(($totalAttended / $totalRegistrations) * 100, 1)
            : 0.0;

        $certStats = $pdo->query(
            "SELECT
                SUM(CASE WHEN status = 'valid' THEN 1 ELSE 0 END) AS valid_count,
                SUM(CASE WHEN status = 'revoked' THEN 1 ELSE 0 END) AS revoked_count
             FROM certificates"
        )->fetch();
        $certificatesIssued = (int) ($certStats['valid_count'] ?? 0);
        $certificatesRevoked = (int) ($certStats['revoked_count'] ?? 0);

        $deptStmt = $pdo->query(
            "SELECT
                COALESCE(NULLIF(TRIM(u.department), ''), 'Unassigned') AS department,
                COUNT(r.reg_id) AS registrations,
                COALESCE(SUM(r.is_attended), 0) AS attended
             FROM registrations r
             JOIN users u ON r.user_id = u.user_id
             GROUP BY department
             ORDER BY registrations DESC, attended DESC
             LIMIT 6"
        );
        $topDepartments = array_map(
            static fn (array $row): array => [
                'department'    => $row['department'],
                'registrations' => (int) $row['registrations'],
                'attended'      => (int) $row['attended'],
            ],
            $deptStmt->fetchAll()
        );

        $auditStmt = $pdo->query(
            'SELECT
                a.log_id,
                a.action_type,
                a.target_table,
                a.target_id,
                a.metadata,
                a.ip_address,
                a.created_at,
                actor.full_name AS actor_name,
                actor.role AS actor_role
             FROM audit_logs a
             LEFT JOIN users actor ON a.actor_user_id = actor.user_id
             ORDER BY a.created_at DESC
             LIMIT 15'
        );

        $recentAuditLogs = array_map(
            static function (array $row): array {
                $decodedMeta = null;
                if (is_string($row['metadata']) && $row['metadata'] !== '') {
                    try {
                        $decodedMeta = json_decode($row['metadata'], true, 16, JSON_THROW_ON_ERROR);
                    } catch (JsonException) {
                        $decodedMeta = null;
                    }
                }
                return [
                    'log_id'       => (int) $row['log_id'],
                    'action_type'  => $row['action_type'],
                    'target_table' => $row['target_table'],
                    'target_id'    => (int) $row['target_id'],
                    'metadata'     => $decodedMeta,
                    'ip_address'   => $row['ip_address'],
                    'actor_name'   => $row['actor_name'] ?? 'System',
                    'actor_role'   => $row['actor_role'],
                    'created_at'   => $row['created_at'],
                ];
            },
            $auditStmt->fetchAll()
        );

        Response::success('Campus analytics retrieved.', [
            'kpis' => [
                'total_events'         => $totalEvents,
                'total_participants'   => $totalParticipants,
                'total_registrations'  => $totalRegistrations,
                'total_attended'       => $totalAttended,
                'attendance_rate'      => $attendanceRate,
                'certificates_issued'  => $certificatesIssued,
                'certificates_revoked' => $certificatesRevoked,
            ],
            'top_departments'   => $topDepartments,
            'recent_audit_logs' => $recentAuditLogs,
        ]);
    }
}
