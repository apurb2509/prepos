<?php

declare(strict_types=1);

return [
    'name' => $_ENV['APP_NAME'] ?? 'PrepOS',
    'env' => $_ENV['APP_ENV'] ?? 'development',
    'debug' => filter_var($_ENV['APP_DEBUG'] ?? 'true', FILTER_VALIDATE_BOOLEAN),
    'url' => rtrim($_ENV['APP_URL'] ?? 'http://localhost:8000', '/'),
    'client_url' => rtrim($_ENV['CLIENT_URL'] ?? 'http://localhost:5173', '/'),
    'key' => $_ENV['APP_KEY'] ?? 'prepos-dev-fallback-key-replace-in-env',
    'pepper' => $_ENV['APP_PEPPER'] ?? ($_ENV['APP_KEY'] ?? 'prepos-dev-pepper-replace-in-env'),
    'storage_key' => $_ENV['APP_STORAGE_KEY'] ?? ($_ENV['APP_KEY'] ?? 'prepos-dev-storage-key-replace-in-env'),
    'otp_signing_key' => $_ENV['OTP_SIGNING_KEY'] ?? ($_ENV['APP_KEY'] ?? 'prepos-dev-otp-key-replace-in-env'),
    'timezone' => $_ENV['APP_TIMEZONE'] ?? 'Asia/Kolkata',
    'security' => [
        'session_lifetime_hours' => (int) ($_ENV['SESSION_LIFETIME_HOURS'] ?? 24),
        'remember_lifetime_days' => (int) ($_ENV['REMEMBER_LIFETIME_DAYS'] ?? 30),
        'login_max_attempts' => (int) ($_ENV['LOGIN_MAX_ATTEMPTS'] ?? 5),
        'login_lockout_minutes' => (int) ($_ENV['LOGIN_LOCKOUT_MINUTES'] ?? 15),
        'otp_expiry_minutes' => (int) ($_ENV['OTP_EXPIRY_MINUTES'] ?? 5),
        'otp_resend_cooldown_seconds' => (int) ($_ENV['OTP_RESEND_COOLDOWN_SECONDS'] ?? 60),
        'otp_max_attempts' => (int) ($_ENV['OTP_MAX_ATTEMPTS'] ?? 5),
    ],
    'smtp' => [
        'enabled' => filter_var($_ENV['SMTP_ENABLED'] ?? 'false', FILTER_VALIDATE_BOOLEAN),
        'host' => $_ENV['SMTP_HOST'] ?? '',
        'port' => (int) ($_ENV['SMTP_PORT'] ?? 587),
        'encryption' => $_ENV['SMTP_ENCRYPTION'] ?? 'tls',
        'user' => $_ENV['SMTP_USER'] ?? '',
        'pass' => $_ENV['SMTP_PASS'] ?? '',
        'from_email' => $_ENV['SMTP_FROM_EMAIL'] ?? 'noreply@prepos.local',
        'from_name' => $_ENV['SMTP_FROM_NAME'] ?? 'PrepOS',
    ],
    'sandbox_url' => rtrim($_ENV['SANDBOX_URL'] ?? 'http://localhost:2000', '/'),
];
