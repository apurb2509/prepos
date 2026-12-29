<?php

declare(strict_types=1);

namespace PrepOS\Services;

use DateTimeImmutable;
use DateTimeZone;
use DOMDocument;
use DOMXPath;
use PrepOS\Helpers\Logger;
use PrepOS\Repositories\ContestRepository;
use PrepOS\Repositories\NotificationRepository;

final class ContestFeedService
{
    private const STALE_SECONDS = 21600; // Auto-refresh every 6 hours on demand, or hourly via cron

    public const PLATFORM_LABELS = [
        'leetcode' => 'LeetCode',
        'codechef' => 'CodeChef',
        'codeforces' => 'Codeforces',
        'atcoder' => 'AtCoder',
    ];

    public const PLATFORM_HOME_URLS = [
        'leetcode' => 'https://leetcode.com/contest/',
        'codechef' => 'https://www.codechef.com/contests',
        'codeforces' => 'https://codeforces.com/contests',
        'atcoder' => 'https://atcoder.jp/contests/',
    ];

    public function __construct(
        private readonly ContestRepository $contests = new ContestRepository(),
        private readonly NotificationRepository $notifications = new NotificationRepository(),
    ) {
    }

    public function getContests(?string $platform = null, int $userId = 0, bool $forceSync = false): array
    {
        $syncReport = $this->syncIfStaleOrForced($forceSync);
        $this->contests->pruneOldEnded();

        if ($userId > 0) {
            $this->generateOneDayReminders($userId);
        }

        $rows = $this->contests->listUpcoming($platform, 14);
        $formatted = array_map(fn (array $row): array => $this->formatContestRow($row), $rows);

        $lastSyncedUtc = $this->contests->getLastSyncedAt();
        $lastSyncedIso = $lastSyncedUtc !== null
            ? gmdate('Y-m-d\TH:i:s\Z', (int) strtotime($lastSyncedUtc . ' UTC'))
            : null;

        return [
            'contests' => $formatted,
            'last_synced_at_iso' => $lastSyncedIso,
            'platform_links' => self::PLATFORM_HOME_URLS,
            'sync_report' => $syncReport,
        ];
    }

    /**
     * @return array<string, mixed>
     */
    public function syncIfStaleOrForced(bool $force = false): array
    {
        $lastSynced = $this->contests->getLastSyncedAt();
        if (!$force && $lastSynced !== null) {
            $age = time() - (int) strtotime($lastSynced . ' UTC');
            if ($age < self::STALE_SECONDS) {
                return ['refreshed' => false, 'reason' => 'fresh_cache'];
            }
        }

        return $this->syncAllPlatforms();
    }

    /**
     * Fetches upcoming weekly contests from LeetCode, CodeChef, Codeforces, and AtCoder.
     *
     * @return array<string, mixed>
     */
    public function syncAllPlatforms(): array
    {
        $nowUtc = gmdate('Y-m-d H:i:s');
        $fetched = [];
        $platformCounts = [];

        $fetchers = [
            'leetcode' => fn (): array => $this->fetchLeetCode(),
            'codechef' => fn (): array => $this->fetchCodeChef(),
            'codeforces' => fn (): array => $this->fetchCodeforces(),
            'atcoder' => fn (): array => $this->fetchAtCoder(),
        ];

        foreach ($fetchers as $platform => $fn) {
            try {
                $items = $fn();
                $platformCounts[$platform] = count($items);
                foreach ($items as $item) {
                    $fetched[] = $item;
                }
            } catch (\Throwable $e) {
                $platformCounts[$platform] = 0;
                Logger::warning('CP contest sync failed for platform', [
                    'platform' => $platform,
                    'error' => $e->getMessage(),
                ]);
            }
        }

        $saved = $this->contests->upsertMany($fetched, $nowUtc);
        $this->contests->pruneOldEnded();

        return [
            'refreshed' => true,
            'saved_count' => $saved,
            'platform_counts' => $platformCounts,
            'synced_at_iso' => gmdate('Y-m-d\TH:i:s\Z'),
        ];
    }

    /**
     * Generates idempotent in-app notifications 1 day (<= 24 hours) before every upcoming contest.
     */
    public function generateOneDayReminders(?int $onlyUserId = null): int
    {
        $upcomingWithin24h = $this->contests->listWithinReminderWindow(24);
        if ($upcomingWithin24h === []) {
            return 0;
        }

        $recipients = $this->notifications->listActiveReminderRecipients($onlyUserId);
        if ($recipients === []) {
            return 0;
        }

        $created = 0;
        $nowTs = time();

        foreach ($upcomingWithin24h as $contest) {
            $platform = (string) $contest['platform'];
            $platformLabel = self::PLATFORM_LABELS[$platform] ?? ucfirst($platform);
            $startTs = (int) strtotime((string) $contest['starts_at'] . ' UTC');
            $hoursLeft = max(1, (int) ceil(($startTs - $nowTs) / 3600));
            $dedupeKey = sprintf('cp_contest_reminder:%s:%s', $platform, (string) $contest['external_id']);

            foreach ($recipients as $user) {
                $tz = $this->safeTimezone($user['timezone']);
                $localStart = (new DateTimeImmutable('@' . $startTs))
                    ->setTimezone($tz)
                    ->format('D, d M Y · h:i A T');

                $title = sprintf('%s Contest Tomorrow: %s', $platformLabel, (string) $contest['title']);
                if ($hoursLeft <= 12) {
                    $title = sprintf('%s Contest in ~%dh: %s', $platformLabel, $hoursLeft, (string) $contest['title']);
                }

                $body = sprintf(
                    '%s starts at %s (Duration: %d min). Click Open Contest to jump directly to %s.',
                    (string) $contest['title'],
                    $localStart,
                    (int) $contest['duration_minutes'],
                    $platformLabel
                );

                if (
                    $this->notifications->createUnique(
                        $user['id'],
                        $title,
                        $body,
                        'contest_reminder',
                        (string) $contest['contest_url'],
                        $dedupeKey
                    )
                ) {
                    $created++;
                }
            }
        }

        return $created;
    }

    /**
     * @return array<int, array<string, mixed>>
     */
    private function fetchLeetCode(): array
    {
        $payload = json_encode([
            'query' => '{ allContests { title titleSlug startTime duration } }',
        ]);
        $raw = $this->httpRequest(
            'https://leetcode.com/graphql',
            'POST',
            $payload ?: '{}',
            ['Content-Type: application/json']
        );

        $decoded = json_decode($raw, true);
        $list = $decoded['data']['allContests'] ?? [];
        if (!is_array($list)) {
            return [];
        }

        $now = time();
        $cutoff = $now + 21 * 86400;
        $out = [];

        foreach ($list as $c) {
            $slug = trim((string) ($c['titleSlug'] ?? ''));
            $title = trim((string) ($c['title'] ?? ''));
            $startTs = (int) ($c['startTime'] ?? 0);
            $durationSec = (int) ($c['duration'] ?? 5400);
            if ($slug === '' || $title === '' || $startTs <= 0) {
                continue;
            }
            if (($startTs + $durationSec) < $now || $startTs > $cutoff) {
                continue;
            }

            $out[] = [
                'platform' => 'leetcode',
                'external_id' => $slug,
                'title' => $title,
                'contest_url' => 'https://leetcode.com/contest/' . $slug,
                'starts_at_utc' => gmdate('Y-m-d H:i:s', $startTs),
                'duration_minutes' => max(15, (int) round($durationSec / 60)),
                'status' => $startTs <= $now ? 'running' : 'upcoming',
            ];
        }

        return $out;
    }

    /**
     * @return array<int, array<string, mixed>>
     */
    private function fetchCodeChef(): array
    {
        $raw = $this->httpRequest(
            'https://www.codechef.com/api/list/contests/all?sort_by=START&sorting_order=asc&offset=0&mode=all'
        );
        $decoded = json_decode($raw, true);
        $combined = array_merge(
            is_array($decoded['present_contests'] ?? null) ? $decoded['present_contests'] : [],
            is_array($decoded['future_contests'] ?? null) ? $decoded['future_contests'] : []
        );

        $now = time();
        $cutoff = $now + 21 * 86400;
        $out = [];

        foreach ($combined as $c) {
            $code = trim((string) ($c['contest_code'] ?? ''));
            $name = trim((string) ($c['contest_name'] ?? ''));
            $iso = trim((string) ($c['contest_start_date_iso'] ?? ''));
            $durationMin = (int) ($c['contest_duration'] ?? 120);
            if ($code === '' || $name === '' || $iso === '') {
                continue;
            }

            $startTs = strtotime($iso);
            if ($startTs === false || ($startTs + $durationMin * 60) < $now || $startTs > $cutoff) {
                continue;
            }

            $out[] = [
                'platform' => 'codechef',
                'external_id' => $code,
                'title' => $name,
                'contest_url' => 'https://www.codechef.com/' . $code,
                'starts_at_utc' => gmdate('Y-m-d H:i:s', $startTs),
                'duration_minutes' => max(15, $durationMin),
                'status' => $startTs <= $now ? 'running' : 'upcoming',
            ];
        }

        return $out;
    }

    /**
     * @return array<int, array<string, mixed>>
     */
    private function fetchCodeforces(): array
    {
        $raw = $this->httpRequest('https://codeforces.com/api/contest.list?gym=false');
        $decoded = json_decode($raw, true);
        $list = $decoded['result'] ?? [];
        if (!is_array($list) || ($decoded['status'] ?? '') !== 'OK') {
            return [];
        }

        $now = time();
        $cutoff = $now + 21 * 86400;
        $out = [];

        foreach ($list as $c) {
            $phase = (string) ($c['phase'] ?? '');
            if ($phase !== 'BEFORE' && $phase !== 'CODING') {
                continue;
            }
            $id = (int) ($c['id'] ?? 0);
            $name = trim((string) ($c['name'] ?? ''));
            $startTs = (int) ($c['startTimeSeconds'] ?? 0);
            $durationSec = (int) ($c['durationSeconds'] ?? 7200);
            if ($id <= 0 || $name === '' || $startTs <= 0 || $startTs > $cutoff) {
                continue;
            }

            $out[] = [
                'platform' => 'codeforces',
                'external_id' => (string) $id,
                'title' => $name,
                'contest_url' => 'https://codeforces.com/contests/' . $id,
                'starts_at_utc' => gmdate('Y-m-d H:i:s', $startTs),
                'duration_minutes' => max(15, (int) round($durationSec / 60)),
                'status' => $phase === 'CODING' ? 'running' : 'upcoming',
            ];
        }

        return $out;
    }

    /**
     * @return array<int, array<string, mixed>>
     */
    private function fetchAtCoder(): array
    {
        $html = $this->httpRequest('https://atcoder.jp/contests/?lang=en');
        if ($html === '') {
            return [];
        }

        libxml_use_internal_errors(true);
        $dom = new DOMDocument();
        $dom->loadHTML($html);
        libxml_clear_errors();
        $xpath = new DOMXPath($dom);

        $now = time();
        $cutoff = $now + 21 * 86400;
        $out = [];

        foreach (['contest-table-action' => 'running', 'contest-table-upcoming' => 'upcoming'] as $tableId => $defaultStatus) {
            $rows = $xpath->query(sprintf('//div[@id="%s"]//tbody/tr', $tableId));
            if (!$rows) {
                continue;
            }

            foreach ($rows as $tr) {
                $tds = $xpath->query('./td', $tr);
                if (!$tds || $tds->length < 3) {
                    continue;
                }

                $timeRaw = trim((string) ($tds->item(0)?->textContent ?? ''));
                $link = $xpath->query('.//a[contains(@href,"/contests/")]', $tds->item(1))?->item(0);
                if (!$link) {
                    continue;
                }

                $href = trim($link->getAttribute('href'));
                $title = trim((string) $link->textContent);
                $durRaw = trim((string) ($tds->item(2)?->textContent ?? '01:40'));
                $startTs = strtotime($timeRaw);

                if ($href === '' || $title === '' || $startTs === false || $startTs > $cutoff) {
                    continue;
                }

                $slug = basename($href);
                $durationMin = 100;
                if (preg_match('/^(\d{1,2}):(\d{2})$/', $durRaw, $m)) {
                    $durationMin = ((int) $m[1]) * 60 + ((int) $m[2]);
                }

                $out[] = [
                    'platform' => 'atcoder',
                    'external_id' => $slug,
                    'title' => $title,
                    'contest_url' => str_starts_with($href, 'http') ? $href : 'https://atcoder.jp' . $href,
                    'starts_at_utc' => gmdate('Y-m-d H:i:s', $startTs),
                    'duration_minutes' => max(15, $durationMin),
                    'status' => $startTs <= $now ? 'running' : $defaultStatus,
                ];
            }
        }

        return $out;
    }

    /**
     * @param array<int, string> $extraHeaders
     */
    private function httpRequest(string $url, string $method = 'GET', ?string $body = null, array $extraHeaders = []): string
    {
        $headers = array_merge(
            [
                'User-Agent: Mozilla/5.0 (Windows NT 10.0; Win64; x64) PrepOS/1.0',
                'Accept: application/json, text/html;q=0.9',
            ],
            $extraHeaders
        );

        $opts = [
            'http' => [
                'method' => $method,
                'timeout' => 7,
                'ignore_errors' => true,
                'header' => implode("\r\n", $headers) . "\r\n",
            ],
        ];
        if ($body !== null) {
            $opts['http']['content'] = $body;
        }

        $ctx = stream_context_create($opts);
        $raw = @file_get_contents($url, false, $ctx);
        if (!is_string($raw)) {
            throw new \RuntimeException('Failed fetching contest feed from ' . $url);
        }
        return $raw;
    }

    /**
     * @return array<string, mixed>
     */
    private function formatContestRow(array $row): array
    {
        $startTs = (int) strtotime((string) $row['starts_at'] . ' UTC');
        $durationMin = (int) $row['duration_minutes'];
        $endTs = $startTs + ($durationMin * 60);
        $now = time();

        $status = 'upcoming';
        if ($now >= $startTs && $now <= $endTs) {
            $status = 'running';
        } elseif ($now > $endTs) {
            $status = 'ended';
        }

        $secondsUntil = max(0, $startTs - $now);
        return [
            'id' => (int) $row['id'],
            'platform' => (string) $row['platform'],
            'platform_label' => self::PLATFORM_LABELS[(string) $row['platform']] ?? ucfirst((string) $row['platform']),
            'external_id' => (string) $row['external_id'],
            'title' => (string) $row['title'],
            'contest_url' => (string) $row['contest_url'],
            'starts_at_iso' => gmdate('Y-m-d\TH:i:s\Z', $startTs),
            'duration_minutes' => $durationMin,
            'status' => $status,
            'reminder_active' => $status === 'upcoming' && $secondsUntil > 0 && $secondsUntil <= 86400,
        ];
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

