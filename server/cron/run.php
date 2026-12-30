<?php

declare(strict_types=1);

require_once __DIR__ . '/../app/bootstrap.php';

use PrepOS\Helpers\Database;
use PrepOS\Helpers\Logger;
use PrepOS\Repositories\NotificationRepository;
use PrepOS\Services\ContestFeedService;
use PrepOS\Services\PosCoinService;

/**
 * Idempotent Hourly/Daily Cron Runner.
 * Updates weekly CP contests (LeetCode, CodeChef, Codeforces, AtCoder) every hour,
 * reconciles daily incomplete-exercise POS Coin penalties, and emits notifications cleanly.
 */
$runKey = date('Y-m-d-H');
$jobName = 'cp_contests_and_heartbeat';

try {
    $db = Database::connection();
    $stmt = $db->prepare(
        'INSERT IGNORE INTO job_runs (job_name, run_key, status, started_at)
         VALUES (:job_name, :run_key, "running", NOW())'
    );
    $stmt->execute(['job_name' => $jobName, 'run_key' => $runKey]);

    if ($stmt->rowCount() > 0) {
        $feedService = new ContestFeedService();
        $syncResult = $feedService->syncAllPlatforms();
        $remindersCreated = $feedService->generateOneDayReminders();

        $coinService = new PosCoinService($db);
        $recipients = (new NotificationRepository($db))->listActiveReminderRecipients();
        $penaltiesIssued = 0;
        foreach ($recipients as $rec) {
            $penalties = $coinService->reconcileDailyExercisePenalties(
                (int) $rec['id'],
                (string) ($rec['timezone'] ?: 'Asia/Kolkata')
            );
            $penaltiesIssued += count($penalties);
        }

        $done = $db->prepare(
            'UPDATE job_runs SET status = "succeeded", finished_at = NOW(), details = :details
             WHERE job_name = :job_name AND run_key = :run_key'
        );
        $done->execute([
            'details' => json_encode([
                'saved_contests' => $syncResult['saved_count'] ?? 0,
                'platform_counts' => $syncResult['platform_counts'] ?? [],
                'reminders_created' => $remindersCreated,
                'penalties_issued' => $penaltiesIssued,
            ]),
            'job_name' => $jobName,
            'run_key' => $runKey,
        ]);
        Logger::info('Cron job executed', [
            'job' => $jobName,
            'run_key' => $runKey,
            'saved_contests' => $syncResult['saved_count'] ?? 0,
            'reminders_created' => $remindersCreated,
        ]);
    }
} catch (\Throwable $e) {
    Logger::error('Cron runner error', ['error' => $e->getMessage()]);
    exit(1);
}

