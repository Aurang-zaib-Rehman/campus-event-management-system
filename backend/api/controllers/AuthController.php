<?php
declare(strict_types=1);

/**
 * UniEvents — Authentication Controller
 * Handles participant onboarding, credential verification, and active session lookup.
 */
final class AuthController
{
    /**
     * POST /api/auth/register
     * Registers a new participant account and returns an authenticated JWT session.
     */
    public static function register(): never
    {
        $body = Validator::parseJsonBody([
            'full_name',
            'email',
            'reg_no',
            'department',
            'password',
        ]);

        $errors = [];
        $fullName   = Validator::requireString($body, 'full_name', 'Full name', 2, 100, $errors);
        $email      = Validator::validateEmail($body, 'email', $errors);
        $regNo      = Validator::validateRegNo($body, 'reg_no', $errors, true);
        $department = Validator::requireString($body, 'department', 'Department', 2, 100, $errors);
        $password   = Validator::validatePassword($body, 'password', $errors);

        if ($errors !== []) {
            Response::validationError($errors);
        }

        $pdo = Database::getConnection();

        // Check existing email or reg_no to provide accurate field-level 409 conflicts
        $dupStmt = $pdo->prepare(
            'SELECT email, reg_no FROM users WHERE email = :email OR reg_no = :reg_no LIMIT 2'
        );
        $dupStmt->execute([
            ':email'  => $email,
            ':reg_no' => $regNo,
        ]);

        $conflictErrors = [];
        foreach ($dupStmt->fetchAll() as $existing) {
            if (strtolower((string) $existing['email']) === $email) {
                $conflictErrors['email'] = 'An account with this university email already exists.';
            }
            if ($regNo !== null && strtoupper((string) ($existing['reg_no'] ?? '')) === $regNo) {
                $conflictErrors['reg_no'] = 'This registration number is already registered.';
            }
        }

        if ($conflictErrors !== []) {
            Response::error('An account with these credentials already exists.', 409, $conflictErrors);
        }

        $passwordHash = password_hash($password, PASSWORD_BCRYPT, ['cost' => 12]);
        if ($passwordHash === false) {
            Response::error('Unable to process registration at this time.', 500);
        }

        try {
            $insertStmt = $pdo->prepare(
                'INSERT INTO users (full_name, email, reg_no, department, password_hash, role, is_active)
                 VALUES (:full_name, :email, :reg_no, :department, :password_hash, :role, 1)'
            );
            $insertStmt->execute([
                ':full_name'     => $fullName,
                ':email'         => $email,
                ':reg_no'        => $regNo,
                ':department'    => $department,
                ':password_hash' => $passwordHash,
                ':role'          => 'participant',
            ]);
        } catch (PDOException $e) {
            if ($e->getCode() === '23000') {
                Response::error('Email or registration number is already in use.', 409, [
                    'email' => 'This email or registration number is already registered.',
                ]);
            }
            throw $e;
        }

        $userId = (int) $pdo->lastInsertId();
        $user = self::fetchSafeUserById($pdo, $userId);
        $token = JwtHandler::encode($userId, $user['role']);

        Response::success('Account created successfully.', [
            'token' => $token,
            'user'  => $user,
        ], 201);
    }

    /**
     * POST /api/auth/login
     * Authenticates email + password, confirms active status, and issues HS256 JWT.
     */
    public static function login(): never
    {
        $body = Validator::parseJsonBody(['email', 'password']);

        $errors = [];
        $email = Validator::validateEmail($body, 'email', $errors);
        $password = is_string($body['password'] ?? null) ? $body['password'] : '';

        if ($password === '') {
            $errors['password'] = 'Password is required.';
        }

        if ($errors !== []) {
            Response::validationError($errors);
        }

        $pdo = Database::getConnection();
        $stmt = $pdo->prepare(
            'SELECT user_id, full_name, email, reg_no, department, password_hash, role, is_active, created_at
             FROM users
             WHERE email = :email
             LIMIT 1'
        );
        $stmt->execute([':email' => $email]);
        $row = $stmt->fetch();

        if (!$row || !password_verify($password, (string) $row['password_hash'])) {
            Response::error('Invalid email or password.', 401);
        }

        if ((int) $row['is_active'] !== 1) {
            Response::error('Your account has been suspended. Please contact Student Affairs.', 403);
        }

        $user = [
            'user_id'    => (int) $row['user_id'],
            'full_name'  => $row['full_name'],
            'email'      => $row['email'],
            'reg_no'     => $row['reg_no'],
            'department' => $row['department'],
            'role'       => $row['role'],
            'is_active'  => (int) $row['is_active'],
            'created_at' => $row['created_at'],
        ];

        $token = JwtHandler::encode($user['user_id'], $user['role']);

        Response::success('Signed in successfully.', [
            'token' => $token,
            'user'  => $user,
        ], 200);
    }

    /**
     * GET /api/auth/me
     * Returns fresh profile details for the authenticated user.
     */
    public static function me(): never
    {
        $user = AuthMiddleware::authenticate(true);
        Response::success('Authenticated user retrieved.', [
            'user' => $user,
        ], 200);
    }

    private static function fetchSafeUserById(PDO $pdo, int $userId): array
    {
        $stmt = $pdo->prepare(
            'SELECT user_id, full_name, email, reg_no, department, role, is_active, created_at
             FROM users
             WHERE user_id = :user_id
             LIMIT 1'
        );
        $stmt->execute([':user_id' => $userId]);
        $user = $stmt->fetch();

        if (!$user) {
            throw new RuntimeException('Newly created user record could not be loaded.');
        }

        $user['user_id'] = (int) $user['user_id'];
        $user['is_active'] = (int) $user['is_active'];

        return $user;
    }
}
