<?php
declare(strict_types=1);

/**
 * UniEvents — Environment Configuration Template
 * Copy this file to env.php and update with your local or production secrets.
 * Never commit backend/api/config/env.php to version control.
 */
return [
    'APP_ENV'         => 'development',

    // MySQL 8.0+ / MariaDB 10.6+ InnoDB Connection
    'DB_HOST'         => '127.0.0.1',
    'DB_PORT'         => '3306',
    'DB_NAME'         => 'unievents_db',
    'DB_USER'         => 'root',
    'DB_PASS'         => '',
    'DB_CHARSET'      => 'utf8mb4',

    // Stateless HS256 JWT Configuration (use 64+ hex chars in production)
    'JWT_SECRET'      => 'REPLACE_WITH_64_CHAR_RANDOM_HEX_SECRET',
    'JWT_ISSUER'      => 'unievents-campus-portal',
    'JWT_TTL_SECONDS' => 86400, // 24 hours max

    // CORS & Upload Policies
    'CORS_ORIGIN'     => 'http://localhost:5173',
    'UPLOAD_MAX_BYTES' => 2097152, // 2 MB
];
