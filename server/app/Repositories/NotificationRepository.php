<?php

declare(strict_types=1);

namespace PrepOS\Repositories;

use PDO;
use PrepOS\Helpers\Database;

final class NotificationRepository
{
    public function __construct(private ?PDO $db = null)
    {
        $this->db ??= Database::connection();
    }

    /**
     * @return array<int, array<string, mixed>>
     */
    public function listForUser(int $userId, int $limit = 50): array
    {
        $stmt = $this->db->prepare(
            'SELECT id, title, body, link_url, type, is_read, read_at, created_at
             FROM notifications
             WHERE user_id = :user_id
             ORDER BY is_read ASC, created_at DESC, id DESC
             LIMIT :limit'
        );
        $stmt->bindValue(':user_id', $userId, PDO::PARAM_INT);
        $stmt->bindValue(':limit', max(1, min(200, $limit)), PDO::PARAM_INT);
        $stmt->execute();
        return $stmt->fetchAll() ?: [];
    }

    public function unreadCount(int $userId): int
    {
        $stmt = $this->db->prepare(
            'SELECT COUNT(*) FROM notifications WHERE user_id = :user_id AND is_read = 0'
        );
        $stmt->execute(['user_id' => $userId]);
        return (int) $stmt->fetchColumn();
    }

    public function markRead(int $userId, int $notificationId): void
    {
        $stmt = $this->db->prepare(
            'UPDATE notifications
             SET is_read = 1, read_at = COALESCE(read_at, NOW())
             WHERE id = :id AND user_id = :user_id'
        );
        $stmt->execute(['id' => $notificationId, 'user_id' => $userId]);
    }

    public function markAllRead(int $userId): void
    {
        $stmt = $this->db->prepare(
            'UPDATE notifications
             SET is_read = 1, read_at = COALESCE(read_at, NOW())
             WHERE user_id = :user_id AND is_read = 0'
        );
        $stmt->execute(['user_id' => $userId]);
    }

    public function createUnique(
        int $userId,
        string $title,
        string $body,
        string $type,
        ?string $linkUrl,
        string $dedupeKey
    ): bool {
        $stmt = $this->db->prepare(
            'INSERT IGNORE INTO notifications (user_id, title, body, link_url, type, dedupe_key, is_read)
             VALUES (:user_id, :title, :body, :link_url, :type, :dedupe_key, 0)'
        );
        $stmt->execute([
            'user_id' => $userId,
            'title' => substr($title, 0, 175),
            'body' => $body,
            'link_url' => $linkUrl !== null ? substr($linkUrl, 0, 495) : null,
            'type' => substr($type, 0, 55),
            'dedupe_key' => substr($dedupeKey, 0, 175),
        ]);
        return $stmt->rowCount() > 0;
    }

    /**
     * @return array<int, array{id: int, email: string, full_name: string, timezone: string, email_notifications: int}>
     */
    public function listActiveReminderRecipients(?int $onlyUserId = null): array
    {
        $sql = 'SELECT u.id, u.email, u.full_name,
                       COALESCE(s.timezone, "Asia/Kolkata") AS timezone,
                       COALESCE(s.notify_email, 1) AS email_notifications
                FROM users u
                LEFT JOIN user_settings s ON s.user_id = u.id
                WHERE u.status = "active"';
        $params = [];
        if ($onlyUserId !== null) {
            $sql .= ' AND u.id = :user_id';
            $params['user_id'] = $onlyUserId;
        }
        $stmt = $this->db->prepare($sql);
        $stmt->execute($params);
        $rows = $stmt->fetchAll() ?: [];
        return array_map(static fn (array $r): array => [
            'id' => (int) $r['id'],
            'email' => (string) $r['email'],
            'full_name' => (string) $r['full_name'],
            'timezone' => (string) ($r['timezone'] ?: 'Asia/Kolkata'),
            'email_notifications' => (int) $r['email_notifications'],
        ], $rows);
    }
}
