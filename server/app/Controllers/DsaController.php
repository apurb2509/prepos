<?php

declare(strict_types=1);

namespace PrepOS\Controllers;

use PrepOS\Helpers\Request;
use PrepOS\Helpers\Response;
use PrepOS\Repositories\NotificationRepository;
use PrepOS\Repositories\SettingsRepository;
use PrepOS\Services\DsaService;
use PrepOS\Services\PosCoinService;

final class DsaController
{
    public function __construct(
        private readonly DsaService $service = new DsaService(),
    ) {
    }

    public function courseOverview(Request $request): void
    {
        $userId = (int) $request->authUser['id'];
        $query = $request->query();
        $week = isset($query['week']) && is_numeric($query['week']) ? (int) $query['week'] : null;
        $day = isset($query['day']) && is_numeric($query['day']) ? (int) $query['day'] : null;

        try {
            $data = $this->service->getCourseOverview($userId, $week, $day);
            Response::json(true, $data, '12-Phase DSA course loaded.');
        } catch (\Throwable $e) {
            Response::json(false, null, $e->getMessage(), 500);
        }
    }

    public function startCourse(Request $request): void
    {
        $userId = (int) $request->authUser['id'];
        try {
            $data = $this->service->startJourney($userId);
            Response::json(true, $data, 'Registered for DSA Bootcamp Course — Day 1 starts today!');
        } catch (\Throwable $e) {
            Response::json(false, null, $e->getMessage(), 500);
        }
    }

    public function deregisterCourse(Request $request): void
    {
        $userId = (int) $request->authUser['id'];
        try {
            $data = $this->service->deregisterJourney($userId);
            Response::json(true, $data, 'Deregistered from DSA Bootcamp Course. All progress has been reset.');
        } catch (\Throwable $e) {
            Response::json(false, null, $e->getMessage(), 500);
        }
    }

    public function courseDay(Request $request): void
    {
        $userId = (int) $request->authUser['id'];
        $dayNum = (int) ($request->query()['day'] ?? 1);

        try {
            $data = $this->service->getDay($userId, $dayNum);
            Response::json(true, $data, "Day {$dayNum} loaded.");
        } catch (\Throwable $e) {
            Response::json(false, null, $e->getMessage(), 500);
        }
    }

    public function importWorkbook(Request $request): void
    {
        $userId = (int) $request->authUser['id'];
        $file = $_FILES['file'] ?? null;

        if (!is_array($file) || ($file['error'] ?? UPLOAD_ERR_NO_FILE) !== UPLOAD_ERR_OK) {
            Response::json(false, null, 'Please select a valid .xlsx workbook file to upload.', 422);
            return;
        }

        $origName = (string) ($file['name'] ?? 'planner.xlsx');
        if (!str_ends_with(strtolower($origName), '.xlsx')) {
            Response::json(false, null, 'Only .xlsx Excel workbooks are supported.', 422);
            return;
        }

        if ((int) ($file['size'] ?? 0) > 10 * 1024 * 1024) {
            Response::json(false, null, 'Excel workbook must be smaller than 10 MB.', 422);
            return;
        }

        $title = isset($_POST['title']) ? trim((string) $_POST['title']) : null;

        try {
            $data = $this->service->importUploadedWorkbook($userId, (string) $file['tmp_name'], $origName, $title);
            Response::json(true, $data, 'Excel workbook parsed and scheduled phase-by-phase!', 201);
        } catch (\Throwable $e) {
            Response::json(false, null, 'Failed to parse workbook: ' . $e->getMessage(), 422);
        }
    }

    public function listQuestions(Request $request): void
    {
        $userId = (int) $request->authUser['id'];
        $data = $this->service->listLibraryQuestions($userId, $request->query());
        Response::json(true, $data, 'Questions fetched.');
    }

    public function showQuestion(Request $request, int $questionId): void
    {
        $userId = (int) $request->authUser['id'];
        try {
            $detail = $this->service->getQuestionDetail($userId, $questionId);
            Response::json(true, ['question' => $detail], 'Question loaded.');
        } catch (\RuntimeException $e) {
            $code = $e->getCode() === 404 ? 404 : 400;
            Response::json(false, null, $e->getMessage(), $code);
        }
    }

    public function addQuestions(Request $request): void
    {
        $userId = (int) $request->authUser['id'];
        try {
            $data = $this->service->addQuestions($userId, $request->json());
            Response::json(true, $data, 'Questions added to your planner.', 201);
        } catch (\InvalidArgumentException $e) {
            Response::json(false, null, $e->getMessage(), 422);
        } catch (\Throwable $e) {
            Response::json(false, null, $e->getMessage(), 500);
        }
    }

    public function updateQuestion(Request $request, int $questionId): void
    {
        $userId = (int) $request->authUser['id'];
        $body = $request->json();
        $status = trim((string) ($body['status'] ?? ''));

        if (!in_array($status, ['not_started', 'attempted', 'solved', 'needs_revision', 'failed', 'skipped'], true)) {
            Response::json(false, null, 'Invalid status value.', 422);
            return;
        }

        $notes = array_key_exists('personal_notes', $body) ? (string) $body['personal_notes'] : null;

        try {
            $updated = $this->service->updateQuestionStatus($userId, $questionId, $status, $notes);
            $coinSvc = new PosCoinService();
            $awarded = [];
            if ($status === 'solved') {
                $res = $coinSvc->awardQuestionSolved($userId, $questionId);
                if ($res !== null) {
                    $awarded[] = $res;
                }
            } elseif ($status === 'skipped') {
                $prefs = (new SettingsRepository())->getProfileAndSettings($userId);
                $tz = (string) ($prefs['settings']['timezone'] ?? 'Asia/Kolkata');
                $pen = $coinSvc->penalizeExerciseSkipped($userId, $questionId, $tz);
                if ($pen !== null) {
                    $awarded[] = $pen;
                }
            }
            $unreadCount = (new NotificationRepository())->unreadCount($userId);
            Response::json(true, [
                'question' => $updated,
                'unread_notifications' => $unreadCount,
                'pos_coins' => [
                    'balance' => $coinSvc->getBalance($userId),
                    'newly_awarded' => $awarded,
                ],
            ], 'Question progress updated.');
        } catch (\RuntimeException $e) {
            $code = $e->getCode() === 404 ? 404 : 400;
            Response::json(false, null, $e->getMessage(), $code);
        }
    }

    public function submitQuestion(Request $request, int $questionId): void
    {
        $userId = (int) $request->authUser['id'];
        $body = $request->json();
        $language = trim((string) ($body['language'] ?? ''));
        $code = (string) ($body['code'] ?? '');
        $durationSeconds = isset($body['duration_seconds']) && is_numeric($body['duration_seconds'])
            ? max(0, (int) $body['duration_seconds'])
            : null;

        try {
            $data = $this->service->submitQuestionSolution($userId, $questionId, $language, $code, $durationSeconds);
            $coinSvc = new PosCoinService();
            $awarded = [];
            if (!empty($data['all_passed'])) {
                $res = $coinSvc->awardQuestionSolved($userId, $questionId);
                if ($res !== null) {
                    $awarded[] = $res;
                }
            }
            $data['pos_coins'] = [
                'balance' => $coinSvc->getBalance($userId),
                'newly_awarded' => $awarded,
            ];
            $msg = !empty($data['all_passed'])
                ? 'All sample and hidden test cases passed! Marked as Solved.'
                : 'Submission evaluated.';
            Response::json(true, $data, $msg);
        } catch (\InvalidArgumentException $e) {
            Response::json(false, null, $e->getMessage(), 422);
        } catch (\RuntimeException $e) {
            $codeStatus = $e->getCode() === 404 ? 404 : 400;
            Response::json(false, null, $e->getMessage(), $codeStatus);
        } catch (\Throwable $e) {
            Response::json(false, null, $e->getMessage(), 500);
        }
    }
}

