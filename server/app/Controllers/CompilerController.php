<?php

declare(strict_types=1);

namespace PrepOS\Controllers;

use PrepOS\Helpers\Request;
use PrepOS\Helpers\Response;
use PrepOS\Services\CompilerService;

final class CompilerController
{
    public function __construct(
        private readonly CompilerService $service = new CompilerService(),
    ) {
    }

    public function status(): void
    {
        Response::json(true, $this->service->getStatus(), 'Compiler status checked.');
    }

    public function run(Request $request): void
    {
        $userId = (int) $request->authUser['id'];
        $body = $request->json();
        $language = (string) ($body['language'] ?? 'cpp');
        $code = (string) ($body['code'] ?? '');
        $stdin = (string) ($body['stdin'] ?? '');
        $questionId = isset($body['question_id']) && is_numeric($body['question_id'])
            ? (int) $body['question_id']
            : null;
        $durationSeconds = isset($body['duration_seconds']) && is_numeric($body['duration_seconds'])
            ? max(0, (int) $body['duration_seconds'])
            : null;

        try {
            $result = $this->service->runCode($userId, $language, $code, $stdin, $questionId, $durationSeconds);
            Response::json(true, $result, 'Code execution finished.');
        } catch (\InvalidArgumentException $e) {
            Response::json(false, null, $e->getMessage(), 422);
        } catch (\RuntimeException $e) {
            $code = $e->getCode() === 503 ? 503 : 500;
            Response::json(false, null, $e->getMessage(), $code);
        }
    }

    public function evaluate(Request $request): void
    {
        $userId = (int) $request->authUser['id'];
        $body = $request->json();
        $language = (string) ($body['language'] ?? 'python');
        $code = (string) ($body['code'] ?? '');
        $testCases = is_array($body['test_cases'] ?? null) ? $body['test_cases'] : [];
        $questionId = isset($body['question_id']) && is_numeric($body['question_id'])
            ? (int) $body['question_id']
            : null;
        $durationSeconds = isset($body['duration_seconds']) && is_numeric($body['duration_seconds'])
            ? max(0, (int) $body['duration_seconds'])
            : null;

        try {
            $result = $this->service->evaluateTestCases($userId, $language, $code, $testCases, $questionId, $durationSeconds);
            Response::json(true, $result, 'Test case evaluation completed.');
        } catch (\InvalidArgumentException $e) {
            Response::json(false, null, $e->getMessage(), 422);
        } catch (\RuntimeException $e) {
            $code = $e->getCode() === 503 ? 503 : 500;
            Response::json(false, null, $e->getMessage(), $code);
        }
    }
}

