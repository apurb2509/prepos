<?php

declare(strict_types=1);

namespace PrepOS\Controllers;

use PrepOS\Helpers\Request;
use PrepOS\Helpers\Response;
use PrepOS\Helpers\Security;
use PrepOS\Repositories\DashboardRepository;
use PrepOS\Services\DashboardService;
use PrepOS\Services\PosCoinService;

final class DashboardController
{
    public function index(Request $request): void
    {
        $user = $request->authUser;
        $userId = (int) $user['id'];
        $service = new DashboardService();
        $overview = $service->getOverview($userId, (string) $user['full_name']);

        $coinSvc = new PosCoinService();
        $tz = (string) ($overview['welcome']['timezone'] ?? 'Asia/Kolkata');
        $dailyAward = $coinSvc->awardDailyLogin($userId, $tz);
        $penalties = $coinSvc->reconcileDailyExercisePenalties($userId, $tz);
        $newlyAwarded = [];
        if ($dailyAward !== null) {
            $newlyAwarded[] = $dailyAward;
        }
        foreach ($penalties as $pen) {
            $newlyAwarded[] = $pen;
        }
        $overview['pos_coins'] = [
            'balance' => $coinSvc->getBalance($userId),
            'newly_awarded' => $newlyAwarded,
        ];

        Response::json(true, $overview);
    }

    public function streakHeatmap(Request $request): void
    {
        $user = $request->authUser;
        $yearParam = $request->query()['year'] ?? date('Y');
        $year = is_numeric($yearParam) ? (int) $yearParam : (int) date('Y');

        $data = (new DashboardService())->getYearlyStreakHeatmap((int) $user['id'], $year);
        Response::json(true, $data);
    }

    public function addTask(Request $request): void
    {
        $input = $request->json();
        $title = Security::sanitizeText((string) ($input['title'] ?? ''), 200);
        if ($title === '') {
            Response::validationError(['title' => 'Task title is required.']);
            return;
        }

        $allowedCategories = ['dsa', 'cs', 'revision', 'placement', 'habit', 'custom'];
        $category = in_array($input['category'] ?? 'custom', $allowedCategories, true)
            ? (string) $input['category']
            : 'custom';

        $dueDate = (string) ($input['due_date'] ?? date('Y-m-d'));
        if (!preg_match('/^\d{4}-\d{2}-\d{2}$/', $dueDate)) {
            $dueDate = date('Y-m-d');
        }

        $task = (new DashboardRepository())->createTask((int) $request->authUser['id'], $title, $category, $dueDate);
        Response::json(true, ['task' => $task], 'Task added.', 201);
    }

    public function toggleTask(Request $request, int $taskId): void
    {
        $userId = (int) $request->authUser['id'];
        $task = (new DashboardRepository())->toggleTask($userId, $taskId);
        if ($task === null) {
            Response::json(false, null, 'Task not found.', 404);
            return;
        }

        $coinSvc = new PosCoinService();
        $awarded = $coinSvc->syncDailyTaskToggle(
            $userId,
            $taskId,
            (string) ($task['title'] ?? 'Task'),
            (string) ($task['due_date'] ?? date('Y-m-d')),
            (int) ($task['is_completed'] ?? 0) === 1
        );

        Response::json(true, [
            'task' => $task,
            'pos_coins' => [
                'balance' => $coinSvc->getBalance($userId),
                'newly_awarded' => $awarded,
            ],
        ], 'Task updated.');
    }
}

