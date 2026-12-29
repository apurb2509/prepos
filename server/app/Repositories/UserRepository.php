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
     * @return array<string, mixed>|null
     */
    public function findById(int $id): ?array
    {
        $stmt = $this->db->prepare(
            'SELECT id, full_name, username, email, phone, email_verified_at, phone_verified_at, status, locked_until, last_login_at, created_at
             FROM users WHERE id = :id LIMIT 1'
        );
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
            'email' => strtolower($identifier),
            'username' => $identifier,
        ]);
        $row = $stmt->fetch();
        return is_array($row) ? $row : null;
    }

    public function existsByEmailOrUsername(string $email, string $username): ?string
    {
        $stmt = $this->db->prepare('SELECT email, username FROM users WHERE email = :email OR username = :username LIMIT 1');
        $stmt->execute([
            'email' => strtolower($email),
            'username' => $username,
        ]);
        $row = $stmt->fetch();
        if (!is_array($row)) {
            return null;
        }
        return strtolower((string) $row['email']) === strtolower($email) ? 'email' : 'username';
    }

    public function createWithDefaults(array $data): int
    {
        $this->db->beginTransaction();
        try {
            $stmt = $this->db->prepare(
                'INSERT INTO users (full_name, username, email, phone, gender, dob, password_hash, security_question, security_answer_hash, terms_accepted_at, status)
                 VALUES (:full_name, :username, :email, :phone, :gender, :dob, :password_hash, :security_question, :security_answer_hash, :terms_accepted_at, :status)'
            );
            $stmt->execute([
                'full_name' => $data['full_name'],
                'username' => $data['username'],
                'email' => strtolower($data['email']),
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

    public function markLastLogin(int $userId): void
    {
        $stmt = $this->db->prepare('UPDATE users SET last_login_at = NOW(), locked_until = NULL WHERE id = :id');
        $stmt->execute(['id' => $userId]);
    }

    public function updatePassword(int $userId, string $passwordHash): void
    {
        $stmt = $this->db->prepare('UPDATE users SET password_hash = :hash WHERE id = :id');
        $stmt->execute(['hash' => $passwordHash, 'id' => $userId]);
    }
}

