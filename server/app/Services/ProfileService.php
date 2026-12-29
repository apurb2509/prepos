<?php

declare(strict_types=1);

namespace PrepOS\Services;

use DateTimeImmutable;
use DateTimeZone;
use PDO;
use PrepOS\Helpers\Database;
use PrepOS\Repositories\DashboardRepository;

final class ProfileService
{
    public function __construct(
        private ?PDO $db = null,
        private readonly DashboardRepository $dashboard = new DashboardRepository(),
    ) {
        $this->db ??= Database::connection();
    }

    /**
     * Loads a searchable public PrepOS profile by username, including:
     * - Exact "User since X years, Y months, Z days" duration
     * - Unique one-time persistent QR token & SVG stored per user ID
     * - Task-completion activity graph for day / week / month / year
     * - DSA difficulty breakdown
     *
     * @return array<string, mixed>|null
     */
    public function getPublicProfile(string $username, string $range = 'week', ?int $viewerUserId = null): ?array
    {
        $stmt = $this->db->prepare(
            'SELECT u.id, u.full_name, u.username, u.gender, u.pos_coins,
                    u.profile_qr_token, u.profile_qr_svg, u.last_login_at, u.created_at,
                    p.avatar_url, p.target_role, p.bio,
                    COALESCE(s.timezone, "Asia/Kolkata") AS timezone
             FROM users u
             LEFT JOIN user_profiles p ON p.user_id = u.id
             LEFT JOIN user_settings s ON s.user_id = u.id
             WHERE LOWER(u.username) = LOWER(:username) AND u.status = "active"
             LIMIT 1'
        );
        $stmt->execute(['username' => trim($username)]);
        $user = $stmt->fetch();
        if (!is_array($user)) {
            return null;
        }

        $userId = (int) $user['id'];
        $tz = $this->safeTimezone((string) ($user['timezone'] ?? 'Asia/Kolkata'));
        $now = new DateTimeImmutable('now', $tz);

        // Ensure unique one-time QR token exists in database for this user ID
        $qrToken = (string) ($user['profile_qr_token'] ?? '');
        if ($qrToken === '') {
            $qrToken = sprintf('prepos-u%d-%s', $userId, bin2hex(random_bytes(10)));
            $upd = $this->db->prepare(
                'UPDATE users SET profile_qr_token = :tok WHERE id = :uid AND (profile_qr_token IS NULL OR profile_qr_token = "")'
            );
            $upd->execute(['tok' => $qrToken, 'uid' => $userId]);
            $reFetch = $this->db->prepare('SELECT profile_qr_token FROM users WHERE id = :uid LIMIT 1');
            $reFetch->execute(['uid' => $userId]);
            $qrToken = (string) ($reFetch->fetchColumn() ?: $qrToken);
        }

        // Exact "User since X years, Y months, Z days"
        $joinedRaw = (string) ($user['created_at'] ?? $now->format('Y-m-d H:i:s'));
        $joinedAt = (new DateTimeImmutable($joinedRaw, new DateTimeZone('UTC')))->setTimezone($tz);
        $diff = $joinedAt->diff($now);
        $years = (int) $diff->y;
        $months = (int) $diff->m;
        $days = (int) $diff->d;

        $memberSinceLabel = sprintf(
            'User since %d %s, %d %s, %d %s',
            $years,
            $years === 1 ? 'year' : 'years',
            $months,
            $months === 1 ? 'month' : 'months',
            $days,
            $days === 1 ? 'day' : 'days'
        );

        $lastVisitRaw = $user['last_login_at'] ?? $user['created_at'] ?? null;
        $lastVisitIso = null;
        $lastVisitLabel = 'Recently active';
        if (is_string($lastVisitRaw) && $lastVisitRaw !== '') {
            $lv = (new DateTimeImmutable($lastVisitRaw, new DateTimeZone('UTC')))->setTimezone($tz);
            $lastVisitIso = $lv->format('c');
            $lastVisitLabel = $this->formatRelativeVisit($lv, $now);
        }

        $safeRange = in_array(strtolower($range), ['day', 'week', 'month', 'year'], true)
            ? strtolower($range)
            : 'week';

        $activitySeries = $this->buildTaskActivitySeries($userId, $safeRange, $now);
        $dsa = $this->dashboard->getSolvedDsaCounts($userId);
        $streak = $this->dashboard->getCurrentDsaStreak($userId);
        $longestStreak = max($streak, $this->dashboard->getLongestDsaStreak($userId));

        return [
            'user_id' => $userId,
            'is_owner' => $viewerUserId !== null && $viewerUserId === $userId,
            'username' => (string) $user['username'],
            'full_name' => (string) $user['full_name'],
            'gender' => $user['gender'] ?? null,
            'avatar_url' => $user['avatar_url'] ?? null,
            'target_role' => $user['target_role'] ?? 'Software Development Engineer',
            'bio' => $user['bio'] ?? null,
            'pos_coins' => (int) ($user['pos_coins'] ?? 0),
            'streak' => $streak,
            'longest_streak' => $longestStreak,
            'joined_at_iso' => $joinedAt->format('c'),
            'joined_date_formatted' => $joinedAt->format('d M Y'),
            'member_since' => [
                'years' => $years,
                'months' => $months,
                'days' => $days,
                'label' => $memberSinceLabel,
            ],
            'last_visited_iso' => $lastVisitIso,
            'last_visited_label' => $lastVisitLabel,
            'profile_qr_token' => $qrToken,
            'profile_qr_svg' => $user['profile_qr_svg'] ?: null,
            'activity_range' => $safeRange,
            'activity_graph' => $activitySeries,
            'dsa_summary' => [
                'total_solved' => $dsa['total_solved'],
                'total_questions' => $dsa['total_questions'],
                'attempting' => $dsa['attempting'],
                'difficulty_distribution' => [
                    ['name' => 'Easy', 'solved' => $dsa['easy'], 'total' => $dsa['easy_total']],
                    ['name' => 'Moderate', 'solved' => $dsa['moderate'], 'total' => $dsa['moderate_total']],
                    ['name' => 'Hard', 'solved' => $dsa['hard'], 'total' => $dsa['hard_total']],
                ],
            ],
        ];
    }

    /**
     * Persists the generated unique QR SVG once against the user ID.
     */
    public function saveOneTimeQrSvg(int $userId, string $svg): bool
    {
        $trimmed = trim($svg);
        if ($trimmed === '' || !str_contains($trimmed, '<svg')) {
            throw new \InvalidArgumentException('Invalid QR SVG payload.');
        }

        $stmt = $this->db->prepare(
            'UPDATE users
             SET profile_qr_svg = :svg
             WHERE id = :uid AND (profile_qr_svg IS NULL OR profile_qr_svg = "")'
        );
        $stmt->execute(['svg' => $trimmed, 'uid' => $userId]);
        return $stmt->rowCount() > 0;
    }

    /**
     * Builds task-completion activity graph points for Day / Week / Month / Year.
     *
     * @return array<int, array{label: string, date: string, completed: int, total: int}>
     */
    private function buildTaskActivitySeries(int $userId, string $range, DateTimeImmutable $now): array
    {
        if ($range === 'day') {
            $today = $now->format('Y-m-d');
            $stmt = $this->db->prepare(
                'SELECT HOUR(completed_at) AS hr, COUNT(*) AS cnt
                 FROM tasks
                 WHERE user_id = :uid AND due_date = :today AND is_completed = 1 AND completed_at IS NOT NULL
                 GROUP BY HOUR(completed_at)'
            );
            $stmt->execute(['uid' => $userId, 'today' => $today]);
            $byHour = [];
            foreach ($stmt->fetchAll() as $r) {
                $byHour[(int) $r['hr']] = (int) $r['cnt'];
            }

            $totalStmt = $this->db->prepare('SELECT COUNT(*) FROM tasks WHERE user_id = :uid AND due_date = :today');
            $totalStmt->execute(['uid' => $userId, 'today' => $today]);
            $todayTotal = (int) ($totalStmt->fetchColumn() ?: 0);

            $slots = [
                ['00-04', 0, 3],
                ['04-08', 4, 7],
                ['08-12', 8, 11],
                ['12-16', 12, 15],
                ['16-20', 16, 19],
                ['20-24', 20, 23],
            ];
            $out = [];
            foreach ($slots as [$label, $hStart, $hEnd]) {
                $sum = 0;
                for ($h = $hStart; $h <= $hEnd; $h++) {
                    $sum += $byHour[$h] ?? 0;
                }
                $out[] = [
                    'label' => $label,
                    'date' => $today,
                    'completed' => $sum,
                    'total' => $todayTotal,
                ];
            }
            return $out;
        }

        if ($range === 'week') {
            $start = $now->modify('-6 days')->format('Y-m-d');
            $end = $now->format('Y-m-d');
            $map = $this->dashboard->getTaskCompletionByDateRange($userId, $start, $end);
            $out = [];
            for ($i = 6; $i >= 0; $i--) {
                $d = $now->modify("-{$i} days");
                $iso = $d->format('Y-m-d');
                $entry = $map[$iso] ?? ['completed' => 0, 'total' => 0];
                $out[] = [
                    'label' => $d->format('D'),
                    'date' => $iso,
                    'completed' => (int) $entry['completed'],
                    'total' => (int) $entry['total'],
                ];
            }
            return $out;
        }

        if ($range === 'month') {
            $start = $now->modify('-29 days')->format('Y-m-d');
            $end = $now->format('Y-m-d');
            $map = $this->dashboard->getTaskCompletionByDateRange($userId, $start, $end);
            $out = [];
            for ($i = 29; $i >= 0; $i--) {
                $d = $now->modify("-{$i} days");
                $iso = $d->format('Y-m-d');
                $entry = $map[$iso] ?? ['completed' => 0, 'total' => 0];
                $out[] = [
                    'label' => $d->format('d M'),
                    'date' => $iso,
                    'completed' => (int) $entry['completed'],
                    'total' => (int) $entry['total'],
                ];
            }
            return $out;
        }

        // Year: last 12 months aggregated
        $startMonth = $now->modify('first day of -11 months')->format('Y-m-d');
        $endDate = $now->format('Y-m-d');
        $stmt = $this->db->prepare(
            'SELECT DATE_FORMAT(due_date, "%Y-%m") AS ym,
                    COUNT(*) AS total,
                    SUM(CASE WHEN is_completed = 1 THEN 1 ELSE 0 END) AS completed
             FROM tasks
             WHERE user_id = :uid AND due_date BETWEEN :start_dt AND :end_dt
             GROUP BY DATE_FORMAT(due_date, "%Y-%m")'
        );
        $stmt->execute(['uid' => $userId, 'start_dt' => $startMonth, 'end_dt' => $endDate]);
        $byMonth = [];
        foreach ($stmt->fetchAll() as $r) {
            $byMonth[(string) $r['ym']] = [
                'completed' => (int) $r['completed'],
                'total' => (int) $r['total'],
            ];
        }

        $out = [];
        for ($i = 11; $i >= 0; $i--) {
            $m = $now->modify("first day of -{$i} months");
            $ym = $m->format('Y-m');
            $entry = $byMonth[$ym] ?? ['completed' => 0, 'total' => 0];
            $out[] = [
                'label' => $m->format('M Y'),
                'date' => $ym,
                'completed' => $entry['completed'],
                'total' => $entry['total'],
            ];
        }
        return $out;
    }

    private function formatRelativeVisit(DateTimeImmutable $visit, DateTimeImmutable $now): string
    {
        $diffSec = max(0, $now->getTimestamp() - $visit->getTimestamp());
        if ($diffSec < 300) {
            return 'Just now (' . $visit->format('d M Y, H:i') . ')';
        }
        if ($diffSec < 3600) {
            $mins = (int) floor($diffSec / 60);
            return "{$mins}m ago (" . $visit->format('d M Y, H:i') . ')';
        }
        if ($diffSec < 86400) {
            $hrs = (int) floor($diffSec / 3600);
            return "{$hrs}h ago (" . $visit->format('d M Y, H:i') . ')';
        }
        $days = (int) floor($diffSec / 86400);
        return "{$days}d ago (" . $visit->format('d M Y') . ')';
    }

    private function safeTimezone(string $tz): DateTimeZone
    {
        try {
            return new DateTimeZone($tz);
        } catch (\Throwable) {
            return new DateTimeZone('Asia/Kolkata');
        }
    }
}

