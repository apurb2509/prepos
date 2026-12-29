<?php

declare(strict_types=1);

namespace PrepOS\Services;

use PrepOS\Helpers\Config;
use PrepOS\Helpers\Database;

/**
 * Orchestrates isolated offline compilation and test-case evaluation for Python, Java, and C++.
 * Uses the dedicated sandbox worker (`SANDBOX_URL`) when running and automatically falls back
 * to a strictly bounded per-job isolated `proc_open` sandbox when the worker daemon is not started.
 */
final class CompilerService
{
    private const MAX_SOURCE_BYTES = 65536;
    private const MAX_OUTPUT_BYTES = 65536;
    private const COMPILE_TIMEOUT_MS = 25000;
    private const RUN_TIMEOUT_MS = 5000;
    private ?string $extraBinPath = null;

    public function getStatus(): array
    {
        $sandboxUrl = (string) Config::get('app.sandbox_url', '');
        if ($sandboxUrl !== '') {
            $response = $this->requestSandbox('GET', $sandboxUrl . '/health', null, 2);

            if ($response !== null) {
                return [
                    'worker_online' => true,
                    'execution_mode' => 'sandbox-worker',
                    'sandbox_url' => $sandboxUrl,
                    'runtimes' => $response['runtimes'] ?? [],
                    'setup_hint' => null,
                ];
            }
        }

        $localRuntimes = $this->detectLocalRuntimes();
        $anyReady = !empty($localRuntimes['python']['available'])
            || !empty($localRuntimes['java']['available'])
            || !empty($localRuntimes['cpp']['available']);

        return [
            'worker_online' => $anyReady,
            'execution_mode' => $anyReady ? 'embedded-sandbox' : 'unavailable',
            'sandbox_url' => $sandboxUrl !== '' ? $sandboxUrl : 'embedded://localhost:8000',
            'runtimes' => $localRuntimes,
            'setup_hint' => $anyReady
                ? null
                : 'Install Python 3 / OpenJDK / WinLibs g++ on this machine to enable offline code execution.',
        ];
    }

    public function runCode(
        int $userId,
        string $language,
        string $code,
        string $stdin = '',
        ?int $questionId = null,
        ?int $durationSeconds = null
    ): array
    {
        $normalizedLang = strtolower(trim($language));
        $this->assertValidSubmission($normalizedLang, $code);

        $sandboxUrl = (string) Config::get('app.sandbox_url', '');
        $response = null;
        if ($sandboxUrl !== '') {
            $payload = json_encode([
                'language' => $normalizedLang,
                'code' => $code,
                'stdin' => $stdin,
            ], JSON_UNESCAPED_UNICODE);
            $response = $this->requestSandbox('POST', $sandboxUrl . '/execute', $payload ?: '{}', 20);
        }
        if ($response !== null) {
            $data = is_array($response['data'] ?? null) ? $response['data'] : $response;
        } else {
            $data = $this->executeEmbedded($normalizedLang, $code, $stdin);
        }

        if ($questionId !== null && $questionId > 0) {
            $this->recordCodeRunAttempt($userId, $questionId, $normalizedLang, $code, $data, $durationSeconds);
        }

        return $data;
    }

    /**
     * Compiles once and evaluates all test cases efficiently in a single batch.
     *
     * @param array<int, array<string, mixed>> $testCases
     */
    public function evaluateTestCases(
        int $userId,
        string $language,
        string $code,
        array $testCases,
        ?int $questionId = null,
        ?int $durationSeconds = null
    ): array {
        $normalizedLang = strtolower(trim($language));
        $this->assertValidSubmission($normalizedLang, $code);

        $cleanCases = [];
        foreach (array_slice($testCases, 0, 60) as $idx => $tc) {
            if (!is_array($tc)) {
                continue;
            }
            $cleanCases[] = [
                'label' => (string) ($tc['label'] ?? ('Case ' . ($idx + 1))),
                'input' => (string) ($tc['input'] ?? ''),
                'expected_output' => (string) ($tc['expected_output'] ?? ''),
            ];
        }

        if ($cleanCases === []) {
            throw new \InvalidArgumentException('At least one test case is required.');
        }

        $sandboxUrl = (string) Config::get('app.sandbox_url', '');
        $response = null;
        if ($sandboxUrl !== '') {
            $payload = json_encode([
                'language' => $normalizedLang,
                'code' => $code,
                'test_cases' => $cleanCases,
            ], JSON_UNESCAPED_UNICODE);
            $response = $this->requestSandbox('POST', $sandboxUrl . '/evaluate', $payload ?: '{}', 60);
        }
        if ($response !== null) {
            $data = is_array($response['data'] ?? null) ? $response['data'] : $response;
        } else {
            $data = $this->evaluateEmbedded($normalizedLang, $code, $cleanCases);
        }

        if ($questionId !== null && $questionId > 0) {
            $this->recordBatchAttempt($userId, $questionId, $normalizedLang, $code, $data, $durationSeconds);
        }

        return $data;
    }

    private function assertValidSubmission(string $language, string $code): void
    {
        if (!in_array($language, ['python', 'cpp', 'java'], true)) {
            throw new \InvalidArgumentException('Supported languages are python, cpp, and java.');
        }
        if (trim($code) === '' || strlen($code) > self::MAX_SOURCE_BYTES) {
            throw new \InvalidArgumentException('Code must be non-empty and under 64 KB.');
        }
    }

    private function executeEmbedded(string $language, string $code, string $stdin): array
    {
        $jobDir = $this->createJobDir();
        try {
            $prepared = $this->compileForEmbedded($language, $code, $jobDir);
            if (isset($prepared['error'])) {
                return $prepared['error'];
            }

            $run = $this->runBoundedProcess($prepared['cmd'], $jobDir, $stdin, self::RUN_TIMEOUT_MS);
            $verdict = $run['timed_out'] ? 'tle' : ($run['exit_code'] === 0 ? 'executed' : 'runtime_error');

            return [
                'verdict' => $verdict,
                'stdout' => $run['stdout'],
                'stderr' => $run['timed_out']
                    ? 'Time Limit Exceeded (' . self::RUN_TIMEOUT_MS . "ms)\n" . $run['stderr']
                    : $run['stderr'],
                'compile_output' => $prepared['compile_output'] ?? '',
                'runtime_ms' => $run['elapsed_ms'],
                'exit_code' => $run['exit_code'],
            ];
        } finally {
            $this->cleanupDir($jobDir);
        }
    }

    /**
     * @param array<int, array{label: string, input: string, expected_output: string}> $testCases
     */
    private function evaluateEmbedded(string $language, string $code, array $testCases): array
    {
        $jobDir = $this->createJobDir();
        try {
            $prepared = $this->compileForEmbedded($language, $code, $jobDir);
            if (isset($prepared['error'])) {
                $err = $prepared['error'];
                return [
                    'verdict' => $err['verdict'],
                    'compile_output' => $err['compile_output'] ?? ($err['stderr'] ?? ''),
                    'passed_count' => 0,
                    'total_count' => count($testCases),
                    'all_passed' => false,
                    'total_runtime_ms' => $err['runtime_ms'] ?? 0,
                    'results' => [],
                ];
            }

            $results = [];
            $passedCount = 0;
            $totalMs = 0;
            $overallVerdict = 'accepted';

            foreach ($testCases as $idx => $tc) {
                $run = $this->runBoundedProcess($prepared['cmd'], $jobDir, $tc['input'], self::RUN_TIMEOUT_MS);
                $totalMs += $run['elapsed_ms'];

                $expectedNorm = $this->normalizeOutput($tc['expected_output']);
                $actualNorm = $this->normalizeOutput($run['stdout']);
                $passed = !$run['timed_out'] && $run['exit_code'] === 0 && $actualNorm === $expectedNorm;

                $tcVerdict = 'passed';
                if ($run['timed_out']) {
                    $tcVerdict = 'tle';
                    if ($overallVerdict === 'accepted') {
                        $overallVerdict = 'tle';
                    }
                } elseif ($run['exit_code'] !== 0) {
                    $tcVerdict = 'runtime_error';
                    if ($overallVerdict === 'accepted') {
                        $overallVerdict = 'runtime_error';
                    }
                } elseif (!$passed) {
                    $tcVerdict = 'wrong_answer';
                    if ($overallVerdict === 'accepted') {
                        $overallVerdict = 'wrong_answer';
                    }
                } else {
                    $passedCount++;
                }

                $results[] = [
                    'index' => $idx,
                    'label' => $tc['label'],
                    'input' => $tc['input'],
                    'expected_output' => $tc['expected_output'],
                    'actual_output' => $run['stdout'],
                    'stderr' => $run['timed_out'] ? 'Time Limit Exceeded (' . self::RUN_TIMEOUT_MS . 'ms)' : $run['stderr'],
                    'passed' => $passed,
                    'verdict' => $tcVerdict,
                    'runtime_ms' => $run['elapsed_ms'],
                ];
            }

            return [
                'verdict' => $overallVerdict,
                'compile_output' => $prepared['compile_output'] ?? '',
                'passed_count' => $passedCount,
                'total_count' => count($results),
                'all_passed' => $results !== [] && $passedCount === count($results),
                'total_runtime_ms' => $totalMs,
                'results' => $results,
            ];
        } finally {
            $this->cleanupDir($jobDir);
        }
    }

    /**
     * @return array<string, mixed>
     */
    private function compileForEmbedded(string $language, string $code, string $jobDir): array
    {
        $runtimes = $this->detectLocalRuntimes();

        if ($language === 'python') {
            if (empty($runtimes['python']['available'])) {
                return ['error' => ['verdict' => 'runtime_unavailable', 'stderr' => 'Python 3 runtime not found on host PATH.']];
            }
            $scriptPath = $jobDir . DIRECTORY_SEPARATOR . 'main.py';
            file_put_contents($scriptPath, $code);
            return [
                'cmd' => [$runtimes['python']['command'], '-I', '-u', $scriptPath],
                'compile_output' => '',
            ];
        }

        if ($language === 'cpp') {
            if (empty($runtimes['cpp']['available'])) {
                return ['error' => ['verdict' => 'runtime_unavailable', 'stderr' => 'C++ compiler (g++) not found. Install WinLibs MinGW-w64: winget install BrechtSanders.WinLibs.POSIX.UCRT']];
            }
            $srcPath = $jobDir . DIRECTORY_SEPARATOR . 'main.cpp';
            $exePath = $jobDir . DIRECTORY_SEPARATOR . (PHP_OS_FAMILY === 'Windows' ? 'main.exe' : 'main');
            file_put_contents($srcPath, $code);

            $cppBinDir = dirname((string) $runtimes['cpp']['command']);
            if ($cppBinDir !== '' && $cppBinDir !== '.' && is_dir($cppBinDir)) {
                $this->extraBinPath = $cppBinDir;
            }
            $compile = $this->runBoundedProcess(
                [$runtimes['cpp']['command'], '-std=c++17', '-O1', $srcPath, '-o', $exePath],
                $jobDir,
                '',
                self::COMPILE_TIMEOUT_MS
            );
            if ($compile['timed_out'] || $compile['exit_code'] !== 0 || !is_file($exePath)) {
                $msg = $compile['timed_out']
                    ? 'C++ compilation timed out after ' . self::COMPILE_TIMEOUT_MS . "ms.\n" . $compile['stderr']
                    : ($compile['stderr'] ?: ($compile['stdout'] ?: 'C++ compilation failed.'));
                return [
                    'error' => [
                        'verdict' => 'compile_error',
                        'stdout' => '',
                        'stderr' => '',
                        'compile_output' => trim($msg),
                        'runtime_ms' => $compile['elapsed_ms'],
                    ],
                ];
            }
            return [
                'cmd' => [$exePath],
                'compile_output' => $compile['stderr'],
            ];
        }

        if ($language === 'java') {
            if (empty($runtimes['java']['available'])) {
                return ['error' => ['verdict' => 'runtime_unavailable', 'stderr' => 'Java JDK (javac + java) not found on host PATH.']];
            }
            $srcPath = $jobDir . DIRECTORY_SEPARATOR . 'Main.java';
            file_put_contents($srcPath, $code);

            $compile = $this->runBoundedProcess(
                [$runtimes['java']['javac'], '-encoding', 'UTF-8', $srcPath],
                $jobDir,
                '',
                self::COMPILE_TIMEOUT_MS
            );
            if ($compile['timed_out'] || $compile['exit_code'] !== 0) {
                return [
                    'error' => [
                        'verdict' => 'compile_error',
                        'stdout' => '',
                        'stderr' => '',
                        'compile_output' => $compile['stderr'] ?: ($compile['stdout'] ?: 'Java compilation failed (ensure public class Main).'),
                        'runtime_ms' => $compile['elapsed_ms'],
                    ],
                ];
            }
            return [
                'cmd' => [$runtimes['java']['java'], '-XX:TieredStopAtLevel=1', '-Xmx256m', '-cp', $jobDir, 'Main'],
                'compile_output' => $compile['stderr'],
            ];
        }

        return ['error' => ['verdict' => 'invalid_language', 'stderr' => 'Unsupported language.']];
    }

    /**
     * @return array<string, array<string, mixed>>
     */
    private function detectLocalRuntimes(): array
    {
        $python = $this->probeExecutable(['python', 'python3', 'py'], '--version');
        $javac = $this->probeExecutable(['javac'], '-version');
        $java = $this->probeExecutable(['java'], '-version');

        $cppCandidates = [
            'g++',
            'clang++',
            'C:\\msys64\\ucrt64\\bin\\g++.exe',
            'C:\\msys64\\mingw64\\bin\\g++.exe',
            'C:\\mingw64\\bin\\g++.exe',
            'C:\\MinGW\\bin\\g++.exe',
        ];
        $localAppData = getenv('LOCALAPPDATA');
        if (is_string($localAppData) && $localAppData !== '') {
            $wingetPkgs = $localAppData . '\\Microsoft\\WinGet\\Packages';
            if (is_dir($wingetPkgs)) {
                foreach (scandir($wingetPkgs) ?: [] as $dir) {
                    if (stripos($dir, 'winlibs') !== false || stripos($dir, 'mingw') !== false) {
                        $cppCandidates[] = $wingetPkgs . '\\' . $dir . '\\mingw64\\bin\\g++.exe';
                        $cppCandidates[] = $wingetPkgs . '\\' . $dir . '\\mingw32\\bin\\g++.exe';
                        foreach (scandir($wingetPkgs . '\\' . $dir) ?: [] as $sub) {
                            if ($sub !== '.' && $sub !== '..') {
                                $cppCandidates[] = $wingetPkgs . '\\' . $dir . '\\' . $sub . '\\bin\\g++.exe';
                            }
                        }
                    }
                }
            }
        }
        $cpp = $this->probeExecutable($cppCandidates, '--version');

        return [
            'python' => $python,
            'cpp' => $cpp,
            'java' => [
                'available' => $javac['available'] && $java['available'],
                'javac' => $javac['command'],
                'java' => $java['command'],
                'version' => $javac['version'] ?: $java['version'],
            ],
        ];
    }

    /**
     * @param array<int, string> $candidates
     * @return array{available: bool, command: ?string, version: ?string}
     */
    private function probeExecutable(array $candidates, string $flag): array
    {
        foreach ($candidates as $cand) {
            if ((str_contains($cand, '\\') || str_contains($cand, '/')) && !is_file($cand)) {
                continue;
            }
            $res = $this->runBoundedProcess([$cand, $flag], sys_get_temp_dir(), '', 5000);
            $text = trim($res['stdout'] ?: $res['stderr']);
            if ($res['exit_code'] === 0 && $text !== '') {
                $firstLine = strtok($text, "\r\n") ?: $text;
                return ['available' => true, 'command' => $cand, 'version' => trim($firstLine)];
            }
        }
        return ['available' => false, 'command' => null, 'version' => null];
    }

    /**
     * @param array<int, string> $cmd
     * @return array{exit_code: int, stdout: string, stderr: string, timed_out: bool, elapsed_ms: int}
     */
    private function runBoundedProcess(array $cmd, string $cwd, string $stdin, int $timeoutMs): array
    {
        $descriptors = [
            0 => ['pipe', 'r'],
            1 => ['pipe', 'w'],
            2 => ['pipe', 'w'],
        ];

        $env = null;
        if ($this->extraBinPath !== null && PHP_OS_FAMILY === 'Windows') {
            $env = getenv() ?: [];
            $curPath = (string) ($env['PATH'] ?? $env['Path'] ?? '');
            if (stripos($curPath, $this->extraBinPath) === false) {
                $env['PATH'] = $this->extraBinPath . PATH_SEPARATOR . $curPath;
                $env['Path'] = $env['PATH'];
            }
        }

        $start = microtime(true);
        $proc = @proc_open($cmd, $descriptors, $pipes, $cwd, $env, ['bypass_shell' => true]);
        if (!is_resource($proc)) {
            return [
                'exit_code' => -1,
                'stdout' => '',
                'stderr' => 'Unable to spawn compiler process.',
                'timed_out' => false,
                'elapsed_ms' => 0,
            ];
        }

        if ($stdin !== '') {
            fwrite($pipes[0], $stdin);
        }
        fclose($pipes[0]);

        stream_set_blocking($pipes[1], false);
        stream_set_blocking($pipes[2], false);

        $stdout = '';
        $stderr = '';
        $timedOut = false;

        while (true) {
            $status = proc_get_status($proc);
            $stdoutChunk = stream_get_contents($pipes[1]);
            $stderrChunk = stream_get_contents($pipes[2]);
            if (is_string($stdoutChunk) && $stdoutChunk !== '' && strlen($stdout) < self::MAX_OUTPUT_BYTES) {
                $stdout .= substr($stdoutChunk, 0, self::MAX_OUTPUT_BYTES - strlen($stdout));
            }
            if (is_string($stderrChunk) && $stderrChunk !== '' && strlen($stderr) < self::MAX_OUTPUT_BYTES) {
                $stderr .= substr($stderrChunk, 0, self::MAX_OUTPUT_BYTES - strlen($stderr));
            }

            if (!$status['running']) {
                $exitCode = (int) $status['exitcode'];
                break;
            }

            $elapsedMs = (int) round((microtime(true) - $start) * 1000);
            if ($elapsedMs >= $timeoutMs) {
                $timedOut = true;
                $pid = (int) ($status['pid'] ?? 0);
                if ($pid > 0 && PHP_OS_FAMILY === 'Windows') {
                    @exec("taskkill /PID {$pid} /T /F 2>NUL");
                } else {
                    @proc_terminate($proc, 9);
                }
                $exitCode = -1;
                break;
            }

            usleep(10000);
        }

        // Drain any remaining buffered bytes after exit
        $stdout .= substr((string) stream_get_contents($pipes[1]), 0, max(0, self::MAX_OUTPUT_BYTES - strlen($stdout)));
        $stderr .= substr((string) stream_get_contents($pipes[2]), 0, max(0, self::MAX_OUTPUT_BYTES - strlen($stderr)));
        fclose($pipes[1]);
        fclose($pipes[2]);
        proc_close($proc);

        return [
            'exit_code' => $exitCode,
            'stdout' => $stdout,
            'stderr' => $stderr,
            'timed_out' => $timedOut,
            'elapsed_ms' => (int) round((microtime(true) - $start) * 1000),
        ];
    }

    private function normalizeOutput(string $text): string
    {
        $lines = explode("\n", str_replace("\r\n", "\n", $text));
        $trimmed = array_map(static fn (string $line): string => rtrim($line), $lines);
        return trim(implode("\n", $trimmed));
    }

    private function createJobDir(): string
    {
        $root = dirname(__DIR__, 2) . DIRECTORY_SEPARATOR . '..' . DIRECTORY_SEPARATOR . 'compiler' . DIRECTORY_SEPARATOR . 'data' . DIRECTORY_SEPARATOR . 'jobs';
        $jobDir = $root . DIRECTORY_SEPARATOR . bin2hex(random_bytes(8));
        if (!is_dir($jobDir)) {
            mkdir($jobDir, 0775, true);
        }
        return $jobDir;
    }

    private function cleanupDir(string $dir): void
    {
        if (!is_dir($dir)) {
            return;
        }
        $items = new \RecursiveIteratorIterator(
            new \RecursiveDirectoryIterator($dir, \FilesystemIterator::SKIP_DOTS),
            \RecursiveIteratorIterator::CHILD_FIRST
        );
        foreach ($items as $item) {
            if ($item->isDir()) {
                @rmdir($item->getPathname());
            } else {
                @unlink($item->getPathname());
            }
        }
        @rmdir($dir);
    }

    private function recordCodeRunAttempt(int $userId, int $questionId, string $lang, string $code, array $result, ?int $durationSeconds = null): void
    {
        $verdict = match ($result['verdict'] ?? 'manual') {
            'compile_error' => 'compile_error',
            'tle' => 'tle',
            'runtime_error' => 'runtime_error',
            default => 'manual',
        };
        $this->insertAttempt($userId, $questionId, $lang, $code, $verdict, 0, 0, $result['runtime_ms'] ?? null, $durationSeconds);
    }

    private function recordBatchAttempt(int $userId, int $questionId, string $lang, string $code, array $result, ?int $durationSeconds = null): void
    {
        $verdict = match ($result['verdict'] ?? 'wrong_answer') {
            'accepted' => 'accepted',
            'compile_error' => 'compile_error',
            'tle' => 'tle',
            'runtime_error' => 'runtime_error',
            default => 'wrong_answer',
        };
        $this->insertAttempt(
            $userId,
            $questionId,
            $lang,
            $code,
            $verdict,
            (int) ($result['passed_count'] ?? 0),
            (int) ($result['total_count'] ?? 0),
            $result['total_runtime_ms'] ?? null,
            $durationSeconds
        );
    }

    private function insertAttempt(
        int $userId,
        int $questionId,
        string $lang,
        string $code,
        string $verdict,
        int $passed,
        int $total,
        mixed $runtimeMs,
        ?int $durationSeconds = null
    ): void {
        try {
            $db = Database::connection();
            $check = $db->prepare('SELECT id FROM questions WHERE id = :id AND user_id = :uid LIMIT 1');
            $check->execute(['id' => $questionId, 'uid' => $userId]);
            if ($check->fetchColumn() === false) {
                return;
            }

            $timerUsed = ($durationSeconds !== null && $durationSeconds > 0) ? 1 : 0;
            $ins = $db->prepare(
                'INSERT INTO question_attempts (user_id, question_id, language, source_code, verdict, passed_cases, total_cases, runtime_ms, duration_seconds, timer_used, attempted_at)
                 VALUES (:uid, :qid, :lang, :code, :verdict, :passed, :total, :rms, :dsec, :tused, :at)'
            );
            $ins->execute([
                'uid' => $userId,
                'qid' => $questionId,
                'lang' => $lang,
                'code' => substr($code, 0, 65000),
                'verdict' => $verdict,
                'passed' => $passed,
                'total' => $total,
                'rms' => $runtimeMs !== null ? (int) $runtimeMs : null,
                'dsec' => $timerUsed ? $durationSeconds : null,
                'tused' => $timerUsed,
                'at' => date('Y-m-d H:i:s'),
            ]);
        } catch (\Throwable) {
            // Never block execution response if attempt logging fails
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
            CURLOPT_CONNECTTIMEOUT_MS => 350,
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
