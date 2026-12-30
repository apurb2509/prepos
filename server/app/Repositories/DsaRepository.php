<?php

declare(strict_types=1);

namespace PrepOS\Repositories;

use PDO;
use PrepOS\Helpers\Database;

final class DsaRepository
{
    private PDO $db;

    public function __construct(?PDO $db = null)
    {
        $this->db = $db ?? Database::connection();
    }

    public function getPreferredTrack(int $userId): ?array
    {
        $stmt = $this->db->prepare(
            'SELECT ct.*
             FROM course_tracks ct
             LEFT JOIN user_course_enrollments uce
               ON uce.track_id = ct.id AND uce.user_id = :uid
             WHERE ct.user_id = :uid_owner OR ct.is_system = 1
             ORDER BY (uce.id IS NOT NULL) DESC, (ct.user_id = :uid_sort) DESC, ct.id DESC
             LIMIT 1'
        );
        $stmt->execute([
            'uid' => $userId,
            'uid_owner' => $userId,
            'uid_sort' => $userId,
        ]);
        $row = $stmt->fetch();
        return is_array($row) ? $row : null;
    }

    public function getTrackById(int $trackId): ?array
    {
        $stmt = $this->db->prepare('SELECT * FROM course_tracks WHERE id = :id LIMIT 1');
        $stmt->execute(['id' => $trackId]);
        $row = $stmt->fetch();
        return is_array($row) ? $row : null;
    }

    public function getEnrollment(int $userId, int $trackId): ?array
    {
        $stmt = $this->db->prepare(
            'SELECT * FROM user_course_enrollments WHERE user_id = :uid AND track_id = :tid LIMIT 1'
        );
        $stmt->execute(['uid' => $userId, 'tid' => $trackId]);
        $row = $stmt->fetch();
        return is_array($row) ? $row : null;
    }

    public function upsertEnrollment(int $userId, int $trackId, string $startedDate): array
    {
        $existing = $this->getEnrollment($userId, $trackId);
        if ($existing !== null) {
            $stmt = $this->db->prepare(
                'UPDATE user_course_enrollments
                 SET started_date = :sdate, status = "active", last_viewed_day = 1
                 WHERE id = :id'
            );
            $stmt->execute(['sdate' => $startedDate, 'id' => (int) $existing['id']]);
        } else {
            $stmt = $this->db->prepare(
                'INSERT INTO user_course_enrollments (user_id, track_id, started_date, status, last_viewed_day)
                 VALUES (:uid, :tid, :sdate, "active", 1)'
            );
            $stmt->execute(['uid' => $userId, 'tid' => $trackId, 'sdate' => $startedDate]);
        }

        return $this->getEnrollment($userId, $trackId) ?? [];
    }

    public function resetCourseForUser(int $userId, int $trackId): void
    {
        $startedTx = !$this->db->inTransaction();
        if ($startedTx) {
            $this->db->beginTransaction();
        }

        try {
            $delEnroll = $this->db->prepare(
                'DELETE FROM user_course_enrollments WHERE user_id = :uid AND track_id = :tid'
            );
            $delEnroll->execute(['uid' => $userId, 'tid' => $trackId]);

            $qIdsStmt = $this->db->prepare(
                'SELECT q.id
                 FROM questions q
                 INNER JOIN course_day_items ci ON ci.question_code = q.question_code AND ci.track_id = :tid
                 WHERE q.user_id = :uid'
            );
            $qIdsStmt->execute(['uid' => $userId, 'tid' => $trackId]);
            $questionIds = array_map('intval', $qIdsStmt->fetchAll(PDO::FETCH_COLUMN));

            if ($questionIds !== []) {
                foreach (array_chunk($questionIds, 100) as $chunk) {
                    $placeholders = implode(', ', array_fill(0, count($chunk), '?'));

                    $delDailyItems = $this->db->prepare(
                        "DELETE FROM daily_question_items WHERE question_id IN ({$placeholders})"
                    );
                    $delDailyItems->execute($chunk);

                    $delAttempts = $this->db->prepare(
                        "DELETE FROM question_attempts WHERE user_id = ? AND question_id IN ({$placeholders})"
                    );
                    $delAttempts->execute(array_merge([$userId], $chunk));

                    $resetQ = $this->db->prepare(
                        "UPDATE questions
                         SET status = 'not_started',
                             completed_at = NULL,
                             revision_required = 0,
                             scheduled_date = NULL,
                             personal_notes = NULL
                         WHERE user_id = ? AND id IN ({$placeholders})"
                    );
                    $resetQ->execute(array_merge([$userId], $chunk));
                }
            }

            $cleanupSets = $this->db->prepare(
                'DELETE dqs FROM daily_question_sets dqs
                 LEFT JOIN daily_question_items dqi ON dqi.daily_set_id = dqs.id
                 WHERE dqs.user_id = :uid AND dqi.id IS NULL'
            );
            $cleanupSets->execute(['uid' => $userId]);

            if ($startedTx) {
                $this->db->commit();
            }
        } catch (\Throwable $e) {
            if ($startedTx && $this->db->inTransaction()) {
                $this->db->rollBack();
            }
            throw $e;
        }
    }

    public function getWeeks(int $trackId): array
    {
        $stmt = $this->db->prepare(
            'SELECT id, track_id, week_number, title, topic_label, start_day_number, end_day_number, question_count, study_resources_json
             FROM course_weeks
             WHERE track_id = :tid
             ORDER BY week_number ASC'
        );
        $stmt->execute(['tid' => $trackId]);
        return $stmt->fetchAll();
    }

    public function getTrackProgressCounts(int $trackId, int $userId): array
    {
        $stmt = $this->db->prepare(
            'SELECT
                COUNT(ci.id) AS total_items,
                SUM(CASE WHEN q.status = "solved" THEN 1 ELSE 0 END) AS solved_items,
                SUM(CASE WHEN q.status = "attempted" THEN 1 ELSE 0 END) AS attempted_items,
                SUM(CASE WHEN q.status = "needs_revision" THEN 1 ELSE 0 END) AS revision_items
             FROM course_day_items ci
             LEFT JOIN questions q
               ON q.user_id = :uid AND q.question_code = ci.question_code
             WHERE ci.track_id = :tid'
        );
        $stmt->execute(['uid' => $userId, 'tid' => $trackId]);
        $row = $stmt->fetch() ?: [];

        return [
            'total' => (int) ($row['total_items'] ?? 0),
            'solved' => (int) ($row['solved_items'] ?? 0),
            'attempted' => (int) ($row['attempted_items'] ?? 0),
            'needs_revision' => (int) ($row['revision_items'] ?? 0),
        ];
    }

    public function getWeekProgressMap(int $trackId, int $userId): array
    {
        $stmt = $this->db->prepare(
            'SELECT ci.week_number,
                    COUNT(ci.id) AS total_items,
                    SUM(CASE WHEN q.status = "solved" THEN 1 ELSE 0 END) AS solved_items
             FROM course_day_items ci
             LEFT JOIN questions q
               ON q.user_id = :uid AND q.question_code = ci.question_code
             WHERE ci.track_id = :tid
             GROUP BY ci.week_number'
        );
        $stmt->execute(['uid' => $userId, 'tid' => $trackId]);
        $map = [];
        foreach ($stmt->fetchAll() as $row) {
            $map[(int) $row['week_number']] = [
                'total' => (int) $row['total_items'],
                'solved' => (int) $row['solved_items'],
            ];
        }
        return $map;
    }

    public function getDayWithItems(int $trackId, int $dayNumber, int $userId): ?array
    {
        $dayStmt = $this->db->prepare(
            'SELECT cd.*, cw.title AS week_title, cw.topic_label AS week_topic, cw.study_resources_json
             FROM course_days cd
             INNER JOIN course_weeks cw ON cw.id = cd.week_id
             WHERE cd.track_id = :tid AND cd.day_number = :dnum
             LIMIT 1'
        );
        $dayStmt->execute(['tid' => $trackId, 'dnum' => $dayNumber]);
        $day = $dayStmt->fetch();
        if (!is_array($day)) {
            return null;
        }

        $itemsStmt = $this->db->prepare(
            'SELECT ci.*, q.id AS question_id, COALESCE(q.status, "not_started") AS status,
                    q.personal_notes, q.completed_at, q.scheduled_date
             FROM course_day_items ci
             LEFT JOIN questions q
               ON q.user_id = :uid AND q.question_code = ci.question_code
             WHERE ci.course_day_id = :day_id
             ORDER BY ci.slot_order ASC'
        );
        $itemsStmt->execute(['uid' => $userId, 'day_id' => (int) $day['id']]);

        $day['study_resources'] = json_decode((string) ($day['study_resources_json'] ?? '[]'), true) ?: [];
        unset($day['study_resources_json']);
        $day['items'] = $itemsStmt->fetchAll();

        return $day;
    }

    public function getWeekDaysWithItems(int $trackId, int $weekNumber, int $userId): array
    {
        $daysStmt = $this->db->prepare(
            'SELECT * FROM course_days WHERE track_id = :tid AND week_number = :wnum ORDER BY day_number ASC'
        );
        $daysStmt->execute(['tid' => $trackId, 'wnum' => $weekNumber]);
        $days = $daysStmt->fetchAll();
        if ($days === []) {
            return [];
        }

        $itemsStmt = $this->db->prepare(
            'SELECT ci.*, q.id AS question_id, COALESCE(q.status, "not_started") AS status,
                    q.personal_notes, q.completed_at, q.scheduled_date
             FROM course_day_items ci
             LEFT JOIN questions q
               ON q.user_id = :uid AND q.question_code = ci.question_code
             WHERE ci.track_id = :tid AND ci.week_number = :wnum
             ORDER BY ci.day_number ASC, ci.slot_order ASC'
        );
        $itemsStmt->execute(['uid' => $userId, 'tid' => $trackId, 'wnum' => $weekNumber]);

        $byDay = [];
        foreach ($itemsStmt->fetchAll() as $item) {
            $byDay[(int) $item['day_number']][] = $item;
        }

        foreach ($days as &$day) {
            $dNum = (int) $day['day_number'];
            $day['items'] = $byDay[$dNum] ?? [];
        }

        return $days;
    }

    /**
     * @return array<string, array<string, mixed>>
     */
    public static function loadQuestionSpecsCatalog(): array
    {
        static $cache = null;
        if ($cache !== null) {
            return $cache;
        }
        $path = dirname(__DIR__, 2) . '/database/data/course_test_cases.json';
        if (!is_file($path)) {
            $cache = [];
            return $cache;
        }
        $raw = file_get_contents($path);
        $decoded = is_string($raw) ? json_decode($raw, true) : null;
        $cache = is_array($decoded) ? $decoded : [];
        return $cache;
    }

    public function hasTrackQuestionsForUser(int $userId, int $trackId): bool
    {
        $stmt = $this->db->prepare(
            'SELECT 1
             FROM questions q
             INNER JOIN course_day_items ci ON ci.id = q.course_item_id
             WHERE q.user_id = :uid AND ci.track_id = :tid
             LIMIT 1'
        );
        $stmt->execute(['uid' => $userId, 'tid' => $trackId]);
        return $stmt->fetchColumn() !== false;
    }

    /**
     * Materializes all course_day_items into the user's `questions` bank in fast batches
     * so Question Library filtering, Daily Engine, 3-Day Exams, and Dashboard analytics stay synced.
     */
    public function materializeTrackQuestionsForUser(int $userId, int $trackId, ?string $startedDate = null): void
    {
        $itemsStmt = $this->db->prepare(
            'SELECT * FROM course_day_items WHERE track_id = :tid ORDER BY day_number ASC, slot_order ASC'
        );
        $itemsStmt->execute(['tid' => $trackId]);
        $courseItems = $itemsStmt->fetchAll();
        if ($courseItems === []) {
            return;
        }

        // Collect unique topics and ensure question_topics exist
        $topicMap = $this->ensureTopicsForUser(
            $userId,
            array_values(array_unique(array_column($courseItems, 'topic_name')))
        );

        // Fetch existing question codes for this user so we preserve solved statuses
        $existingStmt = $this->db->prepare('SELECT question_code FROM questions WHERE user_id = :uid');
        $existingStmt->execute(['uid' => $userId]);
        $existingCodes = array_flip($existingStmt->fetchAll(PDO::FETCH_COLUMN));

        $catalog = self::loadQuestionSpecsCatalog();
        $startDt = $startedDate !== null ? new \DateTimeImmutable($startedDate) : null;
        $toInsert = [];
        $toUpdate = [];

        foreach ($courseItems as $ci) {
            $code = (string) $ci['question_code'];
            $dayNum = (int) $ci['day_number'];
            $scheduled = $startDt !== null ? $startDt->modify('+' . ($dayNum - 1) . ' days')->format('Y-m-d') : null;
            $topicName = (string) $ci['topic_name'];
            $topicSlug = $this->slugify($topicName);
            $topicId = $topicMap[$topicSlug] ?? null;
            $spec = $catalog[$code] ?? null;

            $statement = is_array($spec) && !empty($spec['summary'])
                ? (string) $spec['summary']
                : sprintf(
                    "Phase-%d · Day %d (%s)\nPlatform: %s (%s)\nNotes: %s",
                    (int) $ci['week_number'],
                    $dayNum,
                    $topicName,
                    (string) $ci['source_platform'],
                    (string) $ci['original_difficulty'],
                    (string) ($ci['mentor_notes'] ?? 'Follow standard optimal time & space complexity.')
                );
            $inputFmt = is_array($spec) ? (string) ($spec['input_format'] ?? '') : '';
            $outputFmt = is_array($spec) ? (string) ($spec['output_format'] ?? '') : '';
            $constraints = is_array($spec) ? (string) ($spec['constraints'] ?? '') : '';
            $sampleCasesJson = is_array($spec) && !empty($spec['cases'])
                ? json_encode($spec['cases'], JSON_UNESCAPED_UNICODE)
                : null;
            $hiddenCasesJson = is_array($spec) && !empty($spec['hidden_cases'])
                ? json_encode($spec['hidden_cases'], JSON_UNESCAPED_UNICODE)
                : null;

            if (isset($existingCodes[$code])) {
                $toUpdate[] = [
                    'scheduled_date' => $scheduled,
                    'course_item_id' => (int) $ci['id'],
                    'course_day_number' => $dayNum,
                    'course_week_number' => (int) $ci['week_number'],
                    'user_id' => $userId,
                    'question_code' => $code,
                ];
                continue;
            }

            $toInsert[] = [
                'user_id' => $userId,
                'question_code' => $code,
                'title' => (string) $ci['title'],
                'problem_statement' => $statement,
                'input_format' => $inputFmt !== '' ? $inputFmt : null,
                'output_format' => $outputFmt !== '' ? $outputFmt : null,
                'constraints_text' => $constraints !== '' ? $constraints : null,
                'sample_cases' => $sampleCasesJson,
                'hidden_cases' => $hiddenCasesJson,
                'difficulty' => (string) $ci['normalized_difficulty'],
                'topic_id' => $topicId,
                'course_item_id' => (int) $ci['id'],
                'subtopic' => $topicName,
                'importance' => (int) $ci['importance'],
                'source_platform' => (string) $ci['source_platform'],
                'external_url' => (string) $ci['external_url'],
                'scheduled_date' => $scheduled,
                'course_day_number' => $dayNum,
                'course_week_number' => (int) $ci['week_number'],
            ];
        }

        if ($toInsert !== []) {
            foreach (array_chunk($toInsert, 50) as $chunk) {
                $placeholders = [];
                $params = [];
                foreach ($chunk as $idx => $row) {
                    $placeholders[] = "(:u{$idx}, :c{$idx}, :t{$idx}, :p{$idx}, :if{$idx}, :of{$idx}, :ct{$idx}, :sc{$idx}, :hc{$idx}, :d{$idx}, :tp{$idx}, :ci{$idx}, :st{$idx}, :im{$idx}, :sp{$idx}, :eu{$idx}, :sd{$idx}, :cd{$idx}, :cw{$idx}, 'not_started', 1)";
                    $params["u{$idx}"] = $row['user_id'];
                    $params["c{$idx}"] = $row['question_code'];
                    $params["t{$idx}"] = $row['title'];
                    $params["p{$idx}"] = $row['problem_statement'];
                    $params["if{$idx}"] = $row['input_format'];
                    $params["of{$idx}"] = $row['output_format'];
                    $params["ct{$idx}"] = $row['constraints_text'];
                    $params["sc{$idx}"] = $row['sample_cases'];
                    $params["hc{$idx}"] = $row['hidden_cases'];
                    $params["d{$idx}"] = $row['difficulty'];
                    $params["tp{$idx}"] = $row['topic_id'];
                    $params["ci{$idx}"] = $row['course_item_id'];
                    $params["st{$idx}"] = $row['subtopic'];
                    $params["im{$idx}"] = $row['importance'];
                    $params["sp{$idx}"] = $row['source_platform'];
                    $params["eu{$idx}"] = $row['external_url'];
                    $params["sd{$idx}"] = $row['scheduled_date'];
                    $params["cd{$idx}"] = $row['course_day_number'];
                    $params["cw{$idx}"] = $row['course_week_number'];
                }

                $sql = 'INSERT IGNORE INTO questions
                        (user_id, question_code, title, problem_statement, input_format, output_format, constraints_text, sample_cases, hidden_cases, difficulty, topic_id, course_item_id, subtopic, importance, source_platform, external_url, scheduled_date, course_day_number, course_week_number, status, exam_eligible)
                        VALUES ' . implode(', ', $placeholders);
                $stmt = $this->db->prepare($sql);
                $stmt->execute($params);
            }
        }

        if ($toUpdate !== []) {
            $upd = $this->db->prepare(
                'UPDATE questions
                 SET scheduled_date = :sd, course_item_id = :ci, course_day_number = :cd, course_week_number = :cw
                 WHERE user_id = :uid AND question_code = :code'
            );
            foreach ($toUpdate as $u) {
                $upd->execute([
                    'sd' => $u['scheduled_date'],
                    'ci' => $u['course_item_id'],
                    'cd' => $u['course_day_number'],
                    'cw' => $u['course_week_number'],
                    'uid' => $u['user_id'],
                    'code' => $u['question_code'],
                ]);
            }
        }
    }

    public function syncDailySetForDate(int $userId, int $trackId, int $dayNumber, string $date): void
    {
        $itemsStmt = $this->db->prepare(
            'SELECT ci.slot_order, ci.normalized_difficulty, q.id AS question_id, q.status
             FROM course_day_items ci
             INNER JOIN questions q ON q.user_id = :uid AND q.question_code = ci.question_code
             WHERE ci.track_id = :tid AND ci.day_number = :dnum
             ORDER BY ci.slot_order ASC
             LIMIT 3'
        );
        $itemsStmt->execute(['uid' => $userId, 'tid' => $trackId, 'dnum' => $dayNumber]);
        $items = $itemsStmt->fetchAll();
        if ($items === []) {
            return;
        }

        $setStmt = $this->db->prepare(
            'SELECT id FROM daily_question_sets WHERE user_id = :uid AND delivery_date = :dt LIMIT 1'
        );
        $setStmt->execute(['uid' => $userId, 'dt' => $date]);
        $setId = $setStmt->fetchColumn();

        if ($setId === false) {
            $insSet = $this->db->prepare(
                'INSERT INTO daily_question_sets (user_id, delivery_date, delivery_status) VALUES (:uid, :dt, "generated")'
            );
            $insSet->execute(['uid' => $userId, 'dt' => $date]);
            $setId = (int) $this->db->lastInsertId();
        } else {
            $setId = (int) $setId;
            $delItems = $this->db->prepare('DELETE FROM daily_question_items WHERE daily_set_id = :sid');
            $delItems->execute(['sid' => $setId]);
        }

        $insItem = $this->db->prepare(
            'INSERT INTO daily_question_items (daily_set_id, question_id, slot_order, difficulty, is_completed, completed_at)
             VALUES (:sid, :qid, :slot, :diff, :done, :cat)'
        );
        foreach ($items as $item) {
            $done = ($item['status'] ?? '') === 'solved' ? 1 : 0;
            $insItem->execute([
                'sid' => $setId,
                'qid' => (int) $item['question_id'],
                'slot' => (int) $item['slot_order'],
                'diff' => (string) $item['normalized_difficulty'],
                'done' => $done,
                'cat' => $done ? date('Y-m-d H:i:s') : null,
            ]);
        }
    }

    public function getPaginatedQuestions(int $userId, array $filters, int $page, int $limit): array
    {
        $where = ['q.user_id = :uid'];
        $params = ['uid' => $userId];

        if (!empty($filters['difficulty']) && in_array($filters['difficulty'], ['easy', 'moderate', 'hard'], true)) {
            $where[] = 'q.difficulty = :difficulty';
            $params['difficulty'] = $filters['difficulty'];
        }

        if (!empty($filters['status']) && in_array($filters['status'], ['not_started', 'attempted', 'solved', 'needs_revision', 'failed', 'skipped'], true)) {
            $where[] = 'q.status = :status';
            $params['status'] = $filters['status'];
        }

        if (!empty($filters['platform'])) {
            $where[] = 'q.source_platform = :platform';
            $params['platform'] = $filters['platform'];
        }

        if (!empty($filters['week']) && is_numeric($filters['week'])) {
            $where[] = 'q.course_week_number = :week_num';
            $params['week_num'] = (int) $filters['week'];
        }

        if (!empty($filters['topic'])) {
            $where[] = '(q.subtopic = :topic_sub OR qt.name = :topic_name)';
            $params['topic_sub'] = $filters['topic'];
            $params['topic_name'] = $filters['topic'];
        }

        $rankExpr = '0';
        $rankParams = [];
        if (!empty($filters['search'])) {
            $searchPlan = self::buildRobustSearch((string) $filters['search']);
            if ($searchPlan['where_sql'] !== '') {
                $where[] = $searchPlan['where_sql'];
                $params = array_merge($params, $searchPlan['where_params']);
                $rankExpr = $searchPlan['rank_sql'];
                $rankParams = $searchPlan['rank_params'];
            }
        }

        $whereSql = implode(' AND ', $where);

        $countStmt = $this->db->prepare(
            "SELECT COUNT(*) FROM questions q LEFT JOIN question_topics qt ON qt.id = q.topic_id WHERE {$whereSql}"
        );
        $countStmt->execute($params);
        $total = (int) $countStmt->fetchColumn();

        $sort = (string) ($filters['sort'] ?? 'day_asc');
        $orderSql = match ($sort) {
            'name_asc' => 'q.title ASC, q.id ASC',
            'name_desc' => 'q.title DESC, q.id DESC',
            'difficulty_asc' => "FIELD(q.difficulty, 'easy', 'moderate', 'hard') ASC, COALESCE(q.course_day_number, 9999) ASC",
            default => $rankParams !== []
                ? "{$rankExpr} DESC, COALESCE(q.course_day_number, 9999) ASC, q.id ASC"
                : 'COALESCE(q.course_day_number, 9999) ASC, q.id ASC',
        };

        $offset = ($page - 1) * $limit;
        $listSql = "SELECT q.id, q.question_code, q.title, q.difficulty, q.subtopic AS topic_name,
                           q.importance, q.source_platform, q.external_url, q.status,
                           q.scheduled_date, q.course_day_number, q.course_week_number,
                           q.personal_notes, q.completed_at, qt.name AS category_name
                    FROM questions q
                    LEFT JOIN question_topics qt ON qt.id = q.topic_id
                    WHERE {$whereSql}
                    ORDER BY {$orderSql}
                    LIMIT {$limit} OFFSET {$offset}";

        $stmt = $this->db->prepare($listSql);
        $stmt->execute(array_merge($params, $rankParams));

        return [
            'items' => $stmt->fetchAll(),
            'total' => $total,
            'page' => $page,
            'limit' => $limit,
            'total_pages' => max(1, (int) ceil($total / $limit)),
        ];
    }

    /**
     * Builds a multi-word, case-insensitive, separator-tolerant SQL search filter and relevance ranker.
     * Any word matching in title, topic, platform, URL, code, or phase/day includes the question in results,
     * while multi-word & exact-title matches rank highest.
     *
     * @return array{
     *   where_sql: string,
     *   where_params: array<string, string>,
     *   rank_sql: string,
     *   rank_params: array<string, string>
     * }
     */
    public static function buildRobustSearch(string $rawSearch): array
    {
        $normalized = strtolower(trim(preg_replace('/\s+/', ' ', $rawSearch) ?: ''));
        if ($normalized === '') {
            return ['where_sql' => '', 'where_params' => [], 'rank_sql' => '0', 'rank_params' => []];
        }

        $realHaystack = "LOWER(CONCAT_WS(' ', "
            . "q.title, COALESCE(q.subtopic, ''), COALESCE(qt.name, ''), "
            . "COALESCE(q.source_platform, ''), q.question_code, COALESCE(q.external_url, '')"
            . '))';

        $phaseDayHaystack = "LOWER(CONCAT_WS(' ', "
            . $realHaystack . ', '
            . "CONCAT('phase-', COALESCE(q.course_week_number, 0)), "
            . "CONCAT('day-', COALESCE(q.course_day_number, 0))"
            . '))';

        $compactTitle = "REPLACE(REPLACE(REPLACE(LOWER(q.title), ' ', ''), '-', ''), '_', '')";
        $compactAll = "REPLACE(REPLACE(REPLACE({$phaseDayHaystack}, ' ', ''), '-', ''), '_', '')";

        $rawTokens = preg_split('/[\s,;|\/\\\\\-_]+/', $normalized) ?: [];
        $tokens = [];
        foreach ($rawTokens as $tok) {
            $tok = trim($tok);
            if ($tok === '') {
                continue;
            }
            if (!in_array($tok, $tokens, true)) {
                $tokens[] = $tok;
            }
        }
        $tokens = array_slice($tokens, 0, 8);

        $whereClauses = [];
        $whereParams = [];
        $rankTerms = [];
        $rankParams = [];

        $compactQuery = preg_replace('/[\s\-_]+/', '', $normalized) ?: '';
        if ($compactQuery !== '') {
            $escCompact = addcslashes($compactQuery, '%_\\');
            $whereClauses[] = "{$compactAll} LIKE :ws_compact";
            $whereParams['ws_compact'] = '%' . $escCompact . '%';

            $rankTerms[] = "(CASE WHEN {$compactTitle} LIKE :rs_compact THEN 120 ELSE 0 END)";
            $rankParams['rs_compact'] = '%' . $escCompact . '%';
        }

        $escPhrase = addcslashes($normalized, '%_\\');
        $whereClauses[] = "{$phaseDayHaystack} LIKE :ws_phrase";
        $whereParams['ws_phrase'] = '%' . $escPhrase . '%';

        $rankTerms[] = "(CASE WHEN LOWER(q.title) LIKE :rs_phrase THEN 100 ELSE 0 END)";
        $rankParams['rs_phrase'] = '%' . $escPhrase . '%';

        $isPhaseOrDayQuery = (bool) preg_match('/^(phase|day)[\s\-_]*\d+$/', $normalized);
        if (!$isPhaseOrDayQuery) {
            foreach ($tokens as $idx => $tok) {
                if (strlen($tok) === 1 && count($tokens) > 1 && !ctype_digit($tok)) {
                    continue;
                }
                $escTok = addcslashes($tok, '%_\\');
                $likeTok = '%' . $escTok . '%';

                $wKey = "ws_tok_{$idx}";
                $whereClauses[] = "{$realHaystack} LIKE :{$wKey}";
                $whereParams[$wKey] = $likeTok;

                $rtKey = "rs_title_{$idx}";
                $rhKey = "rs_hay_{$idx}";
                $rankTerms[] = "(CASE WHEN LOWER(q.title) LIKE :{$rtKey} THEN 25 ELSE 0 END)";
                $rankTerms[] = "(CASE WHEN {$realHaystack} LIKE :{$rhKey} THEN 6 ELSE 0 END)";
                $rankParams[$rtKey] = $likeTok;
                $rankParams[$rhKey] = $likeTok;
            }
        }

        return [
            'where_sql' => '(' . implode(' OR ', $whereClauses) . ')',
            'where_params' => $whereParams,
            'rank_sql' => '(' . implode(' + ', $rankTerms) . ')',
            'rank_params' => $rankParams,
        ];
    }

    public function getQuestionFilterMeta(int $userId): array
    {
        $topicsStmt = $this->db->prepare(
            'SELECT DISTINCT COALESCE(NULLIF(subtopic, ""), "General") AS name
             FROM questions WHERE user_id = :uid ORDER BY name ASC'
        );
        $topicsStmt->execute(['uid' => $userId]);

        $platformsStmt = $this->db->prepare(
            'SELECT DISTINCT COALESCE(NULLIF(source_platform, ""), "Practice") AS name
             FROM questions WHERE user_id = :uid ORDER BY name ASC'
        );
        $platformsStmt->execute(['uid' => $userId]);

        return [
            'topics' => $topicsStmt->fetchAll(PDO::FETCH_COLUMN),
            'platforms' => $platformsStmt->fetchAll(PDO::FETCH_COLUMN),
        ];
    }

    public function findUserQuestion(int $userId, int $questionId): ?array
    {
        $stmt = $this->db->prepare('SELECT * FROM questions WHERE id = :id AND user_id = :uid LIMIT 1');
        $stmt->execute(['id' => $questionId, 'uid' => $userId]);
        $row = $stmt->fetch();
        return is_array($row) ? $row : null;
    }

    public function getQuestionDetailWithCases(int $userId, int $questionId): ?array
    {
        $stmt = $this->db->prepare(
            'SELECT q.*, ci.mentor_notes, ci.original_difficulty, ci.slot_order, cw.title AS phase_title
             FROM questions q
             LEFT JOIN course_day_items ci ON ci.id = q.course_item_id
             LEFT JOIN course_weeks cw ON cw.track_id = ci.track_id AND cw.week_number = ci.week_number
             WHERE q.id = :id AND q.user_id = :uid
             LIMIT 1'
        );
        $stmt->execute(['id' => $questionId, 'uid' => $userId]);
        $row = $stmt->fetch();
        if (!is_array($row)) {
            return null;
        }

        // Hydrate sample & hidden cases + problem specs from catalog if empty on older materialized rows
        $cases = json_decode((string) ($row['sample_cases'] ?? ''), true);
        $hiddenCases = json_decode((string) ($row['hidden_cases'] ?? ''), true);
        $code = (string) ($row['question_code'] ?? '');
        $catalogCode = str_starts_with($code, 'W') ? ('P' . substr($code, 1)) : $code;
        if (!is_array($cases) || $cases === [] || !is_array($hiddenCases) || $hiddenCases === []) {
            $catalog = self::loadQuestionSpecsCatalog();
            $spec = $catalog[$catalogCode] ?? ($catalog[$code] ?? null);
            if (is_array($spec)) {
                $row['problem_statement'] = (string) ($spec['summary'] ?? $row['problem_statement']);
                $row['input_format'] = (string) ($spec['input_format'] ?? $row['input_format']);
                $row['output_format'] = (string) ($spec['output_format'] ?? $row['output_format']);
                $row['constraints_text'] = (string) ($spec['constraints'] ?? $row['constraints_text']);
                $cases = is_array($spec['cases'] ?? null) ? $spec['cases'] : ($cases ?: []);
                $hiddenCases = is_array($spec['hidden_cases'] ?? null) ? $spec['hidden_cases'] : ($hiddenCases ?: []);

                $upd = $this->db->prepare(
                    'UPDATE questions
                     SET problem_statement = :ps, input_format = :ifmt, output_format = :ofmt,
                         constraints_text = :ct, sample_cases = :sc, hidden_cases = :hc
                     WHERE id = :id AND user_id = :uid'
                );
                $upd->execute([
                    'ps' => $row['problem_statement'],
                    'ifmt' => $row['input_format'],
                    'ofmt' => $row['output_format'],
                    'ct' => $row['constraints_text'],
                    'sc' => json_encode($cases, JSON_UNESCAPED_UNICODE),
                    'hc' => $hiddenCases !== [] ? json_encode($hiddenCases, JSON_UNESCAPED_UNICODE) : null,
                    'id' => $questionId,
                    'uid' => $userId,
                ]);
            } elseif (!is_array($cases) || $cases === []) {
                $cases = [[
                    'label' => 'Case 1',
                    'input' => 'sample input',
                    'expected_output' => 'sample output',
                    'explanation' => 'Custom question: edit input and expected output as needed.',
                ]];
                $hiddenCases = [];
            }
        }

        $row['sample_cases'] = is_array($cases) ? $cases : [];
        $row['hidden_cases_count'] = is_array($hiddenCases) ? count($hiddenCases) : 0;
        unset($row['hidden_cases']); // Never expose hidden test inputs/outputs in GET responses

        $attStmt = $this->db->prepare(
            'SELECT id, language, verdict, passed_cases, total_cases, runtime_ms, duration_seconds, timer_used, attempted_at
             FROM question_attempts
             WHERE user_id = :uid AND question_id = :qid
             ORDER BY attempted_at DESC, id DESC
             LIMIT 25'
        );
        $attStmt->execute(['uid' => $userId, 'qid' => $questionId]);
        $row['recent_attempts'] = $attStmt->fetchAll();

        return $row;
    }

    /**
     * Loads both sample_cases and server-only hidden_cases for official submission grading.
     *
     * @return ?array{question: array<string, mixed>, sample_cases: array<int, array<string, mixed>>, hidden_cases: array<int, array<string, mixed>>}
     */
    public function getQuestionCasesForSubmission(int $userId, int $questionId): ?array
    {
        $row = $this->findUserQuestion($userId, $questionId);
        if ($row === null) {
            return null;
        }

        $sampleCases = json_decode((string) ($row['sample_cases'] ?? ''), true);
        $hiddenCases = json_decode((string) ($row['hidden_cases'] ?? ''), true);

        if (!is_array($sampleCases) || $sampleCases === [] || !is_array($hiddenCases) || $hiddenCases === []) {
            $catalog = self::loadQuestionSpecsCatalog();
            $code = (string) ($row['question_code'] ?? '');
            $catalogCode = str_starts_with($code, 'W') ? ('P' . substr($code, 1)) : $code;
            $spec = $catalog[$catalogCode] ?? ($catalog[$code] ?? null);
            if (is_array($spec)) {
                if (!is_array($sampleCases) || $sampleCases === []) {
                    $sampleCases = is_array($spec['cases'] ?? null) ? $spec['cases'] : [];
                }
                if (!is_array($hiddenCases) || $hiddenCases === []) {
                    $hiddenCases = is_array($spec['hidden_cases'] ?? null) ? $spec['hidden_cases'] : [];
                }
            }
        }

        return [
            'question' => $row,
            'sample_cases' => is_array($sampleCases) ? $sampleCases : [],
            'hidden_cases' => is_array($hiddenCases) ? $hiddenCases : [],
        ];
    }

    public function updateQuestionStatus(int $userId, int $questionId, string $status, ?string $notes = null, bool $logAttempt = true): ?array
    {
        $question = $this->findUserQuestion($userId, $questionId);
        if ($question === null) {
            return null;
        }

        $now = date('Y-m-d H:i:s');
        $completedAt = $status === 'solved' ? ($question['completed_at'] ?: $now) : null;
        $revisionRequired = $status === 'needs_revision' ? 1 : 0;

        $upd = $this->db->prepare(
            'UPDATE questions
             SET status = :status,
                 completed_at = :completed_at,
                 revision_required = :rev_req,
                 personal_notes = COALESCE(:notes, personal_notes)
             WHERE id = :id AND user_id = :uid'
        );
        $upd->execute([
            'status' => $status,
            'completed_at' => $completedAt,
            'rev_req' => $revisionRequired,
            'notes' => $notes,
            'id' => $questionId,
            'uid' => $userId,
        ]);

        if ($logAttempt && in_array($status, ['solved', 'attempted', 'failed'], true)) {
            $verdict = $status === 'solved' ? 'accepted' : ($status === 'failed' ? 'wrong_answer' : 'manual');
            $att = $this->db->prepare(
                'INSERT INTO question_attempts (user_id, question_id, verdict, notes, attempted_at)
                 VALUES (:uid, :qid, :verdict, :notes, :at)'
            );
            $att->execute([
                'uid' => $userId,
                'qid' => $questionId,
                'verdict' => $verdict,
                'notes' => $notes,
                'at' => $now,
            ]);
        }

        // Sync daily checklist item if present
        $dailyUpd = $this->db->prepare(
            'UPDATE daily_question_items
             SET is_completed = :done, completed_at = :cat
             WHERE question_id = :qid'
        );
        $dailyUpd->execute([
            'done' => $status === 'solved' ? 1 : 0,
            'cat' => $status === 'solved' ? $now : null,
            'qid' => $questionId,
        ]);

        return $this->findUserQuestion($userId, $questionId);
    }

    /**
     * @param array<int, array<string, mixed>> $items
     * @return array<int, array<string, mixed>>
     */
    public function createPersonalQuestions(int $userId, array $items): array
    {
        if ($items === []) {
            return [];
        }

        $topicNames = array_values(array_unique(array_map(
            static fn (array $it): string => (string) ($it['topic'] ?? 'Custom'),
            $items
        )));
        $topicMap = $this->ensureTopicsForUser($userId, $topicNames);

        $ins = $this->db->prepare(
            'INSERT INTO questions
             (user_id, question_code, title, problem_statement, difficulty, topic_id, subtopic, importance, source_platform, external_url, scheduled_date, status, exam_eligible)
             VALUES
             (:uid, :code, :title, :stmt, :diff, :tid, :sub, :imp, :plat, :url, :sdate, "not_started", 1)'
        );

        $created = [];
        foreach ($items as $item) {
            $topicName = trim((string) ($item['topic'] ?? 'Custom')) ?: 'Custom';
            $topicSlug = $this->slugify($topicName);
            $code = 'USR-' . strtoupper(substr(bin2hex(random_bytes(4)), 0, 8));
            $title = substr(trim((string) ($item['title'] ?? 'Custom DSA Problem')), 0, 200);
            $diff = in_array($item['difficulty'] ?? '', ['easy', 'moderate', 'hard'], true)
                ? (string) $item['difficulty']
                : 'moderate';
            $url = trim((string) ($item['external_url'] ?? ''));
            $platform = trim((string) ($item['source_platform'] ?? '')) ?: ($url !== '' ? 'External' : 'Personal');

            $ins->execute([
                'uid' => $userId,
                'code' => $code,
                'title' => $title,
                'stmt' => trim((string) ($item['problem_statement'] ?? '')) ?: "Personal practice problem: {$title}",
                'diff' => $diff,
                'tid' => $topicMap[$topicSlug] ?? null,
                'sub' => $topicName,
                'imp' => max(1, min(5, (int) ($item['importance'] ?? 3))),
                'plat' => $platform,
                'url' => $url !== '' ? $url : null,
                'sdate' => !empty($item['scheduled_date']) ? (string) $item['scheduled_date'] : null,
            ]);
            $id = (int) $this->db->lastInsertId();
            $row = $this->findUserQuestion($userId, $id);
            if ($row !== null) {
                $created[] = $row;
            }
        }

        return $created;
    }

    /**
     * @param array<int, string> $names
     * @return array<string, int>
     */
    private function ensureTopicsForUser(int $userId, array $names): array
    {
        $map = [];
        $sel = $this->db->prepare('SELECT id, slug FROM question_topics WHERE user_id = :uid OR user_id IS NULL');
        $sel->execute(['uid' => $userId]);
        foreach ($sel->fetchAll() as $row) {
            $map[(string) $row['slug']] = (int) $row['id'];
        }

        $ins = $this->db->prepare(
            'INSERT IGNORE INTO question_topics (user_id, name, slug, is_system) VALUES (:uid, :name, :slug, 0)'
        );
        foreach ($names as $name) {
            $clean = trim($name);
            if ($clean === '') {
                continue;
            }
            $slug = $this->slugify($clean);
            if (!isset($map[$slug])) {
                $ins->execute(['uid' => $userId, 'name' => substr($clean, 0, 100), 'slug' => $slug]);
                $id = (int) $this->db->lastInsertId();
                if ($id > 0) {
                    $map[$slug] = $id;
                }
            }
        }

        // Re-fetch in case INSERT IGNORE skipped due to race/existing row
        $sel->execute(['uid' => $userId]);
        foreach ($sel->fetchAll() as $row) {
            $map[(string) $row['slug']] = (int) $row['id'];
        }

        return $map;
    }

    private function slugify(string $text): string
    {
        $slug = strtolower(trim($text));
        $slug = preg_replace('/[^a-z0-9]+/', '-', $slug) ?: 'general';
        return trim($slug, '-') ?: 'general';
    }
}

