<?php
declare(strict_types=1);

/**
 * UniEvents — Front-Controller REST Router & Global Exception Handler
 */

// Allow PHP built-in dev server (`php -S 127.0.0.1:8000 -t backend backend/api/routes/index.php`)
// to serve uploaded static banner images directly while blocking all other static files.
if (PHP_SAPI === 'cli-server') {
    $rawPath = parse_url($_SERVER['REQUEST_URI'] ?? '/', PHP_URL_PATH) ?: '/';
    if (preg_match('#^/api/uploads/banners/[A-Za-z0-9._-]+\.(jpg|jpeg|png|webp)$#i', $rawPath)) {
        $backendRoot = realpath(__DIR__ . '/../../');
        $candidate = realpath($backendRoot . $rawPath);
        $uploadsRoot = realpath(__DIR__ . '/../uploads/banners');
        if ($candidate !== false && $uploadsRoot !== false && str_starts_with($candidate, $uploadsRoot) && is_file($candidate)) {
            return false;
        }
    }
}

require_once __DIR__ . '/../config/database.php';
require_once __DIR__ . '/../core/Response.php';
require_once __DIR__ . '/../core/Validator.php';
require_once __DIR__ . '/../core/JwtHandler.php';
require_once __DIR__ . '/../core/AuthMiddleware.php';
require_once __DIR__ . '/../core/AuditLogger.php';
require_once __DIR__ . '/../controllers/AuthController.php';
require_once __DIR__ . '/../controllers/EventController.php';
require_once __DIR__ . '/../controllers/RegistrationController.php';
require_once __DIR__ . '/../controllers/CertificateController.php';
require_once __DIR__ . '/../controllers/AdminController.php';

Response::handlePreflight();

try {
    $method = strtoupper($_SERVER['REQUEST_METHOD'] ?? 'GET');

    // Support multipart/form-data method override (`_method=PUT`) for file uploads on edit
    if ($method === 'POST' && isset($_POST['_method']) && strtoupper((string) $_POST['_method']) === 'PUT') {
        $method = 'PUT';
    }

    $requestUri = parse_url($_SERVER['REQUEST_URI'] ?? '/', PHP_URL_PATH) ?: '/';

    // Normalize route path starting from `/api` regardless of subdirectory hosting (e.g., XAMPP)
    $apiPos = strpos($requestUri, '/api');
    $routePath = $apiPos !== false ? substr($requestUri, $apiPos) : $requestUri;
    $routePath = rtrim($routePath, '/') ?: '/';

    // Route definitions: [HTTP_METHOD, REGEX_PATTERN, HANDLER_CALLABLE]
    $routes = [
        // System readiness probe
        ['GET',  '#^/api/health$#', static function (): never {
            Response::success('UniEvents API is operational.', ['status' => 'ok']);
        }],

        // Authentication endpoints
        ['POST', '#^/api/auth/register$#', static fn () => AuthController::register()],
        ['POST', '#^/api/auth/login$#',    static fn () => AuthController::login()],
        ['GET',  '#^/api/auth/me$#',       static fn () => AuthController::me()],

        // Event management & public discovery endpoints
        ['GET',   '#^/api/events$#',              static fn () => EventController::list()],
        ['POST',  '#^/api/events$#',              static fn () => EventController::create()],
        ['GET',   '#^/api/events/(\d+)$#',        static fn (string $id) => EventController::show((int) $id)],
        ['PUT',   '#^/api/events/(\d+)$#',        static fn (string $id) => EventController::update((int) $id)],
        ['PATCH', '#^/api/events/(\d+)/status$#', static fn (string $id) => EventController::changeStatus((int) $id)],

        // Registration, Digital QR Pass & Gate Check-In endpoints
        ['POST',   '#^/api/events/(\d+)/register$#', static fn (string $id) => RegistrationController::register((int) $id)],
        ['DELETE', '#^/api/events/(\d+)/register$#', static fn (string $id) => RegistrationController::cancel((int) $id)],
        ['GET',    '#^/api/participant/tickets$#',   static fn () => RegistrationController::myTickets()],
        ['GET',    '#^/api/events/(\d+)/roster$#',   static fn (string $id) => RegistrationController::roster((int) $id)],
        ['POST',   '#^/api/events/(\d+)/checkin$#',  static fn (string $id) => RegistrationController::checkIn((int) $id)],

        // Verifiable Certification & Public Lookup endpoints
        ['POST',  '#^/api/events/(\d+)/issue-certificates$#',        static fn (string $id) => CertificateController::issueBulk((int) $id)],
        ['GET',   '#^/api/participant/certificates$#',               static fn () => CertificateController::myCertificates()],
        ['GET',   '#^/api/certificates/verify/([A-Za-z0-9\-]+)$#',   static fn (string $uid) => CertificateController::verifyPublic($uid)],
        ['PATCH', '#^/api/admin/certificates/([A-Za-z0-9\-]+)/revoke$#', static fn (string $uid) => CertificateController::revoke($uid)],

        // Super Admin Governance & Campus Analytics endpoints
        ['GET',   '#^/api/admin/users$#',           static fn () => AdminController::listUsers()],
        ['PATCH', '#^/api/admin/users/(\d+)/role$#', static fn (string $id) => AdminController::updateUserRole((int) $id)],
        ['GET',   '#^/api/admin/analytics$#',       static fn () => AdminController::analytics()],
    ];

    $matchedPath = false;
    foreach ($routes as [$routeMethod, $pattern, $handler]) {
        if (preg_match($pattern, $routePath, $matches)) {
            $matchedPath = true;
            if ($routeMethod === $method) {
                array_shift($matches);
                $handler(...$matches);
            }
        }
    }

    if ($matchedPath) {
        Response::error('HTTP method not allowed for this endpoint.', 405);
    }

    Response::error('Requested API endpoint was not found.', 404);
} catch (Throwable $e) {
    $env = [];
    try {
        $env = Database::getEnv();
    } catch (Throwable) {
        // Ignore env read errors during fallback exception handling
    }

    $isDev = ($env['APP_ENV'] ?? 'production') === 'development';
    error_log('[UniEvents API Error] ' . $e->getMessage() . ' in ' . $e->getFile() . ':' . $e->getLine());

    $message = $isDev
        ? 'Internal server error: ' . $e->getMessage()
        : 'An unexpected server error occurred. Please try again later.';

    Response::error($message, 500);
}
