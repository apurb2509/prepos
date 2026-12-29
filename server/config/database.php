<?php

declare(strict_types=1);

return [
    'host' => $_ENV['DB_HOST'] ?? '127.0.0.1',
    'port' => (int) ($_ENV['DB_PORT'] ?? 3306),
    'database' => $_ENV['DB_NAME'] ?? 'prepos',
    'username' => $_ENV['DB_USER'] ?? 'root',
    'password' => $_ENV['DB_PASS'] ?? '',
    'charset' => $_ENV['DB_CHARSET'] ?? 'utf8mb4',
    'ssl' => filter_var($_ENV['DB_SSL'] ?? 'false', FILTER_VALIDATE_BOOLEAN),
    'ssl_ca' => $_ENV['DB_SSL_CA'] ?? '',
    'ssl_verify' => filter_var($_ENV['DB_SSL_VERIFY'] ?? 'true', FILTER_VALIDATE_BOOLEAN),
];

