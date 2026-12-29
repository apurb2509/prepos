<?php

declare(strict_types=1);

namespace PrepOS\Repositories;

use PDO;
use PrepOS\Helpers\Database;

final class DashboardRepository
{
    private PDO $db;

    public function __construct(?PDO $db = null)
    {
        $this->db = $db ?? Database::connection();
    }

    public function getSolvedDsaCounts(int $userId): array
    {
        $stmt = $this->db->prepare(
            'SELECT difficulty, COUNT(*) AS total,
                    SUM(CASE WHEN status = "solved" THEN 1 ELSE 0 END) AS solved
             FROM questions
             WHERE user_id = :uid
             GROUP BY difficulty'
        );
        $stmt->execute(['uid' => $userId]);
        $rows = $stmt->fetchAll();

        $summary = ['easy' => 0, 'moderate' => 0, 'hard' => 0, 'total_solved' => 0, 'total_questions' => 0];
        foreach ($rows as $row) {
            $diff = (string) $row['difficulty'];
            $solved = (int) $row['solved'];
            $total = (int) $row['total'];
            $summary[$diff] = $solved;
            $summary['total_solved'] += $solved;
            $summary['total_questions'] += $total;
        }
        return $summary;
    }

    public function getTotalStudyHours(int $userId): float
    {
        $stmt = $this->db->prepare('SELECT COALESCE(SUM(duration_minutes), 0) FROM study_sessions WHERE user_id = :uid');
        $stmt->execute(['uid' => $userId]);
        return round(((int) $stmt->fetchColumn()) / 60, 1);
    }

    public function getCurrentDsaStreak(int $userId): int
    {
        $stmt = $this->db->prepare(
            'SELECT DISTINCT DATE(attempted_at) AS active_date
             FROM question_attempts
             WHERE user_id = :uid AND verdict = "accepted"
             ORDER BY active_date DESC
             LIMIT 90'
        );
        $stmt->execute(['uid' => $userId]);
        $dates = array_column($stmt->fetchAll(), 'active_date');
        if ($dates === []) {
            return 0;
        }

        $streak = 0;
        $cursor = new \DateTimeImmutable('today');
        $dateSet = array_flip($dates);

        if (!isset($dateSet[$cursor->format('Y-m-d')])) {
            $cursor = $cursor->modify('-1 day');
        }

        while (isset($dateSet[$cursor->format('Y-m-d')])) {
            $streak++;
            $cursor = $cursor->modify('-1 day');
        }

        return $streak;
    }

    public function getUpcomingExam(int $userId): ?array
    {
        $stmt = $this->db->prepare(
            'SELECT id, exam_number, title, cycle_start_date, cycle_end_date, duration_minutes, status
             FROM exams
             WHERE user_id = :uid AND status IN ("scheduled", "in_progress")
             ORDER BY cycle_end_date ASC LIMIT 1'
        );
        $stmt->execute(['uid' => $userId]);
        $row = $stmt->fetch();
        return is_array($row) ? $row : null;
    }

    public function getTodayTasks(int $userId, string $today): array
    {
        $stmt = $this->db->prepare(
            'SELECT id, title, category, due_date, is_completed, completed_at, is_auto_generated, linked_question_id
             FROM tasks
             WHERE user_id = :uid AND due_date = :today
             ORDER BY is_auto_generated DESC, id ASC'
        );
        $stmt->execute(['uid' => $userId, 'today' => $today]);
        return $stmt->fetchAll();
    }

    public function seedDefaultDailyChecklist(int $userId, string $today): void
    {
        $defaults = [
            ['DSA Question 1 (Easy — Fundamentals)', 'dsa'],
            ['DSA Question 2 (Moderate — Problem Solving)', 'dsa'],
            ['DSA Question 3 (Hard — Advanced Thinking)', 'dsa'],
            ['CS Fundamentals Study Session', 'cs'],
            ['Spaced Repetition Revision Session', 'revision'],
            ['Placement Preparation Task', 'placement'],
        ];

        $stmt = $this->db->prepare(
            'INSERT INTO tasks (user_id, title, category, due_date, is_completed, is_auto_generated)
             VALUES (:uid, :title, :category, :due_date, 0, 1)'
        );
        foreach ($defaults as [$title, $cat]) {
            $stmt->execute([
                'uid' => $userId,
                'title' => $title,
                'category' => $cat,
                'due_date' => $today,
            ]);
        }
    }

    public function createTask(int $userId, string $title, string $category, string $dueDate): array
    {
        $stmt = $this->db->prepare(
            'INSERT INTO tasks (user_id, title, category, due_date, is_completed, is_auto_generated)
             VALUES (:uid, :title, :category, :due_date, 0, 0)'
        );
        $stmt->execute([
            'uid' => $userId,
            'title' => $title,
            'category' => $category,
            'due_date' => $dueDate,
        ]);
        $id = (int) $this->db->lastInsertId();

        $fetch = $this->db->prepare('SELECT * FROM tasks WHERE id = :id AND user_id = :uid LIMIT 1');
        $fetch->execute(['id' => $id, 'uid' => $userId]);
        return (array) $fetch->fetch();
    }

    public function toggleTask(int $userId, int $taskId): ?array
    {
        $stmt = $this->db->prepare('SELECT * FROM tasks WHERE id = :id AND user_id = :uid LIMIT 1');
        $stmt->execute(['id' => $taskId, 'uid' => $userId]);
        $task = $stmt->fetch();
        if (!is_array($task)) {
            return null;
        }

        $nextCompleted = ((int) $task['is_completed']) === 1 ? 0 : 1;
        $upd = $this->db->prepare(
            'UPDATE tasks SET is_completed = :done, completed_at = :completed_at WHERE id = :id AND user_id = :uid'
        );
        $upd->execute([
            'done' => $nextCompleted,
            'completed_at' => $nextCompleted === 1 ? date('Y-m-d H:i:s') : null,
            'id' => $taskId,
            'uid' => $userId,
        ]);

        $stmt->execute(['id' => $taskId, 'uid' => $userId]);
        $updated = $stmt->fetch();
        return is_array($updated) ? $updated : null;
    }

    public function getWeeklyCompletionRate(int $userId): int
    {
        $stmt = $this->db->prepare(
            'SELECT COUNT(*) AS total, SUM(CASE WHEN is_completed = 1 THEN 1 ELSE 0 END) AS done
             FROM tasks
             WHERE user_id = :uid AND due_date >= DATE_SUB(CURDATE(), INTERVAL 6 DAY)'
        );
        $stmt->execute(['uid' => $userId]);
        $row = $stmt->fetch();
        $total = (int) ($row['total'] ?? 0);
        if ($total === 0) {
            return 0;
        }
        return (int) round((((int) $row['done']) / $total) * 100);
    }

    public function getWeeklyActivitySeries(int $userId): array
    {
        $stmt = $this->db->prepare(
            'SELECT DATE(started_at) AS day, ROUND(SUM(duration_minutes) / 60, 2) AS hours
             FROM study_sessions
             WHERE user_id = :uid AND started_at >= DATE_SUB(CURDATE(), INTERVAL 6 DAY)
             GROUP BY DATE(started_at)'
        );
        $stmt->execute(['uid' => $userId]);
        $byDate = [];
        foreach ($stmt->fetchAll() as $row) {
            $byDate[(string) $row['day']] = (float) $row['hours'];
        }

        $qStmt = $this->db->prepare(
            'SELECT DATE(attempted_at) AS day, COUNT(DISTINCT question_id) AS solved
             FROM question_attempts
             WHERE user_id = :uid AND verdict = "accepted" AND attempted_at >= DATE_SUB(CURDATE(), INTERVAL 6 DAY)
             GROUP BY DATE(attempted_at)'
        );
        $qStmt->execute(['uid' => $userId]);
        $solvedByDate = [];
        foreach ($qStmt->fetchAll() as $row) {
            $solvedByDate[(string) $row['day']] = (int) $row['solved'];
        }

        $series = [];
        for ($i = 6; $i >= 0; $i--) {
            $date = (new \DateTimeImmutable("-{$i} days"))->format('Y-m-d');
            $label = (new \DateTimeImmutable("-{$i} days"))->format('D');
            $series[] = [
                'date' => $date,
                'label' => $label,
                'study_hours' => $byDate[$date] ?? 0.0,
                'problems_solved' => $solvedByDate[$date] ?? 0,
            ];
        }
        return $series;
    }

    public function getTopicCompletion(int $userId): array
    {
        $stmt = $this->db->prepare(
            'SELECT qt.name,
                    COUNT(q.id) AS total,
                    SUM(CASE WHEN q.status = "solved" THEN 1 ELSE 0 END) AS solved
             FROM question_topics qt
             LEFT JOIN questions q ON q.topic_id = qt.id AND q.user_id = :uid
             WHERE qt.is_system = 1 OR qt.user_id = :uid2
             GROUP BY qt.id, qt.name
             HAVING total > 0
             ORDER BY solved DESC, total DESC
             LIMIT 8'
        );
        $stmt->execute(['uid' => $userId, 'uid2' => $userId]);
        return $stmt->fetchAll();
    }

    public function getReadinessBreakdown(int $userId): array
    {
        $dsa = $this->getSolvedDsaCounts($userId);
        $dsaScore = $dsa['total_questions'] > 0
            ? min(100, (int) round(($dsa['total_solved'] / max(1, $dsa['total_questions'])) * 100))
            : 0;

        $csStmt = $this->db->prepare(
            'SELECT COUNT(*) AS total, SUM(CASE WHEN status = "completed" THEN 1 ELSE 0 END) AS done
             FROM subject_topics WHERE user_id = :uid'
        );
        $csStmt->execute(['uid' => $userId]);
        $csRow = $csStmt->fetch();
        $csScore = ((int) ($csRow['total'] ?? 0)) > 0
            ? (int) round((((int) $csRow['done']) / (int) $csRow['total']) * 100)
            : 0;

        $projStmt = $this->db->prepare('SELECT COALESCE(AVG(progress_percent), 0) FROM projects WHERE user_id = :uid');
        $projStmt->execute(['uid' => $userId]);
        $projectsScore = (int) round((float) $projStmt->fetchColumn());

        $mockStmt = $this->db->prepare('SELECT COALESCE(AVG(performance_score), 0) FROM mock_interviews WHERE user_id = :uid');
        $mockStmt->execute(['uid' => $userId]);
        $mockScore = (int) round((float) $mockStmt->fetchColumn());

        $habitStmt = $this->db->prepare(
            'SELECT COUNT(*) FROM habit_logs WHERE user_id = :uid AND completed = 1 AND log_date >= DATE_SUB(CURDATE(), INTERVAL 6 DAY)'
        );
        $habitStmt->execute(['uid' => $userId]);
        $habitConsistency = min(100, ((int) $habitStmt->fetchColumn()) * 14);

        return [
            'dsa' => $dsaScore,
            'cs_fundamentals' => $csScore,
            'projects' => $projectsScore,
            'mock_interviews' => $mockScore,
            'habit_consistency' => $habitConsistency,
        ];
    }

    /**
     * Computes per-day task completion percentage over a date range [startDate, endDate] inclusive.
     *
     * @return array<string, array{date: string, completed: int, total: int, pct: int}>
     */
    public function getTaskCompletionByDateRange(int $userId, string $startDate, string $endDate): array
    {
        $stmt = $this->db->prepare(
            'SELECT due_date AS day,
                    COUNT(*) AS total,
                    SUM(CASE WHEN is_completed = 1 THEN 1 ELSE 0 END) AS completed
             FROM tasks
             WHERE user_id = :uid AND due_date BETWEEN :start_dt AND :end_dt
             GROUP BY due_date
             ORDER BY due_date ASC'
        );
        $stmt->execute([
            'uid' => $userId,
            'start_dt' => $startDate,
            'end_dt' => $endDate,
        ]);

        $map = [];
        foreach ($stmt->fetchAll() as $row) {
            $date = (string) $row['day'];
            $total = (int) $row['total'];
            $completed = (int) $row['completed'];
            $pct = $total > 0 ? min(100, (int) round(($completed / $total) * 100)) : 0;
            $map[$date] = [
                'date' => $date,
                'completed' => $completed,
                'total' => $total,
                'pct' => $pct,
            ];
        }
        return $map;
    }
}

