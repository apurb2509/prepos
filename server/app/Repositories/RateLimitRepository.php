<?php

declare(strict_types=1);

namespace PrepOS\Repositories;

use PDO;
use PrepOS\Helpers\Database;
use PrepOS\Helpers\Security;

final class RateLimitRepository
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
     * @return array{allowed: bool, attempts: int, retry_after_seconds: int}
     */
    public function checkWindow(string $scope, string $subjectKey, int $maxAttempts, int $windowSeconds): array
    {
        $subjectHash = Security::hashToken($scope . ':' . strtolower($subjectKey));
        $stmt = $this->db->prepare(
            'SELECT attempts, window_started_at, blocked_until
             FROM rate_limits
             WHERE scope = :scope AND subject_hash = :subject_hash
             LIMIT 1'
        );
        $stmt->execute(['scope' => $scope, 'subject_hash' => $subjectHash]);
        $row = $stmt->fetch();

        if (!is_array($row)) {
            return ['allowed' => true, 'attempts' => 0, 'retry_after_seconds' => 0];
        }

        $now = time();
        if ($row['blocked_until'] !== null) {
            $blockedUntil = strtotime((string) $row['blocked_until']);
            if ($blockedUntil > $now) {
                return [
                    'allowed' => false,
                    'attempts' => (int) $row['attempts'],
                    'retry_after_seconds' => $blockedUntil - $now,
                ];
            }
        }

        $windowStarted = strtotime((string) $row['window_started_at']);
        if (($now - $windowStarted) > $windowSeconds) {
            return ['allowed' => true, 'attempts' => 0, 'retry_after_seconds' => 0];
        }

        $attempts = (int) $row['attempts'];
        if ($attempts >= $maxAttempts) {
            $remaining = max(1, ($windowStarted + $windowSeconds) - $now);
            return ['allowed' => false, 'attempts' => $attempts, 'retry_after_seconds' => $remaining];
        }

        return ['allowed' => true, 'attempts' => $attempts, 'retry_after_seconds' => 0];
    }

    public function incrementWindow(string $scope, string $subjectKey, int $windowSeconds, int $maxAttempts, int $blockSeconds): void
    {
        $subjectHash = Security::hashToken($scope . ':' . strtolower($subjectKey));
        $nowSql = date('Y-m-d H:i:s');

        $stmt = $this->db->prepare(
            'SELECT id, attempts, window_started_at FROM rate_limits
             WHERE scope = :scope AND subject_hash = :subject_hash LIMIT 1'
        );
        $stmt->execute(['scope' => $scope, 'subject_hash' => $subjectHash]);
        $row = $stmt->fetch();

        if (!is_array($row) || (time() - strtotime((string) $row['window_started_at'])) > $windowSeconds) {
            $blockedUntil = $maxAttempts <= 1 ? date('Y-m-d H:i:s', time() + $blockSeconds) : null;
            $upsert = $this->db->prepare(
                'INSERT INTO rate_limits (scope, subject_hash, attempts, window_started_at, blocked_until)
                 VALUES (:scope, :subject_hash, 1, :now_sql, :blocked_until)
                 ON DUPLICATE KEY UPDATE attempts = 1, window_started_at = :now_sql2, blocked_until = :blocked_until2'
            );
            $upsert->execute([
                'scope' => $scope,
                'subject_hash' => $subjectHash,
                'now_sql' => $nowSql,
                'blocked_until' => $blockedUntil,
                'now_sql2' => $nowSql,
                'blocked_until2' => $blockedUntil,
            ]);
            return;
        }

        $nextAttempts = ((int) $row['attempts']) + 1;
        $blockedUntil = $nextAttempts >= $maxAttempts ? date('Y-m-d H:i:s', time() + $blockSeconds) : null;
        $upd = $this->db->prepare(
            'UPDATE rate_limits SET attempts = :attempts, blocked_until = :blocked_until WHERE id = :id'
        );
        $upd->execute([
            'attempts' => $nextAttempts,
            'blocked_until' => $blockedUntil,
            'id' => (int) $row['id'],
        ]);
    }

    public function clearWindow(string $scope, string $subjectKey): void
    {
        $subjectHash = Security::hashToken($scope . ':' . strtolower($subjectKey));
        $stmt = $this->db->prepare('DELETE FROM rate_limits WHERE scope = :scope AND subject_hash = :subject_hash');
        $stmt->execute(['scope' => $scope, 'subject_hash' => $subjectHash]);
    }

    public function recordAuditEvent(?int $userId, string $eventType, string $ip, string $userAgent, array $details = []): void
    {
        $stmt = $this->db->prepare(
            'INSERT INTO security_audit_logs (user_id, event_type, ip_address, user_agent, details_json)
             VALUES (:uid, :event_type, :ip, :ua, :details)'
        );
        $stmt->execute([
            'uid' => $userId,
            'event_type' => $eventType,
            'ip' => $ip,
            'ua' => substr($userAgent, 0, 250),
            'details' => $details === [] ? null : json_encode($details, JSON_UNESCAPED_SLASHES),
        ]);
    }
}

