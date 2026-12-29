<?php

declare(strict_types=1);

require_once __DIR__ . '/../app/bootstrap.php';

use PrepOS\Helpers\Database;
use PrepOS\Helpers\Logger;

/**
 * Idempotent Cron Job Runner.
 * Invoked every minute by system cron; records execution keys in `job_runs`
 * so duplicate daily or three-day jobs never execute twice.
 */
$runKey = date('Y-m-d');
$jobName = 'daily_heartbeat';

try {
    $db = Database::connection();
    $stmt = $db->prepare(
        'INSERT IGNORE INTO job_runs (job_name, run_key, status, started_at)
         VALUES (:job_name, :run_key, "running", NOW())'
    );
    $stmt->execute(['job_name' => $jobName, 'run_key' => $runKey]);

    if ($stmt->rowCount() > 0) {
        $done = $db->prepare(
            'UPDATE job_runs SET status = "succeeded", finished_at = NOW(), details = :details
             WHERE job_name = :job_name AND run_key = :run_key'
        );
        $done->execute([
            'details' => 'Cron heartbeat verified.',
            'job_name' => $jobName,
            'run_key' => $runKey,
        ]);
        Logger::info('Cron job executed', ['job' => $jobName, 'run_key' => $runKey]);
    }
} catch (\Throwable $e) {
    Logger::error('Cron runner error', ['error' => $e->getMessage()]);
    exit(1);
}

