<?php

declare(strict_types=1);

namespace PrepOS\Repositories;

use PDO;
use PrepOS\Helpers\Database;

final class ContestRepository
{
    public function __construct(private ?PDO $db = null)
    {
        $this->db ??= Database::connection();
    }

    /**
     * @param array<int, array<string, mixed>> $contests
     */
    public function upsertMany(array $contests, string $fetchedAtUtc): int
    {
        if ($contests === []) {
            return 0;
        }

        $stmt = $this->db->prepare(
            'INSERT INTO external_cp_contests (
                platform, external_id, title, contest_url, starts_at, duration_minutes, status, last_fetched_at
            ) VALUES (
                :platform, :external_id, :title, :contest_url, :starts_at, :duration_minutes, :status, :last_fetched_at
            )
            ON DUPLICATE KEY UPDATE
                title = VALUES(title),
                contest_url = VALUES(contest_url),
                starts_at = VALUES(starts_at),
                duration_minutes = VALUES(duration_minutes),
                status = VALUES(status),
                last_fetched_at = VALUES(last_fetched_at)'
        );

        $count = 0;
        foreach ($contests as $item) {
            $stmt->execute([
                'platform' => $item['platform'],
                'external_id' => $item['external_id'],
                'title' => substr((string) $item['title'], 0, 250),
                'contest_url' => substr((string) $item['contest_url'], 0, 495),
                'starts_at' => $item['starts_at_utc'],
                'duration_minutes' => max(15, (int) ($item['duration_minutes'] ?? 120)),
                'status' => $item['status'] ?? 'upcoming',
                'last_fetched_at' => $fetchedAtUtc,
            ]);
            $count++;
        }

        return $count;
    }

    public function pruneOldEnded(): void
    {
        $this->db->exec(
            "UPDATE external_cp_contests
             SET status = 'ended'
             WHERE DATE_ADD(starts_at, INTERVAL duration_minutes MINUTE) < UTC_TIMESTAMP()"
        );
        $this->db->exec(
            "DELETE FROM external_cp_contests
             WHERE DATE_ADD(starts_at, INTERVAL duration_minutes MINUTE) < DATE_SUB(UTC_TIMESTAMP(), INTERVAL 7 DAY)"
        );
    }

    /**
     * @return array<int, array<string, mixed>>
     */
    public function listUpcoming(?string $platform = null, int $daysAhead = 14): array
    {
        $sql = 'SELECT id, platform, external_id, title, contest_url, starts_at, duration_minutes, status, last_fetched_at
                FROM external_cp_contests
                WHERE DATE_ADD(starts_at, INTERVAL duration_minutes MINUTE) >= UTC_TIMESTAMP()
                  AND starts_at <= DATE_ADD(UTC_TIMESTAMP(), INTERVAL :days DAY)';

        $params = ['days' => max(1, min(60, $daysAhead))];

        if ($platform !== null && in_array($platform, ['leetcode', 'codechef', 'codeforces', 'atcoder'], true)) {
            $sql .= ' AND platform = :platform';
            $params['platform'] = $platform;
        }

        $sql .= ' ORDER BY starts_at ASC, id ASC';

        $stmt = $this->db->prepare($sql);
        foreach ($params as $key => $val) {
            $stmt->bindValue(':' . $key, $val, is_int($val) ? PDO::PARAM_INT : PDO::PARAM_STR);
        }
        $stmt->execute();

        return $stmt->fetchAll() ?: [];
    }

    public function getLastSyncedAt(): ?string
    {
        $stmt = $this->db->query('SELECT MAX(last_fetched_at) FROM external_cp_contests');
        $val = $stmt->fetchColumn();
        return is_string($val) && $val !== '' ? $val : null;
    }

    /**
     * Contests starting within the next N hours (default 24h = 1 day before).
     *
     * @return array<int, array<string, mixed>>
     */
    public function listWithinReminderWindow(int $hoursAhead = 24): array
    {
        $stmt = $this->db->prepare(
            'SELECT id, platform, external_id, title, contest_url, starts_at, duration_minutes
             FROM external_cp_contests
             WHERE starts_at > UTC_TIMESTAMP()
               AND starts_at <= DATE_ADD(UTC_TIMESTAMP(), INTERVAL :hours HOUR)
             ORDER BY starts_at ASC'
        );
        $stmt->bindValue(':hours', max(1, min(72, $hoursAhead)), PDO::PARAM_INT);
        $stmt->execute();
        return $stmt->fetchAll() ?: [];
    }
}
