<?php

declare(strict_types=1);

namespace PrepOS\Services;

use PrepOS\Helpers\Config;
use PrepOS\Helpers\Security;

/**
 * Stateless HMAC-SHA256 OTP challenge issuer and verifier.
 * Never persists OTP digits or OTP hashes in the database.
 */
final class StatelessOtpService
{
    public const PURPOSE_EMAIL_VERIFY = 'email_verify';
    public const PURPOSE_PASSWORD_RESET = 'password_reset';
    public const PURPOSE_PASSWORD_CHANGE = 'password_change';

    /**
     * @return array{otp_code: string, challenge_token: string, masked_email: string, expires_in_seconds: int}
     */
    public function issueChallenge(
        int $userId,
        string $purpose,
        string $recipientEmail,
        string $stateFingerprint
    ): array {
        $otpCode = Security::generateOtp();
        $expiryMinutes = (int) Config::get('app', 'security.otp_expiry_minutes', 5);
        $expiresInSeconds = max(60, $expiryMinutes * 60);
        $expiresAt = time() + $expiresInSeconds;
        $nonce = Security::randomToken(16);
        $normalizedEmail = strtolower(trim($recipientEmail));

        $signature = $this->signChallenge(
            $userId,
            $purpose,
            $normalizedEmail,
            $otpCode,
            $expiresAt,
            $nonce,
            $stateFingerprint
        );

        $envelope = json_encode([
            'uid' => $userId,
            'purpose' => $purpose,
            'email' => $normalizedEmail,
            'exp' => $expiresAt,
            'nonce' => $nonce,
            'sig' => $signature,
        ], JSON_UNESCAPED_SLASHES);

        return [
            'otp_code' => $otpCode,
            'challenge_token' => Security::base64UrlEncode((string) $envelope),
            'masked_email' => Security::maskEmail($normalizedEmail),
            'expires_in_seconds' => $expiresInSeconds,
        ];
    }

    /**
     * @return array{valid: bool, user_id?: int, email?: string, nonce?: string, reason?: string}
     */
    public function verifyChallenge(
        string $challengeToken,
        string $submittedOtp,
        string $expectedPurpose,
        string $currentStateFingerprint
    ): array {
        $decodedRaw = Security::base64UrlDecode(trim($challengeToken));
        if ($decodedRaw === null) {
            return ['valid' => false, 'reason' => 'Invalid verification challenge.'];
        }

        $payload = json_decode($decodedRaw, true);
        if (!is_array($payload)) {
            return ['valid' => false, 'reason' => 'Malformed verification challenge.'];
        }

        $userId = (int) ($payload['uid'] ?? 0);
        $purpose = (string) ($payload['purpose'] ?? '');
        $email = (string) ($payload['email'] ?? '');
        $expiresAt = (int) ($payload['exp'] ?? 0);
        $nonce = (string) ($payload['nonce'] ?? '');
        $expectedSig = (string) ($payload['sig'] ?? '');

        if ($userId <= 0 || $purpose !== $expectedPurpose || $nonce === '' || $expectedSig === '') {
            return ['valid' => false, 'reason' => 'Invalid verification challenge.'];
        }

        if ($expiresAt < time()) {
            return ['valid' => false, 'reason' => 'OTP has expired. Please request a new code.'];
        }

        $computedSig = $this->signChallenge(
            $userId,
            $purpose,
            $email,
            trim($submittedOtp),
            $expiresAt,
            $nonce,
            $currentStateFingerprint
        );

        if (!hash_equals($expectedSig, $computedSig)) {
            return ['valid' => false, 'reason' => 'Incorrect OTP code.'];
        }

        return [
            'valid' => true,
            'user_id' => $userId,
            'email' => $email,
            'nonce' => $nonce,
        ];
    }

    public function extractChallengeMeta(string $challengeToken): ?array
    {
        $decodedRaw = Security::base64UrlDecode(trim($challengeToken));
        if ($decodedRaw === null) {
            return null;
        }
        $payload = json_decode($decodedRaw, true);
        return is_array($payload) ? $payload : null;
    }

    public function issueRecoveryToken(int $userId, string $currentPasswordHash): string
    {
        $expiresAt = time() + 600; // 10 minutes to complete password reset
        $nonce = Security::randomToken(12);
        $pwFingerprint = substr($currentPasswordHash, -20);
        $sig = hash_hmac(
            'sha256',
            "recover|{$userId}|{$expiresAt}|{$nonce}|{$pwFingerprint}",
            $this->signingKey()
        );

        return Security::base64UrlEncode((string) json_encode([
            'uid' => $userId,
            'exp' => $expiresAt,
            'nonce' => $nonce,
            'sig' => $sig,
        ]));
    }

    /**
     * @param callable(int): ?array $findUserById
     * @return array<string, mixed>|null
     */
    public function verifyRecoveryToken(string $recoveryToken, callable $findUserById): ?array
    {
        $raw = Security::base64UrlDecode(trim($recoveryToken));
        if ($raw === null) {
            return null;
        }
        $payload = json_decode($raw, true);
        if (!is_array($payload)) {
            return null;
        }

        $userId = (int) ($payload['uid'] ?? 0);
        $expiresAt = (int) ($payload['exp'] ?? 0);
        $nonce = (string) ($payload['nonce'] ?? '');
        $expectedSig = (string) ($payload['sig'] ?? '');

        if ($userId <= 0 || $expiresAt < time() || $nonce === '' || $expectedSig === '') {
            return null;
        }

        $user = $findUserById($userId);
        if (!is_array($user)) {
            return null;
        }

        $pwFingerprint = substr((string) ($user['password_hash'] ?? ''), -20);
        $computedSig = hash_hmac(
            'sha256',
            "recover|{$userId}|{$expiresAt}|{$nonce}|{$pwFingerprint}",
            $this->signingKey()
        );

        return hash_equals($expectedSig, $computedSig) ? $user : null;
    }

    private function signChallenge(
        int $userId,
        string $purpose,
        string $email,
        string $otpCode,
        int $expiresAt,
        string $nonce,
        string $stateFingerprint
    ): string {
        $canonical = "{$userId}|{$purpose}|{$email}|{$otpCode}|{$expiresAt}|{$nonce}|{$stateFingerprint}";
        return hash_hmac('sha256', $canonical, $this->signingKey());
    }

    private function signingKey(): string
    {
        return (string) Config::get('app', 'otp_signing_key', Config::get('app', 'key', ''));
    }
}

