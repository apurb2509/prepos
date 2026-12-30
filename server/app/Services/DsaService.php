<?php

declare(strict_types=1);

namespace PrepOS\Services;

use PrepOS\Helpers\Mailer;
use PrepOS\Repositories\DsaRepository;
use PrepOS\Repositories\NotificationRepository;
use PrepOS\Repositories\SettingsRepository;
use PrepOS\Repositories\UserRepository;

final class DsaService
{
    public function __construct(
        private readonly DsaRepository $repo = new DsaRepository(),
        private readonly SettingsRepository $settings = new SettingsRepository(),
    ) {
    }

    public function getCourseOverview(int $userId, ?int $requestedWeek = null, ?int $requestedDay = null): array
    {
        $track = $this->ensureTrackExists($userId);
        $trackId = (int) $track['id'];

        if (!$this->repo->hasTrackQuestionsForUser($userId, $trackId)) {
            $this->repo->materializeTrackQuestionsForUser($userId, $trackId, null);
        }

        $prefs = $this->settings->getProfileAndSettings($userId);
        $timezone = (string) ($prefs['settings']['timezone'] ?? 'Asia/Kolkata');
        $today = (new \DateTimeImmutable('now', new \DateTimeZone($timezone)))->format('Y-m-d');

        $enrollment = $this->repo->getEnrollment($userId, $trackId);
        $currentDay = 1;
        $startedDate = null;

        if ($enrollment !== null) {
            $startedDate = (string) $enrollment['started_date'];
            $startDt = new \DateTimeImmutable($startedDate, new \DateTimeZone($timezone));
            $todayDt = new \DateTimeImmutable($today, new \DateTimeZone($timezone));
            $diffDays = (int) $startDt->diff($todayDt)->format('%r%a');
            $currentDay = max(1, min((int) $track['total_days'], $diffDays + 1));

            // Keep today's 3-question set synced for enrolled user
            $this->repo->syncDailySetForDate($userId, $trackId, $currentDay, $today);
        }

        $totalDays = (int) $track['total_days'];
        $maxUnlockedDay = min($totalDays, $currentDay + 3);

        $activeDayNum = $requestedDay !== null
            ? max(1, min($maxUnlockedDay, $requestedDay))
            : $currentDay;

        $activeDay = $this->repo->getDayWithItems($trackId, $activeDayNum, $userId);

        $weeks = $this->repo->getWeeks($trackId);
        $weekProgress = $this->repo->getWeekProgressMap($trackId, $userId);
        foreach ($weeks as &$w) {
            $wNum = (int) $w['week_number'];
            $w['study_resources'] = json_decode((string) ($w['study_resources_json'] ?? '[]'), true) ?: [];
            unset($w['study_resources_json']);
            $wp = $weekProgress[$wNum] ?? ['total' => (int) $w['question_count'], 'solved' => 0];
            $w['solved_count'] = $wp['solved'];
        }

        $activeWeekNum = $requestedWeek !== null
            ? $requestedWeek
            : (int) ($activeDay['week_number'] ?? 1);
        $weekDays = $this->repo->getWeekDaysWithItems($trackId, $activeWeekNum, $userId);
        foreach ($weekDays as &$day) {
            $dayNum = (int) ($day['day_number'] ?? 0);
            $isLocked = $dayNum > $maxUnlockedDay;
            $day['is_locked'] = $isLocked;
            if ($isLocked && isset($day['items']) && is_array($day['items'])) {
                $day['topic_focus'] = 'Locked Preview';
                foreach ($day['items'] as &$item) {
                    $item['title'] = 'Locked Problem';
                    $item['external_url'] = '';
                    $item['source_platform'] = 'Locked';
                    $item['personal_notes'] = null;
                }
                unset($item);
            }
        }
        unset($day);

        $overall = $this->repo->getTrackProgressCounts($trackId, $userId);
        $progressPct = $overall['total'] > 0
            ? (int) round(($overall['solved'] / $overall['total']) * 100)
            : 0;

        return [
            'track' => [
                'id' => $trackId,
                'slug' => $track['slug'],
                'title' => $track['title'],
                'description' => $track['description'],
                'source_filename' => $track['source_filename'],
                'total_weeks' => (int) $track['total_weeks'],
                'total_days' => $totalDays,
                'total_questions' => (int) $track['total_questions'],
                'prerequisites' => json_decode((string) ($track['prerequisites_json'] ?? '[]'), true) ?: [],
                'resources' => json_decode((string) ($track['resources_json'] ?? '[]'), true) ?: [],
            ],
            'journey' => [
                'started' => $enrollment !== null,
                'started_date' => $startedDate,
                'today_date' => $today,
                'current_day_number' => $currentDay,
                'max_unlocked_day' => $maxUnlockedDay,
                'active_day_number' => $activeDayNum,
                'active_week_number' => $activeWeekNum,
                'progress_pct' => $progressPct,
                'counts' => $overall,
            ],
            'active_day' => $activeDay,
            'weeks' => $weeks,
            'active_week_days' => $weekDays,
        ];
    }

    public function startJourney(int $userId): array
    {
        $track = $this->ensureTrackExists($userId);
        $trackId = (int) $track['id'];

        $prefs = $this->settings->getProfileAndSettings($userId);
        $timezone = (string) ($prefs['settings']['timezone'] ?? 'Asia/Kolkata');
        $today = (new \DateTimeImmutable('now', new \DateTimeZone($timezone)))->format('Y-m-d');

        $alreadyEnrolled = $this->repo->getEnrollment($userId, $trackId) !== null;

        $this->repo->upsertEnrollment($userId, $trackId, $today);
        $this->repo->materializeTrackQuestionsForUser($userId, $trackId, $today);
        $this->repo->syncDailySetForDate($userId, $trackId, 1, $today);

        $notifRepo = new NotificationRepository();
        $notifRepo->createUnique(
            $userId,
            $alreadyEnrolled ? 'DSA Bootcamp Course Restarted' : 'Registered for DSA Bootcamp Course',
            sprintf(
                'Day 1 starts today (%s)! Your %d-phase roadmap (%d days, %d problems) and Code in POS arena are unlocked. Keep your daily completion high to avoid minimal POS Coin skip penalties.',
                $today,
                (int) $track['total_weeks'],
                (int) $track['total_days'],
                (int) $track['total_questions']
            ),
            'dsa_registered',
            '/dsa',
            'dsa_reg_' . $userId . '_' . (int) (microtime(true) * 1000)
        );

        try {
            $user = (new UserRepository())->findById($userId);
            if ($user !== null && !empty($user['email'])) {
                $weeks = $this->repo->getWeeks($trackId);
                $topicLabels = array_map(
                    static fn (array $w): string => (string) ($w['topic_label'] ?? $w['title'] ?? 'Core DSA'),
                    $weeks
                );
                $firstName = trim((string) ($user['first_name'] ?? '')) ?: (string) ($user['full_name'] ?? 'Learner');
                Mailer::sendDsaBootcampRegistrationEmail(
                    (string) $user['email'],
                    $firstName,
                    (int) $track['total_weeks'],
                    (int) $track['total_days'],
                    (int) $track['total_questions'],
                    $topicLabels
                );
            }
        } catch (\Throwable) {
            // Best-effort mail dispatch so registration succeeds even if SMTP is disabled
        }

        $overview = $this->getCourseOverview($userId, 1, 1);
        $overview['unread_notifications'] = $notifRepo->unreadCount($userId);
        return $overview;
    }

    public function deregisterJourney(int $userId): array
    {
        $track = $this->ensureTrackExists($userId);
        $trackId = (int) $track['id'];

        $this->repo->resetCourseForUser($userId, $trackId);

        $notifRepo = new NotificationRepository();
        $notifRepo->createUnique(
            $userId,
            'Deregistered from DSA Bootcamp Course',
            'Your DSA Bootcamp Course enrollment and all solved/notes progress (251 problems) have been reset. Re-registering will start again from Day 1.',
            'dsa_deregistered',
            '/dsa',
            'dsa_dereg_' . $userId . '_' . (int) (microtime(true) * 1000)
        );

        try {
            $user = (new UserRepository())->findById($userId);
            if ($user !== null && !empty($user['email'])) {
                $firstName = trim((string) ($user['first_name'] ?? '')) ?: (string) ($user['full_name'] ?? 'Learner');
                Mailer::sendAccountNoticeEmail(
                    (string) $user['email'],
                    $firstName,
                    'PrepOS — Deregistered from DSA Bootcamp Course',
                    'DSA Bootcamp Course Progress Reset',
                    'You have deregistered from the PrepOS DSA Bootcamp Course. All previous course progress has been cleared so any future registration starts fresh from Day 1.'
                );
            }
        } catch (\Throwable) {
            // Non-fatal
        }

        $overview = $this->getCourseOverview($userId, 1, 1);
        $overview['unread_notifications'] = $notifRepo->unreadCount($userId);
        return $overview;
    }

    public function getDay(int $userId, int $dayNumber): array
    {
        $track = $this->ensureTrackExists($userId);
        $trackId = (int) $track['id'];
        $totalDays = (int) $track['total_days'];
        $enrollment = $this->repo->getEnrollment($userId, $trackId);
        $currentDay = 1;
        if ($enrollment !== null) {
            $timezone = (string) ($enrollment['timezone'] ?: Timezone::DEFAULT_TZ);
            $today = Timezone::todayIn($timezone);
            $diffDays = Timezone::diffDays($enrollment['started_date'], $today);
            $currentDay = max(1, min($totalDays, $diffDays + 1));
        }
        $maxUnlockedDay = min($totalDays, $currentDay + 3);
        $clamped = max(1, min($maxUnlockedDay, $dayNumber));
        $day = $this->repo->getDayWithItems($trackId, $clamped, $userId);
        return [
            'day' => $day,
            'total_days' => $totalDays,
            'max_unlocked_day' => $maxUnlockedDay,
        ];
    }

    public function importUploadedWorkbook(int $userId, string $tmpPath, string $originalName, ?string $customTitle = null): array
    {
        $uploadDir = dirname(__DIR__, 2) . '/storage/uploads/planners';
        if (!is_dir($uploadDir)) {
            mkdir($uploadDir, 0775, true);
        }

        $safeBase = preg_replace('/[^a-zA-Z0-9._-]/', '_', pathinfo($originalName, PATHINFO_FILENAME)) ?: 'dsa_planner';
        $destPath = $uploadDir . '/' . $safeBase . '_' . $userId . '_' . time() . '.xlsx';

        if (!move_uploaded_file($tmpPath, $destPath) && !copy($tmpPath, $destPath)) {
            throw new \RuntimeException('Failed to save uploaded Excel workbook.');
        }

        $slug = 'user-' . $userId . '-' . strtolower(substr(preg_replace('/[^a-z0-9]+/i', '-', $safeBase) ?: 'planner', 0, 40));
        $title = trim((string) $customTitle) !== '' ? trim((string) $customTitle) : 'Custom 12-Week DSA Planner (' . $safeBase . ')';

        $summary = DsaCourseImporter::importIntoDatabase(
            $destPath,
            $userId,
            $slug,
            $title,
            false
        );

        $prefs = $this->settings->getProfileAndSettings($userId);
        $timezone = (string) ($prefs['settings']['timezone'] ?? 'Asia/Kolkata');
        $today = (new \DateTimeImmutable('now', new \DateTimeZone($timezone)))->format('Y-m-d');

        $trackId = (int) $summary['track_id'];
        $this->repo->upsertEnrollment($userId, $trackId, $today);
        $this->repo->materializeTrackQuestionsForUser($userId, $trackId, $today);
        $this->repo->syncDailySetForDate($userId, $trackId, 1, $today);

        return $this->getCourseOverview($userId, 1, 1);
    }

    public function listLibraryQuestions(int $userId, array $query): array
    {
        $track = $this->ensureTrackExists($userId);
        $trackId = (int) $track['id'];
        if (!$this->repo->hasTrackQuestionsForUser($userId, $trackId)) {
            $this->repo->materializeTrackQuestionsForUser($userId, $trackId, null);
        }

        $page = max(1, (int) ($query['page'] ?? 1));
        $limit = max(5, min(100, (int) ($query['limit'] ?? 25)));
        $filters = [
            'difficulty' => trim((string) ($query['difficulty'] ?? '')),
            'status' => trim((string) ($query['status'] ?? '')),
            'topic' => trim((string) ($query['topic'] ?? '')),
            'platform' => trim((string) ($query['platform'] ?? '')),
            'week' => trim((string) ($query['week'] ?? $query['phase'] ?? '')),
            'search' => trim((string) ($query['search'] ?? '')),
            'sort' => trim((string) ($query['sort'] ?? 'day_asc')),
        ];

        $result = $this->repo->getPaginatedQuestions($userId, $filters, $page, $limit);
        $result['meta'] = $this->repo->getQuestionFilterMeta($userId);
        return $result;
    }

    public function getQuestionDetail(int $userId, int $questionId): array
    {
        $detail = $this->repo->getQuestionDetailWithCases($userId, $questionId);
        if ($detail === null) {
            throw new \RuntimeException('Question not found.', 404);
        }
        return $detail;
    }

    public function updateQuestionStatus(int $userId, int $questionId, string $status, ?string $notes = null): array
    {
        $updated = $this->repo->updateQuestionStatus($userId, $questionId, $status, $notes, true);
        if ($updated === null) {
            throw new \RuntimeException('Question not found.', 404);
        }
        return $updated;
    }

    public function submitQuestionSolution(int $userId, int $questionId, string $language, string $code, ?int $durationSeconds = null): array
    {
        $bundle = $this->repo->getQuestionCasesForSubmission($userId, $questionId);
        if ($bundle === null) {
            throw new \RuntimeException('Question not found.', 404);
        }

        $sampleCases = $bundle['sample_cases'];
        $hiddenCases = $bundle['hidden_cases'];
        $allCases = array_merge($sampleCases, $hiddenCases);

        if ($allCases === []) {
            throw new \InvalidArgumentException('No test cases are configured for this question.');
        }

        $compiler = new CompilerService();
        $eval = $compiler->evaluateTestCases($userId, $language, $code, $allCases, $questionId, $durationSeconds);

        $allPassed = !empty($eval['all_passed']);
        $updatedQuestion = $bundle['question'];
        if ($allPassed) {
            $updated = $this->repo->updateQuestionStatus($userId, $questionId, 'solved', null, false);
            if ($updated !== null) {
                $updatedQuestion = $updated;
            }
        }

        $allResults = is_array($eval['results'] ?? null) ? $eval['results'] : [];
        $sampleCount = count($sampleCases);
        $sampleResults = array_slice($allResults, 0, $sampleCount);
        $hiddenResults = array_slice($allResults, $sampleCount);

        $hiddenPassed = 0;
        $firstFailureLabel = null;
        $firstFailureVerdict = null;
        foreach ($allResults as $idx => $res) {
            $isHidden = $idx >= $sampleCount;
            if (!empty($res['passed'])) {
                if ($isHidden) {
                    $hiddenPassed++;
                }
            } elseif ($firstFailureLabel === null) {
                $firstFailureLabel = $isHidden
                    ? ('Hidden Case #' . ($idx - $sampleCount + 1))
                    : (string) ($res['label'] ?? ('Case ' . ($idx + 1)));
                $firstFailureVerdict = (string) ($res['verdict'] ?? 'wrong_answer');
            }
        }

        return [
            'verdict' => (string) ($eval['verdict'] ?? 'wrong_answer'),
            'compile_output' => (string) ($eval['compile_output'] ?? ''),
            'passed_count' => (int) ($eval['passed_count'] ?? 0),
            'total_count' => (int) ($eval['total_count'] ?? count($allCases)),
            'sample_total' => $sampleCount,
            'hidden_passed' => $hiddenPassed,
            'hidden_total' => count($hiddenCases),
            'all_passed' => $allPassed,
            'total_runtime_ms' => (int) ($eval['total_runtime_ms'] ?? 0),
            'sample_results' => $sampleResults,
            'first_failure_label' => $firstFailureLabel,
            'first_failure_verdict' => $firstFailureVerdict,
            'question_status' => (string) ($updatedQuestion['status'] ?? ($allPassed ? 'solved' : 'attempted')),
        ];
    }

    public function addQuestions(int $userId, array $payload): array
    {
        $items = [];
        if (isset($payload['items']) && is_array($payload['items'])) {
            $items = $payload['items'];
        } elseif (!empty($payload['bulk_text']) && is_string($payload['bulk_text'])) {
            $items = $this->parseBulkText((string) $payload['bulk_text']);
        } elseif (!empty($payload['title'])) {
            $items = [$payload];
        }

        if ($items === []) {
            throw new \InvalidArgumentException('Please provide at least one question title or valid bulk lines.');
        }

        $created = $this->repo->createPersonalQuestions($userId, $items);
        return [
            'created_count' => count($created),
            'items' => $created,
        ];
    }

    /**
     * Parses CSV/Markdown/plain-line batches:
     * e.g. "Two Sum | Easy | Arrays | https://leetcode.com/problems/two-sum/"
     * or CSV: "Title,Difficulty,Topic,URL"
     *
     * @return array<int, array<string, string>>
     */
    private function parseBulkText(string $raw): array
    {
        $lines = preg_split('/\r\n|\r|\n/', trim($raw)) ?: [];
        $parsed = [];

        foreach ($lines as $idx => $line) {
            $trimmed = trim($line);
            if ($trimmed === '' || str_starts_with($trimmed, '#')) {
                continue;
            }
            $trimmed = ltrim($trimmed, "-* \t");
            if ($idx === 0 && stripos($trimmed, 'title') !== false && (str_contains($trimmed, ',') || str_contains($trimmed, '|'))) {
                continue;
            }

            $parts = str_contains($trimmed, '|')
                ? array_map('trim', explode('|', $trimmed))
                : str_getcsv($trimmed);

            $title = trim((string) ($parts[0] ?? ''));
            if ($title === '') {
                continue;
            }

            $diffRaw = strtolower(trim((string) ($parts[1] ?? 'moderate')));
            $diff = str_contains($diffRaw, 'easy') || str_contains($diffRaw, 'basic')
                ? 'easy'
                : (str_contains($diffRaw, 'hard') ? 'hard' : 'moderate');

            $topic = trim((string) ($parts[2] ?? 'Custom')) ?: 'Custom';
            $url = trim((string) ($parts[3] ?? ''));

            $parsed[] = [
                'title' => $title,
                'difficulty' => $diff,
                'topic' => $topic,
                'external_url' => $url,
            ];
        }

        return $parsed;
    }

    private function ensureTrackExists(int $userId): array
    {
        $track = $this->repo->getPreferredTrack($userId);
        if ($track !== null) {
            return $track;
        }

        $defaultPath = DsaCourseImporter::defaultWorkbookPath();
        if (!is_file($defaultPath)) {
            throw new \RuntimeException('No DSA course track imported yet and default planner workbook is missing.');
        }

        DsaCourseImporter::importIntoDatabase($defaultPath);
        $track = $this->repo->getPreferredTrack($userId);
        if ($track === null) {
            throw new \RuntimeException('Failed to load imported DSA course track.');
        }

        return $track;
    }
}

