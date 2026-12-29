<?php

declare(strict_types=1);

namespace PrepOS\Repositories;

use PDO;
use PrepOS\Helpers\Database;

final class SessionRepository
{
    private PDO $db;

    public function __construct(?PDO $db = null)
    {
        $this->db = $db ?? Database::connection();
    }

    public function create(array $data): int
    {
        $stmt = $this->db->prepare(
            'INSERT INTO sessions (user_id, token_hash, csrf_token, ip_address, user_agent, remember_me, expires_at, last_active_at)
             VALUES (:user_id, :token_hash, :csrf_token, :ip_address, :user_agent, :remember_me, :expires_at, NOW())'
        );
        $stmt->execute([
            'user_id' => $data['user_id'],
            'token_hash' => $data['token_hash'],
            'csrf_token' => $data['csrf_token'],
            'ip_address' => $data['ip_address'],
            'user_agent' => $data['user_agent'],
            'remember_me' => $data['remember_me'] ? 1 : 0,
            'expires_at' => $data['expires_at'],
        ]);
        return (int) $this->db->lastInsertId();
    }

    /**
     * @return array<string, mixed>|null
     */
    public function findValidByTokenHash(string $tokenHash): ?array
    {
        $stmt = $this->db->prepare(
            'SELECT * FROM sessions
             WHERE token_hash = :token_hash AND revoked_at IS NULL AND expires_at > NOW()
             LIMIT 1'
        );
        $stmt->execute(['token_hash' => $tokenHash]);
        $row = $stmt->fetch();
        return is_array($row) ? $row : null;
    }

    public function touch(int $sessionId): void
    {
        $stmt = $this->db->prepare('UPDATE sessions SET last_active_at = NOW() WHERE id = :id');
        $stmt->execute(['id' => $sessionId]);
    }

    public function revoke(int $sessionId): void
    {
        $stmt = $this->db->prepare('UPDATE sessions SET revoked_at = NOW() WHERE id = :id');
        $stmt->execute(['id' => $sessionId]);
    }

    public function revokeAllExcept(int $userId, int $currentSessionId): int
    {
        $stmt = $this->db->prepare(
            'UPDATE sessions SET revoked_at = NOW()
             WHERE user_id = :user_id AND id != :current_id AND revoked_at IS NULL'
        );
        $stmt->execute([
            'user_id' => $userId,
            'current_id' => $currentSessionId,
        ]);
        return $stmt->rowCount();
    }

    /**
     * @return array<int, array<string, mixed>>
     */
    public function listActiveForUser(int $userId): array
    {
        $stmt = $this->db->prepare(
            'SELECT id, ip_address, user_agent, remember_me, expires_at, last_active_at, created_at
             FROM sessions
             WHERE user_id = :user_id AND revoked_at IS NULL AND expires_at > NOW()
             ORDER BY last_active_at DESC'
        );
        $stmt->execute(['user_id' => $userId]);
        return $stmt->fetchAll();
    }
}

