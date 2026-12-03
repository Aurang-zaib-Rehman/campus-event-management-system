<?php
declare(strict_types=1);

/**
 * UniEvents — Stateless Bearer Auth & 3-Tier RBAC Middleware
 * Always verifies live users.is_active = 1 before controller execution.
 */
final class AuthMiddleware
{
    /**
     * Extract Bearer token from Authorization header across Apache/CGI/built-in server.
     */
    public static function extractBearerToken(): ?string
    {
        $header = $_SERVER['HTTP_AUTHORIZATION']
            ?? $_SERVER['REDIRECT_HTTP_AUTHORIZATION']
            ?? '';

        if ($header === '' && function_exists('getallheaders')) {
            $headers = getallheaders();
            if (is_array($headers)) {
                foreach ($headers as $key => $value) {
                    if (strtolower((string) $key) === 'authorization') {
                        $header = (string) $value;
                        break;
                    }
                }
            }
        }

        if (preg_match('/^\s*Bearer\s+(\S+)\s*$/i', $header, $matches)) {
            return $matches[1];
        }

        return null;
    }

    /**
     * Authenticate request and return fresh active user record from MySQL.
     */
    public static function authenticate(bool $required = true): ?array
    {
        $token = self::extractBearerToken();
        if ($token === null) {
            if ($required) {
                Response::error('Authentication required. Please sign in.', 401);
            }
            return null;
        }

        try {
            $claims = JwtHandler::decode($token);
        } catch (RuntimeException $e) {
            if ($required) {
                Response::error($e->getMessage(), 401);
            }
            return null;
        }

        $pdo = Database::getConnection();
        $stmt = $pdo->prepare(
            'SELECT user_id, full_name, email, reg_no, department, role, is_active, created_at
             FROM users
             WHERE user_id = :user_id
             LIMIT 1'
        );
        $stmt->execute([':user_id' => (int) $claims['sub']]);
        $user = $stmt->fetch();

        if (!$user) {
            if ($required) {
                Response::error('Authenticated user account no longer exists.', 401);
            }
            return null;
        }

        if ((int) $user['is_active'] !== 1) {
            Response::error('Your account has been suspended. Please contact Student Affairs.', 403);
        }

        $user['user_id'] = (int) $user['user_id'];
        $user['is_active'] = (int) $user['is_active'];

        return $user;
    }

    /**
     * Enforce 3-tier RBAC roles before entering protected controller actions.
     */
    public static function requireRoles(array $allowedRoles): array
    {
        $user = self::authenticate(true);
        if ($user === null || !in_array($user['role'], $allowedRoles, true)) {
            Response::error('You do not have permission to perform this action.', 403);
        }

        return $user;
    }

    /**
     * Enforce resource ownership for organizers; only super admins bypass ownership.
     */
    public static function requireEventOwnership(array $authUser, int $eventCreatedBy): void
    {
        if ($authUser['role'] === 'admin') {
            return;
        }

        if ((int) $authUser['user_id'] !== $eventCreatedBy) {
            Response::error('You can only manage events that you created.', 403);
        }
    }
}
