<?php

declare(strict_types=1);

namespace PrepOS\Services;

use PDO;
use PrepOS\Helpers\Database;
use PrepOS\Helpers\SimpleXlsxReader;

/**
 * Parses a multi-week DSA XLSX workbook (such as planner_file_excel.xlsx)
 * and builds a topic-wise, day-by-day curriculum approximating
 * 1 Easy, 1 Moderate (Medium), and 1 Hard question per day.
 */
final class DsaCourseImporter
{
    private const DEFAULT_WORKBOOK = __DIR__ . '/../../storage/uploads/planner_file_excel.xlsx';

    public static function defaultWorkbookPath(): string
    {
        return self::DEFAULT_WORKBOOK;
    }

    /**
     * Parses the workbook into an in-memory curriculum plan without touching the DB.
     * Useful for both DB import and deterministic unit testing.
     *
     * @return array{
     *   title: string,
     *   slug: string,
     *   source_filename: string,
     *   total_weeks: int,
     *   total_days: int,
     *   total_questions: int,
     *   prerequisites: array<int, array{title: string, url: ?string, estimate: ?string}>,
     *   resources: array<string, array<int, array{label: string, url: string}>>,
     *   weeks: array<int, array{
     *     week_number: int,
     *     title: string,
     *     topic_label: string,
     *     start_day_number: int,
     *     end_day_number: int,
     *     question_count: int,
     *     study_resources: array<int, array{label: string, url: ?string, notes: ?string}>,
     *     days: array<int, array{
     *       day_number: int,
     *       week_number: int,
     *       day_in_week: int,
     *       topic_focus: string,
     *       items: array<int, array{
     *         slot_order: int,
     *         target_tier: string,
     *         original_difficulty: string,
     *         normalized_difficulty: string,
     *         title: string,
     *         topic_name: string,
     *         source_platform: string,
     *         external_url: string,
     *         importance: int,
     *         mentor_notes: ?string,
     *         question_code: string
     *       }>
     *     }>
     *   }>
     * }
     */
    public static function buildPlanFromWorkbook(
        string $filePath,
        string $slug = 'prepos-12-week-dsa',
        string $title = '12-Phase Placement DSA Mastery'
    ): array {
        $parsed = SimpleXlsxReader::parseFile($filePath, static function (string $sheetName): bool {
            $trimmed = trim($sheetName);
            return strcasecmp($trimmed, 'Pre-Requisites') === 0
                || strcasecmp($trimmed, 'FreeResources') === 0
                || (bool) preg_match('/^Week[\s\-_]*\d+/i', $trimmed);
        });
        $prerequisites = [];
        $resources = [];
        $rawWeeks = [];

        foreach ($parsed['sheets'] as $sheet) {
            $name = trim($sheet['name']);
            if (strcasecmp($name, 'Pre-Requisites') === 0) {
                $prerequisites = self::extractPrerequisites($sheet['rows']);
                continue;
            }
            if (strcasecmp($name, 'FreeResources') === 0) {
                $resources = self::extractFreeResources($sheet['rows']);
                continue;
            }

            if (preg_match('/^Week[\s\-_]*(\d+)\s*(.*)$/i', $name, $m)) {
                $weekNum = (int) $m[1];
                $rawTopic = trim($m[2]);
                $cleanTopic = self::humanizeWeekTopic($rawTopic, $weekNum);
                $extracted = self::extractWeekData($sheet['rows'], $weekNum, $cleanTopic);
                $rawWeeks[$weekNum] = [
                    'week_number' => $weekNum,
                    'title' => "Phase-{$weekNum}: {$cleanTopic}",
                    'topic_label' => $cleanTopic,
                    'study_resources' => $extracted['study_resources'],
                    'questions' => $extracted['questions'],
                ];
            }
        }

        ksort($rawWeeks);

        $weeks = [];
        $globalDay = 1;
        $totalQuestions = 0;

        foreach ($rawWeeks as $week) {
            $weekQuestions = $week['questions'];
            $count = count($weekQuestions);
            if ($count === 0) {
                continue;
            }

            $daysInWeek = max(1, (int) ceil($count / 3));
            $scheduledDays = self::distributeWeekQuestions($weekQuestions, $daysInWeek);

            $startDay = $globalDay;
            $weekDays = [];
            foreach ($scheduledDays as $dayIndex => $items) {
                $dayInWeek = $dayIndex + 1;
                $topicsInDay = array_values(array_unique(array_map(static fn (array $q): string => $q['topic_name'], $items)));
                $topicFocus = $topicsInDay !== [] ? implode(' & ', array_slice($topicsInDay, 0, 2)) : $week['topic_label'];

                $slotItems = [];
                foreach ($items as $slotIdx => $item) {
                    $slotOrder = $slotIdx + 1;
                    $targetTier = $slotOrder === 1
                        ? 'easy'
                        : ($slotOrder === 2
                            ? ($item['normalized_difficulty'] === 'hard' && count($items) === 2 ? 'hard' : 'moderate')
                            : 'hard');

                    $item['slot_order'] = $slotOrder;
                    $item['target_tier'] = count($items) === 3
                        ? ($slotOrder === 1 ? 'easy' : ($slotOrder === 2 ? 'moderate' : 'hard'))
                        : $item['normalized_difficulty'];
                    $slotItems[] = $item;
                }

                $weekDays[] = [
                    'day_number' => $globalDay,
                    'week_number' => $week['week_number'],
                    'day_in_week' => $dayInWeek,
                    'topic_focus' => $topicFocus,
                    'items' => $slotItems,
                ];
                $globalDay++;
                $totalQuestions += count($slotItems);
            }

            $weeks[] = [
                'week_number' => $week['week_number'],
                'title' => $week['title'],
                'topic_label' => $week['topic_label'],
                'start_day_number' => $startDay,
                'end_day_number' => $globalDay - 1,
                'question_count' => $count,
                'study_resources' => $week['study_resources'],
                'days' => $weekDays,
            ];
        }

        return [
            'title' => $title,
            'slug' => $slug,
            'source_filename' => basename($filePath),
            'total_weeks' => count($weeks),
            'total_days' => max(0, $globalDay - 1),
            'total_questions' => $totalQuestions,
            'prerequisites' => $prerequisites,
            'resources' => $resources,
            'weeks' => $weeks,
        ];
    }

    /**
     * Persists the parsed 12-week course plan into MySQL / TiDB cleanly.
     */
    public static function importIntoDatabase(
        string $filePath,
        ?int $userId = null,
        string $slug = 'prepos-12-week-dsa',
        string $title = '12-Phase Placement DSA Mastery',
        bool $isSystem = true,
        ?PDO $pdo = null
    ): array {
        $db = $pdo ?? Database::connection();
        $plan = self::buildPlanFromWorkbook($filePath, $slug, $title);

        $existingStmt = $db->prepare('SELECT id FROM course_tracks WHERE slug = :slug LIMIT 1');
        $existingStmt->execute(['slug' => $plan['slug']]);
        $existing = $existingStmt->fetch();

        $db->beginTransaction();
        try {
            if ($existing) {
                $trackId = (int) $existing['id'];
                $upd = $db->prepare(
                    'UPDATE course_tracks
                     SET title = :title,
                         description = :description,
                         source_filename = :source_filename,
                         total_weeks = :total_weeks,
                         total_days = :total_days,
                         total_questions = :total_questions,
                         prerequisites_json = :prereq,
                         resources_json = :resources
                     WHERE id = :id'
                );
                $upd->execute([
                    'title' => $plan['title'],
                    'description' => 'Structured 12-phase topic-wise DSA course approximating 1 Easy, 1 Medium, and 1 Hard problem per day from Day 1.',
                    'source_filename' => $plan['source_filename'],
                    'total_weeks' => $plan['total_weeks'],
                    'total_days' => $plan['total_days'],
                    'total_questions' => $plan['total_questions'],
                    'prereq' => json_encode($plan['prerequisites'], JSON_UNESCAPED_SLASHES),
                    'resources' => json_encode($plan['resources'], JSON_UNESCAPED_SLASHES),
                    'id' => $trackId,
                ]);

                // Clear and re-insert weeks/days/items cleanly (preserve enrollments linked to track_id)
                $delWeeks = $db->prepare('DELETE FROM course_weeks WHERE track_id = :track_id');
                $delWeeks->execute(['track_id' => $trackId]);
            } else {
                $ins = $db->prepare(
                    'INSERT INTO course_tracks
                     (user_id, slug, title, description, source_filename, total_weeks, total_days, total_questions, prerequisites_json, resources_json, is_system)
                     VALUES (:user_id, :slug, :title, :description, :source_filename, :total_weeks, :total_days, :total_questions, :prereq, :resources, :is_system)'
                );
                $ins->execute([
                    'user_id' => $userId,
                    'slug' => $plan['slug'],
                    'title' => $plan['title'],
                    'description' => 'Structured 12-phase topic-wise DSA course approximating 1 Easy, 1 Medium, and 1 Hard problem per day from Day 1.',
                    'source_filename' => $plan['source_filename'],
                    'total_weeks' => $plan['total_weeks'],
                    'total_days' => $plan['total_days'],
                    'total_questions' => $plan['total_questions'],
                    'prereq' => json_encode($plan['prerequisites'], JSON_UNESCAPED_SLASHES),
                    'resources' => json_encode($plan['resources'], JSON_UNESCAPED_SLASHES),
                    'is_system' => $isSystem ? 1 : 0,
                ]);
                $trackId = (int) $db->lastInsertId();
            }

            $weekStmt = $db->prepare(
                'INSERT INTO course_weeks
                 (track_id, week_number, title, topic_label, start_day_number, end_day_number, question_count, study_resources_json)
                 VALUES (:track_id, :week_number, :title, :topic_label, :start_day_number, :end_day_number, :question_count, :study_resources)'
            );
            $dayStmt = $db->prepare(
                'INSERT INTO course_days
                 (track_id, week_id, day_number, week_number, day_in_week, topic_focus)
                 VALUES (:track_id, :week_id, :day_number, :week_number, :day_in_week, :topic_focus)'
            );
            $itemStmt = $db->prepare(
                'INSERT INTO course_day_items
                 (track_id, course_day_id, day_number, week_number, slot_order, target_tier, original_difficulty, normalized_difficulty, title, topic_name, source_platform, external_url, importance, mentor_notes, question_code)
                 VALUES (:track_id, :course_day_id, :day_number, :week_number, :slot_order, :target_tier, :original_difficulty, :normalized_difficulty, :title, :topic_name, :source_platform, :external_url, :importance, :mentor_notes, :question_code)'
            );

            foreach ($plan['weeks'] as $week) {
                $weekStmt->execute([
                    'track_id' => $trackId,
                    'week_number' => $week['week_number'],
                    'title' => $week['title'],
                    'topic_label' => $week['topic_label'],
                    'start_day_number' => $week['start_day_number'],
                    'end_day_number' => $week['end_day_number'],
                    'question_count' => $week['question_count'],
                    'study_resources' => json_encode($week['study_resources'], JSON_UNESCAPED_SLASHES),
                ]);
                $weekId = (int) $db->lastInsertId();

                foreach ($week['days'] as $day) {
                    $dayStmt->execute([
                        'track_id' => $trackId,
                        'week_id' => $weekId,
                        'day_number' => $day['day_number'],
                        'week_number' => $day['week_number'],
                        'day_in_week' => $day['day_in_week'],
                        'topic_focus' => $day['topic_focus'],
                    ]);
                    $dayId = (int) $db->lastInsertId();

                    foreach ($day['items'] as $item) {
                        $itemStmt->execute([
                            'track_id' => $trackId,
                            'course_day_id' => $dayId,
                            'day_number' => $day['day_number'],
                            'week_number' => $day['week_number'],
                            'slot_order' => $item['slot_order'],
                            'target_tier' => $item['target_tier'],
                            'original_difficulty' => $item['original_difficulty'],
                            'normalized_difficulty' => $item['normalized_difficulty'],
                            'title' => $item['title'],
                            'topic_name' => $item['topic_name'],
                            'source_platform' => $item['source_platform'],
                            'external_url' => $item['external_url'],
                            'importance' => $item['importance'],
                            'mentor_notes' => $item['mentor_notes'],
                            'question_code' => $item['question_code'],
                        ]);
                    }
                }
            }

            $db->commit();
        } catch (\Throwable $e) {
            if ($db->inTransaction()) {
                $db->rollBack();
            }
            throw $e;
        }

        return [
            'track_id' => $trackId,
            'slug' => $plan['slug'],
            'title' => $plan['title'],
            'total_weeks' => $plan['total_weeks'],
            'total_days' => $plan['total_days'],
            'total_questions' => $plan['total_questions'],
        ];
    }

    /**
     * Distributes a week's topic-wise questions across `$daysInWeek` consecutive days,
     * approximating 1 Easy + 1 Moderate + 1 Hard per day.
     *
     * @param array<int, array<string, mixed>> $questions
     * @return array<int, array<int, array<string, mixed>>>
     */
    public static function distributeWeekQuestions(array $questions, int $daysInWeek): array
    {
        $easy = [];
        $moderate = [];
        $hard = [];

        foreach ($questions as $q) {
            $tier = $q['normalized_difficulty'] ?? 'moderate';
            if ($tier === 'easy') {
                $easy[] = $q;
            } elseif ($tier === 'hard') {
                $hard[] = $q;
            } else {
                $moderate[] = $q;
            }
        }

        $total = count($questions);
        $base = intdiv($total, $daysInWeek);
        $extra = $total % $daysInWeek;
        $days = [];

        $diffRank = ['easy' => 0, 'moderate' => 1, 'hard' => 2];

        for ($d = 0; $d < $daysInWeek; $d++) {
            $cap = $base + ($d < $extra ? 1 : 0);
            $remainingDaysAfterThis = $daysInWeek - 1 - $d;
            $picked = [];

            if ($cap === 3) {
                $picked[] = self::popPrefer($easy, $moderate, $hard);
                $picked[] = self::popPrefer($moderate, $easy, $hard);

                // Slot 3: take Hard if available; otherwise borrow Moderate only if surplus won't starve remaining days
                if ($hard !== []) {
                    $picked[] = array_shift($hard);
                } elseif (count($moderate) > $remainingDaysAfterThis || $easy === []) {
                    $picked[] = self::popPrefer($moderate, $easy, $hard);
                } else {
                    $picked[] = array_shift($easy);
                }
            } elseif ($cap === 2) {
                $picked[] = self::popPrefer($easy, $moderate, $hard);
                if ($hard !== []) {
                    $picked[] = array_shift($hard);
                } else {
                    $picked[] = self::popPrefer($moderate, $easy, $hard);
                }
            } elseif ($cap === 1) {
                $picked[] = self::popPrefer($moderate, $easy, $hard);
            }

            $picked = array_values(array_filter($picked, static fn ($item): bool => $item !== null));
            usort($picked, static function (array $a, array $b) use ($diffRank): int {
                return ($diffRank[$a['normalized_difficulty']] ?? 1) <=> ($diffRank[$b['normalized_difficulty']] ?? 1);
            });

            $days[] = $picked;
        }

        return $days;
    }

    /**
     * @param array<int, array<string, mixed>> $primary
     * @param array<int, array<string, mixed>> $secondary
     * @param array<int, array<string, mixed>> $tertiary
     * @return array<string, mixed>|null
     */
    private static function popPrefer(array &$primary, array &$secondary, array &$tertiary): ?array
    {
        if ($primary !== []) {
            return array_shift($primary);
        }
        if ($secondary !== []) {
            return array_shift($secondary);
        }
        if ($tertiary !== []) {
            return array_shift($tertiary);
        }
        return null;
    }

    /**
     * @param array<int, array<string, array{value: string, link: ?string}>> $rows
     * @return array{questions: array<int, array<string, mixed>>, study_resources: array<int, array<string, mixed>>}
     */
    private static function extractWeekData(array $rows, int $weekNum, string $defaultTopic): array
    {
        $questions = [];
        $studyResources = [];
        $seenUrls = [];

        foreach ($rows as $rowIndex => $cols) {
            if ($rowIndex <= 2) {
                continue;
            }

            $colA = trim($cols['A']['value'] ?? '');
            $colB = trim($cols['B']['value'] ?? '');
            $cellC = $cols['C'] ?? ['value' => '', 'link' => null];
            $cellD = $cols['D'] ?? ['value' => '', 'link' => null];
            $colE = trim($cols['E']['value'] ?? '');
            $colF = trim($cols['F']['value'] ?? '');

            $isQuestionRow = $colA !== '' && is_numeric($colA) && (int) ((float) $colA) > 0 && ($cellC['value'] !== '' || $cellC['link'] !== null);

            if (!$isQuestionRow) {
                // Capture study playlists or guidance rows cleanly
                $url = self::resolvePreferredUrl($cellC['value'], $cellC['link'])
                    ?? self::resolvePreferredUrl($cellD['value'], $cellD['link']);
                $label = $cellC['value'] !== '' ? $cellC['value'] : $cellD['value'];
                $notes = $cellD['value'] !== '' && $cellD['value'] !== $label ? $cellD['value'] : ($colF !== '' ? $colF : null);
                if ($url !== null || (strlen($label) > 12 && stripos($label, 'SUCCESS MAP') === false)) {
                    $studyResources[] = [
                        'label' => str_starts_with($label, 'http') ? ($notes ?: 'Week Reference Video / Playlist') : $label,
                        'url' => $url,
                        'notes' => $url !== null && str_starts_with($label, 'http') ? $notes : ($notes ?: null),
                    ];
                }
                continue;
            }

            $url = self::resolvePreferredUrl($cellC['value'], $cellC['link']);
            if ($url === null) {
                continue;
            }

            // Deduplicate exact repeat problems within the same week while keeping clean order
            $normKey = self::normalizeUrlKey($url);
            if (isset($seenUrls[$normKey])) {
                continue;
            }
            $seenUrls[$normKey] = true;

            $originalDiff = $colB !== '' ? $colB : 'Medium';
            $normalizedDiff = self::normalizeDifficulty($originalDiff);
            $rawTopic = trim($cellD['value'] ?? '');
            $topicName = $rawTopic !== '' ? self::normalizeTopicName($rawTopic) : $defaultTopic;
            $importance = is_numeric($colE) ? max(1, min(5, (int) round((float) $colE))) : 3;
            $platform = self::detectPlatform($url);
            $title = self::deriveQuestionTitle($url, $topicName);
            $qIndex = count($questions) + 1;

            $questions[] = [
                'question_code' => sprintf('W%02d-Q%02d', $weekNum, $qIndex),
                'title' => $title,
                'original_difficulty' => $originalDiff,
                'normalized_difficulty' => $normalizedDiff,
                'topic_name' => $topicName,
                'source_platform' => $platform,
                'external_url' => $url,
                'importance' => $importance,
                'mentor_notes' => $colF !== '' ? $colF : null,
            ];
        }

        return [
            'questions' => $questions,
            'study_resources' => $studyResources,
        ];
    }

    private static function resolvePreferredUrl(string $text, ?string $link): ?string
    {
        $cleanText = preg_replace('/\s+/', '', trim($text)) ?: '';
        if (preg_match('/^https?:\/\/\S+$/i', $cleanText)) {
            return $cleanText;
        }
        if ($link !== null) {
            $cleanLink = trim($link);
            if (preg_match('/^https?:\/\/\S+$/i', $cleanLink)) {
                return $cleanLink;
            }
        }
        return null;
    }

    private static function normalizeUrlKey(string $url): string
    {
        $parts = parse_url(strtolower(trim($url)));
        if ($parts === false) {
            return strtolower(trim($url));
        }
        $host = preg_replace('/^www\./', '', $parts['host'] ?? '') ?: '';
        $path = rtrim($parts['path'] ?? '', '/');
        $path = preg_replace('/\/description$/', '', $path) ?: $path;
        return $host . $path;
    }

    private static function normalizeDifficulty(string $raw): string
    {
        $lower = strtolower(trim($raw));
        if (str_contains($lower, 'basic') || str_contains($lower, 'easy')) {
            return 'easy';
        }
        if (str_contains($lower, 'hard')) {
            return 'hard';
        }
        return 'moderate';
    }

    private static function normalizeTopicName(string $raw): string
    {
        $clean = trim(preg_replace('/\s+/', ' ', $raw) ?: '');
        $lower = strtolower($clean);
        return match ($lower) {
            'dp' => 'DP',
            'bfs', 'dfs', 'bfs/dfs' => strtoupper($lower),
            'dijistras', "dijkstra's", 'dijkstra' => "Dijkstra's Algorithm",
            'n-array tree' => 'N-ary Tree',
            'time complexity(15 mcqs.)' => 'Time Complexity (MCQs)',
            default => $clean,
        };
    }

    private static function detectPlatform(string $url): string
    {
        $host = strtolower((string) parse_url($url, PHP_URL_HOST));
        return match (true) {
            str_contains($host, 'leetcode.com') => 'LeetCode',
            str_contains($host, 'geeksforgeeks.org') => 'GeeksforGeeks',
            str_contains($host, 'hackerrank.com') => 'HackerRank',
            str_contains($host, 'interviewbit.com') => 'InterviewBit',
            str_contains($host, 'spoj.com') => 'SPOJ',
            str_contains($host, 'workat.tech') => 'WorkAtTech',
            default => 'Practice',
        };
    }

    private static function deriveQuestionTitle(string $url, string $fallbackTopic): string
    {
        $path = trim((string) parse_url($url, PHP_URL_PATH), '/');
        $segments = array_values(array_filter(explode('/', $path), static fn (string $s): bool => $s !== ''));

        // Strip trailing digits (/1, /0) or "description" or "problem"
        while ($segments !== []) {
            $last = strtolower((string) end($segments));
            if (in_array($last, ['description', 'problem', 'practice', '0', '1'], true) || ctype_digit($last)) {
                array_pop($segments);
            } else {
                break;
            }
        }

        $slug = (string) end($segments);
        if ($slug === '' || in_array(strtolower($slug), ['problems', 'challenges'], true)) {
            return $fallbackTopic . ' Practice Problem';
        }

        // Remove GFG trailing random numeric suffixes like "missing-number-in-array1416" or "-1587115620"
        $slug = preg_replace('/-\d{4,}$/', '', $slug) ?: $slug;
        $slug = preg_replace('/(?<=[a-z])\d{4,}$/i', '', $slug) ?: $slug;
        $slug = trim($slug, '-');

        $words = array_filter(explode('-', $slug), static fn (string $w): bool => $w !== '');
        $title = implode(' ', array_map(static function (string $word): string {
            $upper = strtoupper($word);
            if (in_array($upper, ['II', 'III', 'IV', 'BST', 'DFS', 'BFS', 'DP', 'LL', 'LRU', 'XOR', 'GCD', 'LCM', '2D'], true)) {
                return $upper;
            }
            return ucfirst(strtolower($word));
        }, $words));

        return substr($title !== '' ? $title : $fallbackTopic, 0, 200);
    }

    private static function humanizeWeekTopic(string $raw, int $weekNum): string
    {
        $clean = trim(preg_replace('/\s+/', ' ', $raw) ?: '');
        $replacements = [
            'TimeComplexity' => 'Time Complexity',
            'sliding win' => 'Sliding Window',
            'LinkedList' => 'Linked List',
            'Bit Manipulati' => 'Bit Manipulation',
            'Dp' => 'Dynamic Programming',
        ];
        $clean = str_ireplace(array_keys($replacements), array_values($replacements), $clean);
        return $clean !== '' ? $clean : "Week {$weekNum} DSA";
    }

    /**
     * @param array<int, array<string, array{value: string, link: ?string}>> $rows
     * @return array<int, array{title: string, url: ?string, estimate: ?string}>
     */
    private static function extractPrerequisites(array $rows): array
    {
        $items = [];
        foreach ($rows as $rowIndex => $cols) {
            if ($rowIndex <= 2) {
                continue;
            }
            $a = trim($cols['A']['value'] ?? '');
            $b = trim($cols['B']['value'] ?? '');
            $link = $cols['A']['link'] ?? null;
            if ($a === '') {
                continue;
            }
            $items[] = [
                'title' => $a,
                'url' => self::resolvePreferredUrl($a, $link),
                'estimate' => $b !== '' ? $b : null,
            ];
        }
        return $items;
    }

    /**
     * @param array<int, array<string, array{value: string, link: ?string}>> $rows
     * @return array<string, array<int, array{label: string, url: string}>>
     */
    private static function extractFreeResources(array $rows): array
    {
        $byLang = [];
        $currentLang = 'General';
        $lastNote = '';

        foreach ($rows as $rowIndex => $cols) {
            if ($rowIndex <= 2) {
                continue;
            }
            $val = trim($cols['A']['value'] ?? '');
            $link = $cols['A']['link'] ?? null;
            if ($val === '') {
                continue;
            }

            if (in_array(strtoupper($val), ['C++', 'JAVA', 'PYTHON', 'JAVASCRIPT'], true)) {
                $currentLang = $val;
                $byLang[$currentLang] = $byLang[$currentLang] ?? [];
                $lastNote = '';
                continue;
            }

            $url = self::resolvePreferredUrl($val, $link);
            if ($url !== null) {
                $byLang[$currentLang][] = [
                    'label' => $lastNote !== '' ? $lastNote : 'Course / Playlist',
                    'url' => $url,
                ];
            } else {
                $lastNote = $val;
            }
        }

        return $byLang;
    }
}

