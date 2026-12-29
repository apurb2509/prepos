<?php

declare(strict_types=1);

namespace PrepOS\Services;

use PrepOS\Repositories\DashboardRepository;
use PrepOS\Repositories\SettingsRepository;

final class DashboardService
{
    public function __construct(
        private readonly DashboardRepository $repo = new DashboardRepository(),
        private readonly SettingsRepository $settings = new SettingsRepository(),
    ) {
    }

    public function getOverview(int $userId, string $fullName): array
    {
        $prefs = $this->settings->getProfileAndSettings($userId);
        $timezone = (string) ($prefs['settings']['timezone'] ?? 'Asia/Kolkata');
        $today = (new \DateTimeImmutable('now', new \DateTimeZone($timezone)))->format('Y-m-d');

        $tasks = $this->repo->getTodayTasks($userId, $today);
        if ($tasks === []) {
            $this->repo->seedDefaultDailyChecklist($userId, $today);
            $tasks = $this->repo->getTodayTasks($userId, $today);
        }

        $completedTasks = 0;
        foreach ($tasks as $task) {
            if ((int) $task['is_completed'] === 1) {
                $completedTasks++;
            }
        }
        $todayCompletion = count($tasks) > 0 ? (int) round(($completedTasks / count($tasks)) * 100) : 0;

        $dsa = $this->repo->getSolvedDsaCounts($userId);
        $weeklyDsaDelta = $this->repo->getWeeklyDsaSolvedDelta($userId);
        $studyHours = $this->repo->getTotalStudyHours($userId);
        $studyBreakdown = $this->repo->getStudyHoursBreakdown($userId);
        $streak = $this->repo->getCurrentDsaStreak($userId);
        $longestStreak = $this->repo->getLongestDsaStreak($userId);
        $sevenDayDots = $this->repo->getSevenDayStreakDots($userId, $today);
        $upcomingExam = $this->repo->getUpcomingExam($userId);
        $weeklyTaskStats = $this->repo->getWeeklyTaskStats($userId, $today);
        $weeklyRate = $weeklyTaskStats['rate'];
        $breakdown = $this->repo->getReadinessBreakdown($userId);

        $weights = $prefs['settings']['readiness_weights'] ?? [
            'dsa' => 35,
            'cs_fundamentals' => 20,
            'projects' => 15,
            'mock_interviews' => 10,
            'habit_consistency' => 20,
        ];
        $readinessScore = (int) round(
            ($breakdown['dsa'] * (($weights['dsa'] ?? 35) / 100)) +
            ($breakdown['cs_fundamentals'] * (($weights['cs_fundamentals'] ?? 20) / 100)) +
            ($breakdown['projects'] * (($weights['projects'] ?? 15) / 100)) +
            ($breakdown['mock_interviews'] * (($weights['mock_interviews'] ?? 10) / 100)) +
            ($breakdown['habit_consistency'] * (($weights['habit_consistency'] ?? 20) / 100))
        );

        return [
            'welcome' => [
                'full_name' => $fullName,
                'date' => $today,
                'timezone' => $timezone,
                'streak' => $streak,
                'today_completion_pct' => $todayCompletion,
                'completed_tasks' => $completedTasks,
                'total_tasks' => count($tasks),
            ],
            'metrics' => [
                'total_dsa_solved' => $dsa['total_solved'],
                'total_dsa_questions' => $dsa['total_questions'],
                'total_dsa_attempting' => $dsa['attempting'],
                'weekly_dsa_delta' => $weeklyDsaDelta,
                'total_study_hours' => $studyHours,
                'total_study_minutes' => $studyBreakdown['total_minutes'],
                'weekly_study_delta_pct' => $studyBreakdown['weekly_delta_pct'],
                'current_dsa_streak' => $streak,
                'longest_dsa_streak' => max($streak, $longestStreak),
                'seven_day_streak_dots' => $sevenDayDots,
                'upcoming_exam' => $upcomingExam,
                'weekly_completion_rate' => $weeklyRate,
                'weekly_completed_tasks' => $weeklyTaskStats['completed'],
                'weekly_planned_tasks' => $weeklyTaskStats['planned'],
                'weekly_completion_delta_pct' => $weeklyTaskStats['delta_pct'],
                'placement_readiness_score' => $readinessScore,
                'readiness_breakdown' => $breakdown,
            ],
            'today_checklist' => $tasks,
            'charts' => [
                'weekly_activity' => $this->repo->getWeeklyActivitySeries($userId),
                'difficulty_distribution' => [
                    ['name' => 'Easy', 'solved' => $dsa['easy'], 'total' => $dsa['easy_total']],
                    ['name' => 'Moderate', 'solved' => $dsa['moderate'], 'total' => $dsa['moderate_total']],
                    ['name' => 'Hard', 'solved' => $dsa['hard'], 'total' => $dsa['hard_total']],
                ],
                'topic_completion' => $this->repo->getTopicCompletion($userId),
                'current_month_streak' => $this->buildMonthHeatmap(
                    $userId,
                    (int) substr($today, 0, 4),
                    (int) substr($today, 5, 2)
                ),
            ],
        ];
    }

    public function getYearlyStreakHeatmap(int $userId, int $year): array
    {
        $prefs = $this->settings->getProfileAndSettings($userId);
        $timezone = (string) ($prefs['settings']['timezone'] ?? 'Asia/Kolkata');
        $now = new \DateTimeImmutable('now', new \DateTimeZone($timezone));
        $currentYear = (int) $now->format('Y');
        $safeYear = ($year >= 2020 && $year <= $currentYear + 1) ? $year : $currentYear;

        $startDate = sprintf('%04d-01-01', $safeYear);
        $endDate = sprintf('%04d-12-31', $safeYear);
        $byDate = $this->repo->getTaskCompletionByDateRange($userId, $startDate, $endDate);

        $days = [];
        $activeDays = 0;
        $fullDays = 0;
        $pctSum = 0;
        $trackedDays = 0;

        $cursor = new \DateTimeImmutable($startDate);
        $limit = new \DateTimeImmutable($endDate);
        while ($cursor <= $limit) {
            $iso = $cursor->format('Y-m-d');
            $entry = $byDate[$iso] ?? ['date' => $iso, 'completed' => 0, 'total' => 0, 'pct' => 0];
            $days[] = $entry;
            if ($entry['total'] > 0) {
                $trackedDays++;
                $pctSum += $entry['pct'];
                if ($entry['completed'] > 0) {
                    $activeDays++;
                }
                if ($entry['pct'] >= 100) {
                    $fullDays++;
                }
            }
            $cursor = $cursor->modify('+1 day');
        }

        return [
            'year' => $safeYear,
            'today' => $now->format('Y-m-d'),
            'streak' => $this->repo->getCurrentDsaStreak($userId),
            'summary' => [
                'active_days' => $activeDays,
                'full_days' => $fullDays,
                'avg_completion_pct' => $trackedDays > 0 ? (int) round($pctSum / $trackedDays) : 0,
            ],
            'days' => $days,
        ];
    }

    private function buildMonthHeatmap(int $userId, int $year, int $month): array
    {
        $startDate = sprintf('%04d-%02d-01', $year, $month);
        $endDate = (new \DateTimeImmutable($startDate))->format('Y-m-t');
        $byDate = $this->repo->getTaskCompletionByDateRange($userId, $startDate, $endDate);

        $days = [];
        $cursor = new \DateTimeImmutable($startDate);
        $limit = new \DateTimeImmutable($endDate);
        while ($cursor <= $limit) {
            $iso = $cursor->format('Y-m-d');
            $days[] = $byDate[$iso] ?? ['date' => $iso, 'completed' => 0, 'total' => 0, 'pct' => 0];
            $cursor = $cursor->modify('+1 day');
        }

        return [
            'year' => $year,
            'month' => $month,
            'month_label' => (new \DateTimeImmutable($startDate))->format('M Y'),
            'days' => $days,
        ];
    }
}

