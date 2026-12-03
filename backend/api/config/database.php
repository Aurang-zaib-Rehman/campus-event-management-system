<?php
declare(strict_types=1);

/**
 * UniEvents — Singleton PDO Database Connection Factory
 * Enforces ATTR_EMULATE_PREPARES => false and ERRMODE_EXCEPTION globally.
 */
final class Database
{
    private static ?PDO $connection = null;
    private static ?array $env = null;

    private function __construct() {}

    /**
     * Load and cache environment configuration from env.php.
     */
    public static function getEnv(): array
    {
        if (self::$env === null) {
            $envPath = __DIR__ . '/env.php';
            if (!is_file($envPath)) {
                throw new RuntimeException('Missing backend/api/config/env.php configuration file.');
            }
            $loaded = require $envPath;
            if (!is_array($loaded)) {
                throw new RuntimeException('Invalid configuration format in env.php.');
            }
            self::$env = $loaded;
        }

        return self::$env;
    }

    /**
     * Return a single shared PDO instance configured for InnoDB & prepared statements.
     */
    public static function getConnection(): PDO
    {
        if (self::$connection instanceof PDO) {
            return self::$connection;
        }

        $env = self::getEnv();

        $host    = (string) ($env['DB_HOST'] ?? '127.0.0.1');
        $port    = (string) ($env['DB_PORT'] ?? '3306');
        $dbName  = (string) ($env['DB_NAME'] ?? 'unievents_db');
        $charset = (string) ($env['DB_CHARSET'] ?? 'utf8mb4');
        $user    = (string) ($env['DB_USER'] ?? 'root');
        $pass    = (string) ($env['DB_PASS'] ?? '');

        $dsn = sprintf('mysql:host=%s;port=%s;dbname=%s;charset=%s', $host, $port, $dbName, $charset);

        self::$connection = new PDO($dsn, $user, $pass, [
            PDO::ATTR_ERRMODE            => PDO::ERRMODE_EXCEPTION,
            PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
            PDO::ATTR_EMULATE_PREPARES   => false,
            PDO::ATTR_STRINGIFY_FETCHES  => false,
        ]);

        return self::$connection;
    }
}
