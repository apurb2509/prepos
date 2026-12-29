<?php

declare(strict_types=1);

namespace PrepOS\Repositories;

use PDO;
use PrepOS\Helpers\Database;

final class OtpRepository
{
    private PDO $db;

    public function __construct(?PDO $db = null)
    {
        $this->db = $db ?? Database::connection();
    }

    public function countRecentLoginFailures(string $identifier, string $ip, int $windowMinutes): int
    {
        $stmt = $this->db->prepare(
            'SELECT COUNT(*) FROM login_attempts
             WHERE (identifier = :identifier OR ip_address = :ip)
               AND succeeded = 0
               AND attempted_at >= DATE_SUB(NOW(), INTERVAL :mins MINUTE)'
        );
        $stmt->execute([
            'identifier' => strtolower($identifier),
            'ip' => $ip,
            'mins' => $windowMinutes,
        ]);
        return (int) $stmt->fetchColumn();
    }

    public function recordLoginAttempt(string $identifier, string $ip, bool $succeeded): void
    {
        $stmt = $this->db->prepare(
            'INSERT INTO login_attempts (identifier, ip_address, succeeded, attempted_at)
             VALUES (:identifier, :ip, :succeeded, NOW())'
        );
        $stmt->execute([
            'identifier' => strtolower($identifier),
            'ip' => $ip,
            'succeeded' => $succeeded ? 1 : 0,
        ]);
    }

    /**
     * @return array<string, mixed>|null
     */
    public function latestOtp(int $userId, string $purpose): ?array
    {
        $stmt = $this->db->prepare(
            'SELECT * FROM otp_verifications
             WHERE user_id = :user_id AND purpose = :purpose
             ORDER BY id DESC LIMIT 1'
        );
        $stmt->execute(['user_id' => $userId, 'purpose' => $purpose]);
        $row = $stmt->fetch();
        return is_array($row) ? $row : null;
    }

    public function createOtp(int $userId, string $channel, string $purpose, string $otpHash, int $expiryMinutes, int $maxAttempts): int
    {
        $stmt = $this->db->prepare(
            'INSERT INTO otp_verifications (user_id, channel, purpose, otp_hash, max_attempts, expires_at)
             VALUES (:user_id, :channel, :purpose, :otp_hash, :max_attempts, DATE_ADD(NOW(), INTERVAL :mins MINUTE))'
        );
        $stmt->execute([
            'user_id' => $userId,
            'channel' => $channel,
            'purpose' => $purpose,
            'otp_hash' => $otpHash,
            'max_attempts' => $maxAttempts,
            'mins' => $expiryMinutes,
        ]);
        return (int) $this->db->lastInsertId();
    }

    public function incrementAttempts(int $otpId): void
    {
        $stmt = $this->db->prepare('UPDATE otp_verifications SET attempts = attempts + 1 WHERE id = :id');
        $stmt->execute(['id' => $otpId]);
    }

    public function storeRecoveryToken(int $otpId, string $recoveryTokenHash): void
    {
        $stmt = $this->db->prepare(
            'UPDATE otp_verifications SET recovery_token_hash = :hash WHERE id = :id'
        );
        $stmt->execute(['hash' => $recoveryTokenHash, 'id' => $otpId]);
    }

    /**
     * @return array<string, mixed>|null
     */
    public function findByRecoveryToken(string $recoveryTokenHash): ?array
    {
        $stmt = $this->db->prepare(
            'SELECT * FROM otp_verifications
             WHERE recovery_token_hash = :hash AND used_at IS NULL AND expires_at > NOW()
             LIMIT 1'
        );
        $stmt->execute(['hash' => $recoveryTokenHash]);
        $row = $stmt->fetch();
        return is_array($row) ? $row : null;
    }

    public function markUsed(int $otpId): void
    {
        $stmt = $this->db->prepare('UPDATE otp_verifications SET used_at = NOW() WHERE id = :id');
        $stmt->execute(['id' => $otpId]);
    }
}

