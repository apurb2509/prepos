<?php

declare(strict_types=1);

namespace PrepOS\Services;

use DateTimeImmutable;
use DateTimeZone;
use PDO;
use PrepOS\Helpers\Database;
use PrepOS\Repositories\NotificationRepository;

final class PosCoinService
{
    public const REWARD_DAILY_LOGIN = 10;
    public const REWARD_DSA_EASY = 15;
    public const REWARD_DSA_MODERATE = 30;
    public const REWARD_DSA_HARD = 60;
    public const REWARD_DAILY_TASK = 5;
    public const REWARD_ALL_TASKS_BONUS = 20;
    public const PENALTY_EXERCISE_SKIP = 2;
    public const PENALTY_MAX_DAILY_INCOMPLETE = 5;

    public function __construct(private ?PDO $db = null)
    {
        $this->db ??= Database::connection();
    }

    public function getBalance(int $userId): int
    {
        $stmt = $this->db->prepare('SELECT pos_coins FROM users WHERE id = :id LIMIT 1');
        $stmt->execute(['id' => $userId]);
        return (int) ($stmt->fetchColumn() ?: 0);
    }

    /**
     * Atomically awards POS Coins once per (user_id, dedupe_key).
     *
     * @return array{amount: int, category: string, reason: string, balance: int}|null
     */
    public function awardUnique(
        int $userId,
        int $amount,
        string $category,
        string $reason,
        string $dedupeKey
    ): ?array {
        if ($userId <= 0 || $amount <= 0) {
            return null;
        }

        $safeKey = substr($dedupeKey, 0, 175);
        $safeReason = substr($reason, 0, 250);
        $safeCategory = substr($category, 0, 45);

        $startedTx = !$this->db->inTransaction();
        if ($startedTx) {
            $this->db->beginTransaction();
        }

        try {
            $insert = $this->db->prepare(
                'INSERT IGNORE INTO pos_coin_transactions (user_id, amount, category, reason, dedupe_key)
                 VALUES (:user_id, :amount, :category, :reason, :dedupe_key)'
            );
            $insert->execute([
                'user_id' => $userId,
                'amount' => $amount,
                'category' => $safeCategory,
                'reason' => $safeReason,
                'dedupe_key' => $safeKey,
            ]);

            if ($insert->rowCount() === 0) {
                if ($startedTx) {
                    $this->db->commit();
                }
                return null;
            }

            $update = $this->db->prepare(
                'UPDATE users SET pos_coins = pos_coins + :amount WHERE id = :id'
            );
            $update->execute(['amount' => $amount, 'id' => $userId]);

            $balance = $this->getBalance($userId);
            if ($startedTx) {
                $this->db->commit();
            }

            return [
                'amount' => $amount,
                'category' => $safeCategory,
                'reason' => $safeReason,
                'balance' => $balance,
            ];
        } catch (\Throwable $e) {
            if ($startedTx && $this->db->inTransaction()) {
                $this->db->rollBack();
            }
            throw $e;
        }
    }

    /**
     * @return array{amount: int, category: string, reason: string, balance: int}|null
     */
    public function awardDailyLogin(int $userId, string $timezone = 'Asia/Kolkata'): ?array
    {
        $tz = $this->safeTimezone($timezone);
        $today = (new DateTimeImmutable('now', $tz))->format('Y-m-d');
        return $this->awardUnique(
            $userId,
            self::REWARD_DAILY_LOGIN,
            'daily_login',
            'Daily login bonus (' . $today . ')',
            'daily_login:' . $today
        );
    }

    /**
     * @return array{amount: int, category: string, reason: string, balance: int}|null
     */
    public function awardQuestionSolved(int $userId, int $questionId): ?array
    {
        $stmt = $this->db->prepare(
            'SELECT title, difficulty FROM questions WHERE id = :id LIMIT 1'
        );
        $stmt->execute(['id' => $questionId]);
        $q = $stmt->fetch();
        if (!$q) {
            return null;
        }

        $diff = strtolower(trim((string) ($q['difficulty'] ?? 'easy')));
        $reward = match ($diff) {
            'hard' => self::REWARD_DSA_HARD,
            'moderate', 'medium' => self::REWARD_DSA_MODERATE,
            default => self::REWARD_DSA_EASY,
        };
        $diffLabel = match ($diff) {
            'hard' => 'Hard',
            'moderate', 'medium' => 'Medium',
            default => 'Easy',
        };
        $title = (string) ($q['title'] ?? ('Question #' . $questionId));

        return $this->awardUnique(
            $userId,
            $reward,
            'dsa_' . ($diff === 'moderate' ? 'medium' : $diff),
            sprintf('Solved %s DSA: %s', $diffLabel, $title),
            'dsa_solved:' . $questionId
        );
    }

    /**
     * Deducts a minimal POS Coin penalty when a user marks an exercise as skipped,
     * and emits a matching in-app notification row.
     *
     * @return array{amount: int, category: string, reason: string, balance: int}|null
     */
    public function penalizeExerciseSkipped(
        int $userId,
        int $questionId,
        string $timezone = 'Asia/Kolkata'
    ): ?array {
        if ($userId <= 0 || $questionId <= 0) {
            return null;
        }

        $balance = $this->getBalance($userId);
        $deduct = min($balance, self::PENALTY_EXERCISE_SKIP);
        if ($deduct <= 0) {
            return null;
        }

        $stmt = $this->db->prepare('SELECT title FROM questions WHERE id = :id AND user_id = :uid LIMIT 1');
        $stmt->execute(['id' => $questionId, 'uid' => $userId]);
        $title = (string) ($stmt->fetchColumn() ?: ('Exercise #' . $questionId));

        $tz = $this->safeTimezone($timezone);
        $today = (new DateTimeImmutable('now', $tz))->format('Y-m-d');
        $dedupeKey = sprintf('dsa_skip:%d:%s', $questionId, $today);
        $reason = sprintf('Skipped DSA exercise: %s (-%d POS Coins)', $title, $deduct);

        $res = $this->recordAdjustment($userId, -$deduct, 'exercise_skip_penalty', $reason, $dedupeKey);
        if ($res !== null) {
            (new NotificationRepository($this->db))->createUnique(
                $userId,
                sprintf('-%d POS Coins · Exercise Skipped', $deduct),
                sprintf('You marked "%s" as Skipped on %s, deducting %d POS Coins.', $title, $today, $deduct),
                'coin_penalty',
                '/coins',
                'notif_skip_' . $questionId . '_' . $today
            );
        }

        return $res;
    }

    /**
     * Checks up to the past 7 closed days for incomplete daily tasks / DSA exercises,
     * deducting a proportional minimal penalty (1-5 coins based on missed completion %)
     * and emitting one idempotent in-app notification per date.
     *
     * @return array<int, array{amount: int, category: string, reason: string, balance: int}>
     */
    public function reconcileDailyExercisePenalties(int $userId, string $timezone = 'Asia/Kolkata'): array
    {
        if ($userId <= 0) {
            return [];
        }

        $tz = $this->safeTimezone($timezone);
        $todayDt = new DateTimeImmutable('today', $tz);
        $today = $todayDt->format('Y-m-d');

        $uStmt = $this->db->prepare('SELECT DATE(created_at) FROM users WHERE id = :id LIMIT 1');
        $uStmt->execute(['id' => $userId]);
        $createdDate = (string) ($uStmt->fetchColumn() ?: $today);

        $awarded = [];
        $notifRepo = new NotificationRepository($this->db);

        for ($offset = 1; $offset <= 7; $offset++) {
            $targetDate = $todayDt->modify("-{$offset} days")->format('Y-m-d');
            if ($targetDate < $createdDate) {
                break;
            }

            $dedupeKey = 'daily_skip_penalty:' . $targetDate;
            $existsStmt = $this->db->prepare(
                'SELECT 1 FROM pos_coin_transactions WHERE user_id = :uid AND dedupe_key = :dk LIMIT 1'
            );
            $existsStmt->execute(['uid' => $userId, 'dk' => $dedupeKey]);
            if ($existsStmt->fetchColumn() !== false) {
                continue;
            }

            $taskStmt = $this->db->prepare(
                'SELECT COUNT(*) AS total, SUM(CASE WHEN is_completed = 1 THEN 1 ELSE 0 END) AS done
                 FROM tasks
                 WHERE user_id = :uid AND due_date = :dt'
            );
            $taskStmt->execute(['uid' => $userId, 'dt' => $targetDate]);
            $tRow = $taskStmt->fetch() ?: [];

            $dsaStmt = $this->db->prepare(
                'SELECT COUNT(dqi.id) AS total, SUM(CASE WHEN dqi.is_completed = 1 THEN 1 ELSE 0 END) AS done
                 FROM daily_question_sets dqs
                 INNER JOIN daily_question_items dqi ON dqi.daily_set_id = dqs.id
                 WHERE dqs.user_id = :uid AND dqs.delivery_date = :dt'
            );
            $dsaStmt->execute(['uid' => $userId, 'dt' => $targetDate]);
            $dRow = $dsaStmt->fetch() ?: [];

            $total = (int) ($tRow['total'] ?? 0) + (int) ($dRow['total'] ?? 0);
            $done = (int) ($tRow['done'] ?? 0) + (int) ($dRow['done'] ?? 0);

            if ($total <= 0) {
                continue;
            }

            $pct = (int) round(($done / $total) * 100);
            if ($pct >= 100) {
                continue;
            }

            $rawPenalty = max(1, min(self::PENALTY_MAX_DAILY_INCOMPLETE, (int) round((100 - $pct) / 20)));
            $balance = $this->getBalance($userId);
            $deduct = min($balance, $rawPenalty);
            if ($deduct <= 0) {
                continue;
            }

            $reason = sprintf(
                'Completed %d%% (%d/%d exercises on %s) — minimal skip penalty',
                $pct,
                $done,
                $total,
                $targetDate
            );

            $res = $this->recordAdjustment($userId, -$deduct, 'daily_skip_penalty', $reason, $dedupeKey);
            if ($res !== null) {
                $awarded[] = $res;
                $notifRepo->createUnique(
                    $userId,
                    sprintf('-%d POS Coin(s) · Daily Skip Penalty (%s)', $deduct, $targetDate),
                    sprintf(
                        'You completed %d%% (%d/%d) of daily tasks/exercises on %s. %d POS Coin(s) were deducted.',
                        $pct,
                        $done,
                        $total,
                        $targetDate,
                        $deduct
                    ),
                    'coin_penalty',
                    '/coins',
                    'notif_daily_penalty_' . $targetDate
                );
            }
        }

        return $awarded;
    }

    /**
     * Strictly reconciles POS Coins for a daily task toggle ONLY on the current IST day (cutoff 23:59:59 IST).
     * Previous or future days can never add or deduct coins.
     *
     * @return array<int, array{amount: int, category: string, reason: string, balance: int}>
     */
    public function syncDailyTaskToggle(
        int $userId,
        int $taskId,
        string $taskTitle,
        string $dueDate,
        bool $isCompleted
    ): array {
        $todayIst = (new DateTimeImmutable('now', new DateTimeZone('Asia/Kolkata')))->format('Y-m-d');
        if ($dueDate !== $todayIst) {
            return [];
        }

        $awarded = [];
        $taskPrefix = sprintf('daily_task:%d:%s', $taskId, $dueDate);
        $bonusPrefix = 'daily_all_tasks:' . $dueDate;

        $currentTaskNet = $this->getNetForPrefix($userId, $taskPrefix);
        if ($isCompleted && $currentTaskNet < self::REWARD_DAILY_TASK) {
            $delta = self::REWARD_DAILY_TASK - $currentTaskNet;
            $res = $this->recordAdjustment(
                $userId,
                $delta,
                'daily_task',
                'Completed task: ' . $taskTitle,
                sprintf('%s:add:%d', $taskPrefix, (int) (microtime(true) * 1000))
            );
            if ($res !== null) {
                $awarded[] = $res;
            }
        } elseif (!$isCompleted && $currentTaskNet > 0) {
            $delta = -$currentTaskNet;
            $res = $this->recordAdjustment(
                $userId,
                $delta,
                'daily_task_revoke',
                'Unchecked task: ' . $taskTitle,
                sprintf('%s:rev:%d', $taskPrefix, (int) (microtime(true) * 1000))
            );
            if ($res !== null) {
                $awarded[] = $res;
            }
        }

        // Check all-tasks completion bonus net for today
        $stmt = $this->db->prepare(
            'SELECT COUNT(*) AS total, SUM(CASE WHEN is_completed = 1 THEN 1 ELSE 0 END) AS done
             FROM tasks
             WHERE user_id = :user_id AND due_date = :due_date'
        );
        $stmt->execute(['user_id' => $userId, 'due_date' => $dueDate]);
        $row = $stmt->fetch();
        $total = (int) ($row['total'] ?? 0);
        $done = (int) ($row['done'] ?? 0);
        $allDone = ($total > 0 && $done >= $total);

        $currentBonusNet = $this->getNetForPrefix($userId, $bonusPrefix);
        if ($allDone && $currentBonusNet < self::REWARD_ALL_TASKS_BONUS) {
            $delta = self::REWARD_ALL_TASKS_BONUS - $currentBonusNet;
            $bonus = $this->recordAdjustment(
                $userId,
                $delta,
                'daily_all_tasks',
                sprintf('All %d/%d daily tasks completed (%s)', $done, $total, $dueDate),
                sprintf('%s:add:%d', $bonusPrefix, (int) (microtime(true) * 1000))
            );
            if ($bonus !== null) {
                $awarded[] = $bonus;
            }
        } elseif (!$allDone && $currentBonusNet > 0) {
            $delta = -$currentBonusNet;
            $revoke = $this->recordAdjustment(
                $userId,
                $delta,
                'daily_all_tasks_revoke',
                sprintf('Daily completion bonus revoked (%d/%d left)', $done, $total),
                sprintf('%s:rev:%d', $bonusPrefix, (int) (microtime(true) * 1000))
            );
            if ($revoke !== null) {
                $awarded[] = $revoke;
            }
        }

        return $awarded;
    }

    /**
     * @return array<int, array{amount: int, category: string, reason: string, balance: int}>
     */
    public function awardDailyTaskCompleted(int $userId, int $taskId, string $taskTitle, string $dueDate): array
    {
        return $this->syncDailyTaskToggle($userId, $taskId, $taskTitle, $dueDate, true);
    }

    private function getNetForPrefix(int $userId, string $prefix): int
    {
        $stmt = $this->db->prepare(
            'SELECT COALESCE(SUM(amount), 0)
             FROM pos_coin_transactions
             WHERE user_id = :user_id AND (dedupe_key = :exact OR dedupe_key LIKE :like)'
        );
        $stmt->execute([
            'user_id' => $userId,
            'exact' => $prefix,
            'like' => $prefix . ':%',
        ]);
        return (int) ($stmt->fetchColumn() ?: 0);
    }

    /**
     * Atomically records a positive or negative coin adjustment clamped so balance >= 0.
     *
     * @return array{amount: int, category: string, reason: string, balance: int}|null
     */
    private function recordAdjustment(
        int $userId,
        int $delta,
        string $category,
        string $reason,
        string $dedupeKey
    ): ?array {
        if ($userId <= 0 || $delta === 0) {
            return null;
        }

        $safeKey = substr($dedupeKey, 0, 175);
        $safeReason = substr($reason, 0, 250);
        $safeCategory = substr($category, 0, 45);

        $startedTx = !$this->db->inTransaction();
        if ($startedTx) {
            $this->db->beginTransaction();
        }

        try {
            $insert = $this->db->prepare(
                'INSERT IGNORE INTO pos_coin_transactions (user_id, amount, category, reason, dedupe_key)
                 VALUES (:user_id, :amount, :category, :reason, :dedupe_key)'
            );
            $insert->execute([
                'user_id' => $userId,
                'amount' => $delta,
                'category' => $safeCategory,
                'reason' => $safeReason,
                'dedupe_key' => $safeKey,
            ]);

            if ($insert->rowCount() === 0) {
                if ($startedTx) {
                    $this->db->commit();
                }
                return null;
            }

            $update = $this->db->prepare(
                'UPDATE users SET pos_coins = GREATEST(0, CAST(pos_coins AS SIGNED) + :delta) WHERE id = :id'
            );
            $update->execute(['delta' => $delta, 'id' => $userId]);

            $balance = $this->getBalance($userId);
            if ($startedTx) {
                $this->db->commit();
            }

            return [
                'amount' => $delta,
                'category' => $safeCategory,
                'reason' => $safeReason,
                'balance' => $balance,
            ];
        } catch (\Throwable $e) {
            if ($startedTx && $this->db->inTransaction()) {
                $this->db->rollBack();
            }
            throw $e;
        }
    }

    /**
     * @return array<string, mixed>
     */
    public function getWalletSummary(
        int $userId,
        string $timezone = 'Asia/Kolkata',
        int $page = 1,
        int $limit = 10
    ): array {
        $daily = $this->awardDailyLogin($userId, $timezone);
        $penalties = $this->reconcileDailyExercisePenalties($userId, $timezone);
        $balance = $this->getBalance($userId);
        $newlyAwarded = [];
        if ($daily !== null) {
            $newlyAwarded[] = $daily;
        }
        foreach ($penalties as $pen) {
            $newlyAwarded[] = $pen;
        }

        $safeLimit = max(1, min(50, $limit));
        $countStmt = $this->db->prepare('SELECT COUNT(*) FROM pos_coin_transactions WHERE user_id = :user_id');
        $countStmt->execute(['user_id' => $userId]);
        $total = (int) ($countStmt->fetchColumn() ?: 0);
        $totalPages = max(1, (int) ceil($total / $safeLimit));
        $safePage = max(1, min($totalPages, $page));
        $offset = ($safePage - 1) * $safeLimit;

        $stmt = $this->db->prepare(
            'SELECT id, amount, category, reason, created_at
             FROM pos_coin_transactions
             WHERE user_id = :user_id
             ORDER BY created_at DESC, id DESC
             LIMIT :limit OFFSET :offset'
        );
        $stmt->bindValue(':user_id', $userId, PDO::PARAM_INT);
        $stmt->bindValue(':limit', $safeLimit, PDO::PARAM_INT);
        $stmt->bindValue(':offset', $offset, PDO::PARAM_INT);
        $stmt->execute();
        $transactions = $stmt->fetchAll() ?: [];

        return [
            'balance' => $balance,
            'newly_awarded' => $newlyAwarded,
            'pagination' => [
                'page' => $safePage,
                'limit' => $safeLimit,
                'total' => $total,
                'total_pages' => $totalPages,
            ],
            'rules' => [
                ['key' => 'daily_login', 'label' => 'Daily Login Bonus', 'amount' => self::REWARD_DAILY_LOGIN],
                ['key' => 'dsa_easy', 'label' => 'Solve 1 Easy DSA Question', 'amount' => self::REWARD_DSA_EASY],
                ['key' => 'dsa_medium', 'label' => 'Solve 1 Medium DSA Question', 'amount' => self::REWARD_DSA_MODERATE],
                ['key' => 'dsa_hard', 'label' => 'Solve 1 Hard DSA Question', 'amount' => self::REWARD_DSA_HARD],
                ['key' => 'daily_task', 'label' => 'Complete 1 Daily Task', 'amount' => self::REWARD_DAILY_TASK],
                ['key' => 'daily_all_tasks', 'label' => 'Complete All Daily Tasks (Bonus)', 'amount' => self::REWARD_ALL_TASKS_BONUS],
                ['key' => 'daily_skip_penalty', 'label' => 'Skipping / Incomplete Daily Exercises', 'amount' => -self::PENALTY_EXERCISE_SKIP],
            ],
            'transactions' => array_map(static fn (array $t): array => [
                'id' => (int) $t['id'],
                'amount' => (int) $t['amount'],
                'category' => (string) $t['category'],
                'reason' => (string) $t['reason'],
                'created_at' => (string) $t['created_at'],
            ], $transactions),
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

