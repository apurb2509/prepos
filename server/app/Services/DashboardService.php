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
        $studyHours = $this->repo->getTotalStudyHours($userId);
        $streak = $this->repo->getCurrentDsaStreak($userId);
        $upcomingExam = $this->repo->getUpcomingExam($userId);
        $weeklyRate = $this->repo->getWeeklyCompletionRate($userId);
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
                'total_study_hours' => $studyHours,
                'current_dsa_streak' => $streak,
                'upcoming_exam' => $upcomingExam,
                'weekly_completion_rate' => $weeklyRate,
                'placement_readiness_score' => $readinessScore,
                'readiness_breakdown' => $breakdown,
            ],
            'today_checklist' => $tasks,
            'charts' => [
                'weekly_activity' => $this->repo->getWeeklyActivitySeries($userId),
                'difficulty_distribution' => [
                    ['name' => 'Easy', 'solved' => $dsa['easy']],
                    ['name' => 'Moderate', 'solved' => $dsa['moderate']],
                    ['name' => 'Hard', 'solved' => $dsa['hard']],
                ],
                'topic_completion' => $this->repo->getTopicCompletion($userId),
            ],
        ];
    }
}

