<?php

declare(strict_types=1);

namespace PrepOS\Helpers;

final class Security
{
    public static function hashPassword(string $password): string
    {
        $algo = defined('PASSWORD_ARGON2ID') ? PASSWORD_ARGON2ID : PASSWORD_BCRYPT;
        return password_hash($password, $algo);
    }

    public static function verifyPassword(string $password, string $hash): bool
    {
        return password_verify($password, $hash);
    }

    public static function randomToken(int $bytes = 32): string
    {
        return bin2hex(random_bytes($bytes));
    }

    public static function hashToken(string $token): string
    {
        $appKey = (string) Config::get('app', 'key', '');
        return hash_hmac('sha256', $token, $appKey);
    }

    public static function generateOtp(): string
    {
        return str_pad((string) random_int(0, 999999), 6, '0', STR_PAD_LEFT);
    }

    public static function sanitizeText(string $input, int $maxLength = 1000): string
    {
        $cleaned = trim(strip_tags($input));
        return strlen($cleaned) > $maxLength ? substr($cleaned, 0, $maxLength) : $cleaned;
    }
}

