<?php

declare(strict_types=1);

namespace PrepOS\Helpers;

final class Security
{
    private const ENVELOPE_PREFIX = 'v2:aes256gcm:';

    public static function hashPassword(string $plainPassword): string
    {
        $pepperedDigest = self::computePepperDigest($plainPassword);
        $algo = defined('PASSWORD_ARGON2ID') ? PASSWORD_ARGON2ID : PASSWORD_BCRYPT;
        $options = $algo === PASSWORD_ARGON2ID
            ? ['memory_cost' => 65536, 'time_cost' => 4, 'threads' => 2]
            : ['cost' => 12];

        $kdfHash = password_hash($pepperedDigest, $algo, $options);
        return self::encryptEnvelope($kdfHash);
    }

    public static function verifyPassword(string $plainPassword, string $storedHash): bool
    {
        if (str_starts_with($storedHash, self::ENVELOPE_PREFIX)) {
            $kdfHash = self::decryptEnvelope($storedHash);
            if ($kdfHash === null) {
                return false;
            }
            $pepperedDigest = self::computePepperDigest($plainPassword);
            return password_verify($pepperedDigest, $kdfHash);
        }

        // Legacy compatibility for v1 hashes
        return password_verify($plainPassword, $storedHash);
    }

    public static function hashSecretAnswer(string $plainAnswer): string
    {
        return self::hashPassword(strtolower(trim($plainAnswer)));
    }

    public static function verifySecretAnswer(string $plainAnswer, string $storedHash): bool
    {
        return self::verifyPassword(strtolower(trim($plainAnswer)), $storedHash);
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

    public static function maskEmail(string $email): string
    {
        $parts = explode('@', trim($email), 2);
        if (count($parts) !== 2) {
            return '***';
        }

        [$localPart, $domain] = $parts;
        $length = strlen($localPart);

        if ($length <= 2) {
            return substr($localPart, 0, 1) . '***@' . $domain;
        }
        if ($length <= 5) {
            return substr($localPart, 0, 2) . '***' . substr($localPart, -1) . '@' . $domain;
        }

        return substr($localPart, 0, 2) . '*****' . substr($localPart, -2) . '@' . $domain;
    }

    public static function base64UrlEncode(string $raw): string
    {
        return rtrim(strtr(base64_encode($raw), '+/', '-_'), '=');
    }

    public static function base64UrlDecode(string $encoded): ?string
    {
        $remainder = strlen($encoded) % 4;
        if ($remainder > 0) {
            $encoded .= str_repeat('=', 4 - $remainder);
        }
        $decoded = base64_decode(strtr($encoded, '-_', '+/'), true);
        return is_string($decoded) ? $decoded : null;
    }

    private static function computePepperDigest(string $plainText): string
    {
        $pepper = (string) Config::get('app', 'pepper', Config::get('app', 'key', ''));
        return base64_encode(hash_hmac('sha512', $plainText, $pepper, true));
    }

    private static function deriveStorageKey(): string
    {
        $storageSecret = (string) Config::get('app', 'storage_key', Config::get('app', 'key', ''));
        return hash('sha256', $storageSecret, true);
    }

    private static function encryptEnvelope(string $plaintext): string
    {
        $iv = random_bytes(12);
        $tag = '';
        $ciphertext = openssl_encrypt(
            $plaintext,
            'aes-256-gcm',
            self::deriveStorageKey(),
            OPENSSL_RAW_DATA,
            $iv,
            $tag,
            '',
            16
        );

        if (!is_string($ciphertext) || strlen($tag) !== 16) {
            throw new \RuntimeException('Failed to encrypt credential envelope.');
        }

        return self::ENVELOPE_PREFIX
            . self::base64UrlEncode($iv)
            . ':'
            . self::base64UrlEncode($tag)
            . ':'
            . self::base64UrlEncode($ciphertext);
    }

    private static function decryptEnvelope(string $envelope): ?string
    {
        $body = substr($envelope, strlen(self::ENVELOPE_PREFIX));
        $segments = explode(':', $body);
        if (count($segments) !== 3) {
            return null;
        }

        $iv = self::base64UrlDecode($segments[0]);
        $tag = self::base64UrlDecode($segments[1]);
        $ciphertext = self::base64UrlDecode($segments[2]);

        if ($iv === null || $tag === null || $ciphertext === null || strlen($iv) !== 12 || strlen($tag) !== 16) {
            return null;
        }

        $plaintext = openssl_decrypt(
            $ciphertext,
            'aes-256-gcm',
            self::deriveStorageKey(),
            OPENSSL_RAW_DATA,
            $iv,
            $tag
        );

        return is_string($plaintext) ? $plaintext : null;
    }
}
