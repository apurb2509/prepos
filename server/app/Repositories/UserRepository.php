<?php

declare(strict_types=1);

namespace PrepOS\Repositories;

use PDO;
use PrepOS\Helpers\Database;

final class UserRepository
{
    private PDO $db;

    public function __construct(?PDO $db = null)
    {
        $this->db = $db ?? Database::connection();
    }

    /**
     * Public-safe user projection (never returns password_hash or security_answer_hash).
     *
     * @return array<string, mixed>|null
     */
    public function findById(int $id): ?array
    {
        $stmt = $this->db->prepare(
            'SELECT id, first_name, last_name, full_name, username, username_change_count, username_changed_at, email, phone_country_code, phone_number, phone, gender, dob, email_verified_at, phone_verified_at, status, locked_until, last_login_at, created_at
             FROM users WHERE id = :id LIMIT 1'
        );
        $stmt->execute(['id' => $id]);
        $row = $stmt->fetch();
        return is_array($row) ? $row : null;
    }

    public function isUsernameAvailable(string $username, ?int $excludeUserId = null): bool
    {
        $clean = strtolower(trim($username));
        if ($clean === '') {
            return false;
        }
        if ($excludeUserId !== null && $excludeUserId > 0) {
            $stmt = $this->db->prepare(
                'SELECT 1 FROM users WHERE LOWER(username) = :u AND id != :eid LIMIT 1'
            );
            $stmt->execute(['u' => $clean, 'eid' => $excludeUserId]);
        } else {
            $stmt = $this->db->prepare('SELECT 1 FROM users WHERE LOWER(username) = :u LIMIT 1');
            $stmt->execute(['u' => $clean]);
        }
        return $stmt->fetchColumn() === false;
    }

    public function createRememberedLogin(int $userId, int $days = 30): string
    {
        $rawToken = bin2hex(random_bytes(32));
        $hash = hash('sha256', $rawToken);
        $expiresAt = date('Y-m-d H:i:s', time() + ($days * 86400));

        $stmt = $this->db->prepare(
            'INSERT INTO remembered_logins (user_id, token_hash, expires_at) VALUES (:uid, :hash, :exp)'
        );
        $stmt->execute([
            'uid' => $userId,
            'hash' => $hash,
            'exp' => $expiresAt,
        ]);

        return $rawToken;
    }

    public function findUserIdByRememberToken(string $rawToken): ?int
    {
        $clean = trim($rawToken);
        if ($clean === '') {
            return null;
        }
        $hash = hash('sha256', $clean);
        $stmt = $this->db->prepare(
            'SELECT user_id FROM remembered_logins
             WHERE token_hash = :hash AND revoked_at IS NULL AND expires_at > NOW()
             LIMIT 1'
        );
        $stmt->execute(['hash' => $hash]);
        $uid = $stmt->fetchColumn();
        return $uid !== false ? (int) $uid : null;
    }

    public function revokeRememberedLoginsForUser(int $userId): void
    {
        $stmt = $this->db->prepare(
            'UPDATE remembered_logins SET revoked_at = NOW() WHERE user_id = :uid AND revoked_at IS NULL'
        );
        $stmt->execute(['uid' => $userId]);
    }

    /**
     * Internal auth lookup including credential hashes.
     *
     * @return array<string, mixed>|null
     */
    public function findAuthRecordById(int $id): ?array
    {
        $stmt = $this->db->prepare('SELECT * FROM users WHERE id = :id LIMIT 1');
        $stmt->execute(['id' => $id]);
        $row = $stmt->fetch();
        return is_array($row) ? $row : null;
    }

    /**
     * @return array<string, mixed>|null
     */
    public function findByIdentifier(string $identifier): ?array
    {
        $stmt = $this->db->prepare(
            'SELECT * FROM users WHERE email = :email OR username = :username LIMIT 1'
        );
        $stmt->execute([
            'email' => strtolower(trim($identifier)),
            'username' => trim($identifier),
        ]);
        $row = $stmt->fetch();
        return is_array($row) ? $row : null;
    }

    public function existsByEmailOrUsername(string $email, string $username): ?string
    {
        $stmt = $this->db->prepare('SELECT email, username FROM users WHERE email = :email OR username = :username LIMIT 1');
        $stmt->execute([
            'email' => strtolower(trim($email)),
            'username' => trim($username),
        ]);
        $row = $stmt->fetch();
        if (!is_array($row)) {
            return null;
        }
        return strtolower((string) $row['email']) === strtolower(trim($email)) ? 'email' : 'username';
    }

    public function createWithDefaults(array $data): int
    {
        $this->db->beginTransaction();
        try {
            $stmt = $this->db->prepare(
                'INSERT INTO users (
                    first_name, last_name, full_name, username, email,
                    phone_country_code, phone_number, phone, gender, dob,
                    password_hash, password_scheme_version,
                    security_question, security_answer_hash, terms_accepted_at, status
                 ) VALUES (
                    :first_name, :last_name, :full_name, :username, :email,
                    :phone_country_code, :phone_number, :phone, :gender, :dob,
                    :password_hash, 2,
                    :security_question, :security_answer_hash, :terms_accepted_at, :status
                 )'
            );
            $stmt->execute([
                'first_name' => $data['first_name'] ?? null,
                'last_name' => $data['last_name'] ?? null,
                'full_name' => $data['full_name'],
                'username' => $data['username'],
                'email' => strtolower($data['email']),
                'phone_country_code' => $data['phone_country_code'] ?? null,
                'phone_number' => $data['phone_number'] ?? null,
                'phone' => $data['phone'] !== '' ? $data['phone'] : null,
                'gender' => $data['gender'] ?? null,
                'dob' => !empty($data['dob']) ? $data['dob'] : null,
                'password_hash' => $data['password_hash'],
                'security_question' => $data['security_question'] ?? null,
                'security_answer_hash' => $data['security_answer_hash'] ?? null,
                'terms_accepted_at' => !empty($data['terms_accepted']) ? date('Y-m-d H:i:s') : null,
                'status' => 'active',
            ]);

            $userId = (int) $this->db->lastInsertId();

            $this->db->prepare('INSERT INTO user_profiles (user_id, avatar_url) VALUES (:uid, :avatar)')
                ->execute([
                    'uid' => $userId,
                    'avatar' => $data['avatar_url'] ?? null,
                ]);

            $this->db->prepare(
                'INSERT INTO user_settings (user_id, readiness_weights) VALUES (:uid, :weights)'
            )->execute([
                'uid' => $userId,
                'weights' => json_encode([
                    'dsa' => 35,
                    'cs_fundamentals' => 20,
                    'aptitude' => 10,
                    'projects' => 15,
                    'mock_interviews' => 10,
                    'resume' => 10,
                ]),
            ]);

            $this->db->commit();
            return $userId;
        } catch (\Throwable $e) {
            $this->db->rollBack();
            throw $e;
        }
    }

    public function markEmailVerified(int $userId): void
    {
        $stmt = $this->db->prepare('UPDATE users SET email_verified_at = COALESCE(email_verified_at, NOW()) WHERE id = :id');
        $stmt->execute(['id' => $userId]);
    }

    public function markLastLogin(int $userId): void
    {
        $stmt = $this->db->prepare('UPDATE users SET last_login_at = NOW(), locked_until = NULL WHERE id = :id');
        $stmt->execute(['id' => $userId]);
    }

    public function updatePassword(int $userId, string $passwordHash): void
    {
        $stmt = $this->db->prepare('UPDATE users SET password_hash = :hash, password_scheme_version = 2 WHERE id = :id');
        $stmt->execute(['hash' => $passwordHash, 'id' => $userId]);
    }
}
