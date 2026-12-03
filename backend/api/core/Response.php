<?php
declare(strict_types=1);

/**
 * UniEvents — Standardized JSON Response, CORS & Security Headers
 */
final class Response
{
    /**
     * Emit CORS and security hardening headers on every API response.
     */
    public static function applySecurityHeaders(): void
    {
        $env = Database::getEnv();
        $configuredOrigin = (string) ($env['CORS_ORIGIN'] ?? 'http://localhost:5173');
        $requestOrigin = $_SERVER['HTTP_ORIGIN'] ?? '';

        if ($configuredOrigin === '*') {
            header('Access-Control-Allow-Origin: *');
        } elseif ($requestOrigin !== '' && $requestOrigin === $configuredOrigin) {
            header('Access-Control-Allow-Origin: ' . $configuredOrigin);
            header('Access-Control-Allow-Credentials: true');
        } else {
            header('Access-Control-Allow-Origin: ' . $configuredOrigin);
        }

        header('Vary: Origin');
        header('Access-Control-Allow-Methods: GET, POST, PUT, PATCH, DELETE, OPTIONS');
        header('Access-Control-Allow-Headers: Authorization, Content-Type, X-Requested-With');
        header('Access-Control-Max-Age: 86400');

        // Security headers mandated by AGENT.md
        header('Content-Type: application/json; charset=utf-8');
        header('X-Content-Type-Options: nosniff');
        header('X-Frame-Options: DENY');
        header('Referrer-Policy: strict-origin-when-cross-origin');
        header('Cache-Control: no-store');
    }

    /**
     * Immediately terminate CORS preflight OPTIONS requests.
     */
    public static function handlePreflight(): void
    {
        if (strtoupper($_SERVER['REQUEST_METHOD'] ?? 'GET') === 'OPTIONS') {
            self::applySecurityHeaders();
            http_response_code(204);
            exit;
        }
    }

    /**
     * Send standardized JSON envelope with XSS-safe flags and terminate execution.
     */
    public static function json(
        bool $success,
        string $message,
        mixed $data = null,
        ?array $errors = null,
        int $statusCode = 200
    ): never {
        self::applySecurityHeaders();
        http_response_code($statusCode);

        $payload = [
            'success' => $success,
            'message' => $message,
            'data'    => $data,
            'errors'  => $errors,
        ];

        echo json_encode(
            $payload,
            JSON_HEX_TAG | JSON_HEX_AMP | JSON_UNESCAPED_UNICODE | JSON_THROW_ON_ERROR
        );
        exit;
    }

    public static function success(string $message, mixed $data = null, int $statusCode = 200): never
    {
        self::json(true, $message, $data, null, $statusCode);
    }

    public static function error(string $message, int $statusCode = 400, ?array $errors = null): never
    {
        self::json(false, $message, null, $errors, $statusCode);
    }

    public static function validationError(array $errors, string $message = 'Please fix the highlighted validation errors.'): never
    {
        self::json(false, $message, null, $errors, 422);
    }
}
