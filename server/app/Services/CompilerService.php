<?php

declare(strict_types=1);

namespace PrepOS\Services;

use PrepOS\Helpers\Config;
use PrepOS\Helpers\Database;

final class CompilerService
{
    public function getStatus(): array
    {
        $sandboxUrl = (string) Config::get('app.sandbox_url', 'http://localhost:2000');
        $response = $this->requestSandbox('GET', $sandboxUrl . '/health', null, 3);

        if ($response === null) {
            return [
                'worker_online' => false,
                'sandbox_url' => $sandboxUrl,
                'runtimes' => [
                    'python' => ['available' => false, 'version' => null],
                    'cpp' => ['available' => false, 'version' => null],
                    'java' => ['available' => false, 'version' => null],
                ],
                'setup_hint' => 'Start the offline compiler worker from E:\\PrepOS: node compiler/server.mjs',
            ];
        }

        return [
            'worker_online' => true,
            'sandbox_url' => $sandboxUrl,
            'runtimes' => $response['runtimes'] ?? [],
            'setup_hint' => null,
        ];
    }

    public function runCode(int $userId, string $language, string $code, string $stdin = '', ?int $questionId = null): array
    {
        $normalizedLang = strtolower(trim($language));
        if (!in_array($normalizedLang, ['python', 'cpp', 'java'], true)) {
            throw new \InvalidArgumentException('Supported languages are python, cpp, and java.');
        }

        if (trim($code) === '' || strlen($code) > 65536) {
            throw new \InvalidArgumentException('Code must be non-empty and under 64 KB.');
        }

        $sandboxUrl = (string) Config::get('app.sandbox_url', 'http://localhost:2000');
        $payload = json_encode([
            'language' => $normalizedLang,
            'code' => $code,
            'stdin' => $stdin,
        ], JSON_UNESCAPED_UNICODE);

        $response = $this->requestSandbox('POST', $sandboxUrl . '/execute', $payload ?: '{}', 20);
        if ($response === null) {
            throw new \RuntimeException(
                'Offline compiler worker is not running on ' . $sandboxUrl . '. Start it with: node compiler/server.mjs',
                503
            );
        }

        $data = is_array($response['data'] ?? null) ? $response['data'] : $response;

        if ($questionId !== null && $questionId > 0) {
            $this->recordCodeRunAttempt($userId, $questionId, $normalizedLang, $code, $data);
        }

        return $data;
    }

    private function recordCodeRunAttempt(int $userId, int $questionId, string $lang, string $code, array $result): void
    {
        try {
            $db = Database::connection();
            $check = $db->prepare('SELECT id FROM questions WHERE id = :id AND user_id = :uid LIMIT 1');
            $check->execute(['id' => $questionId, 'uid' => $userId]);
            if ($check->fetchColumn() === false) {
                return;
            }

            $verdict = match ($result['verdict'] ?? 'manual') {
                'compile_error' => 'compile_error',
                'tle' => 'tle',
                'runtime_error' => 'runtime_error',
                default => 'manual',
            };

            $ins = $db->prepare(
                'INSERT INTO question_attempts (user_id, question_id, language, source_code, verdict, runtime_ms, attempted_at)
                 VALUES (:uid, :qid, :lang, :code, :verdict, :rms, :at)'
            );
            $ins->execute([
                'uid' => $userId,
                'qid' => $questionId,
                'lang' => $lang,
                'code' => substr($code, 0, 65000),
                'verdict' => $verdict,
                'rms' => isset($result['runtime_ms']) ? (int) $result['runtime_ms'] : null,
                'at' => date('Y-m-d H:i:s'),
            ]);
        } catch (\Throwable) {
            // Do not fail code output if attempt logging encounters a transient DB error
        }
    }

    /**
     * @return array<string, mixed>|null
     */
    private function requestSandbox(string $method, string $url, ?string $jsonPayload, int $timeoutSeconds): ?array
    {
        if (!function_exists('curl_init')) {
            return null;
        }

        $ch = curl_init($url);
        if ($ch === false) {
            return null;
        }

        $opts = [
            CURLOPT_RETURNTRANSFER => true,
            CURLOPT_TIMEOUT => $timeoutSeconds,
            CURLOPT_CONNECTTIMEOUT => 2,
            CURLOPT_HTTPHEADER => ['Content-Type: application/json'],
        ];
        if ($method === 'POST') {
            $opts[CURLOPT_POST] = true;
            $opts[CURLOPT_POSTFIELDS] = $jsonPayload ?? '{}';
        }
        curl_setopt_array($ch, $opts);

        $raw = curl_exec($ch);
        curl_close($ch);

        if (!is_string($raw) || $raw === '') {
            return null;
        }

        $decoded = json_decode($raw, true);
        return is_array($decoded) ? $decoded : null;
    }
}

