import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { execFile, spawn, spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.COMPILER_PORT || 2000);
const HOST = process.env.COMPILER_HOST || '127.0.0.1';
const JOBS_ROOT = path.join(__dirname, 'data', 'jobs');
const MAX_SOURCE_BYTES = 64 * 1024;
const MAX_STDIN_BYTES = 64 * 1024;
const MAX_OUTPUT_BYTES = 64 * 1024;
const COMPILE_TIMEOUT_MS = 25000;
const RUN_TIMEOUT_MS = 3500;

fs.mkdirSync(JOBS_ROOT, { recursive: true });

function resolveExecutable(candidates) {
  for (const candidate of candidates) {
    const res = spawnSync(candidate, ['--version'], { encoding: 'utf8', timeout: 2500 });
    if (res.status === 0 || (res.stdout && res.stdout.trim()) || (res.stderr && res.stderr.trim())) {
      return {
        available: true,
        command: candidate,
        version: (res.stdout || res.stderr || '').split(/\r?\n/)[0].trim(),
      };
    }
  }
  return { available: false, command: null, version: null };
}

function resolveJavaVersion(cmd) {
  const res = spawnSync(cmd, ['-version'], { encoding: 'utf8', timeout: 2500 });
  if (res.status === 0 || (res.stderr && res.stderr.trim()) || (res.stdout && res.stdout.trim())) {
    return {
      available: true,
      command: cmd,
      version: (res.stdout || res.stderr || '').split(/\r?\n/)[0].trim(),
    };
  }
  return { available: false, command: null, version: null };
}

function detectRuntimes() {
  const winMingwCandidates = [
    'g++',
    'clang++',
    'C:\\msys64\\ucrt64\\bin\\g++.exe',
    'C:\\msys64\\mingw64\\bin\\g++.exe',
    'C:\\mingw64\\bin\\g++.exe',
    'C:\\MinGW\\bin\\g++.exe',
  ];

    // Also scan WinGet WinLibs install folder (recursively 3 levels deep for nested mingw64/bin/g++.exe)
    const localAppData = process.env.LOCALAPPDATA;
    if (localAppData) {
      const wingetPkgs = path.join(localAppData, 'Microsoft', 'WinGet', 'Packages');
      if (fs.existsSync(wingetPkgs)) {
        for (const entry of fs.readdirSync(wingetPkgs)) {
          if (entry.toLowerCase().includes('winlibs') || entry.toLowerCase().includes('mingw')) {
            winMingwCandidates.push(path.join(wingetPkgs, entry, 'mingw64', 'bin', 'g++.exe'));
            winMingwCandidates.push(path.join(wingetPkgs, entry, 'mingw32', 'bin', 'g++.exe'));
            const subDir = path.join(wingetPkgs, entry);
            try {
              for (const child of fs.readdirSync(subDir)) {
                winMingwCandidates.push(path.join(subDir, child, 'bin', 'g++.exe'));
              }
            } catch {}
          }
        }
      }
    }

  const python = resolveExecutable(['python', 'python3', 'py']);
  const cpp = resolveExecutable(winMingwCandidates);
  const javac = resolveJavaVersion('javac');
  const java = resolveJavaVersion('java');

  return {
    python,
    cpp,
    java: {
      available: javac.available && java.available,
      javac: javac.command,
      java: java.command,
      version: javac.version || java.version,
    },
  };
}

function killProcessTree(child) {
  if (!child || !child.pid) return;
  if (process.platform === 'win32') {
    execFile('taskkill', ['/PID', String(child.pid), '/T', '/F'], () => {});
  } else {
    try {
      child.kill('SIGKILL');
    } catch {
      // ignore if already exited
    }
  }
}

function runProcess(command, args, { cwd, stdin = '', timeoutMs = RUN_TIMEOUT_MS, extraPathDir = null }) {
  return new Promise((resolve) => {
    const start = Date.now();
    let stdout = '';
    let stderr = '';
    let truncated = false;
    let timedOut = false;

    const childEnv = { ...process.env };
    if (extraPathDir && process.platform === 'win32') {
      const sep = path.delimiter || ';';
      const cur = childEnv.PATH || childEnv.Path || '';
      if (!cur.toLowerCase().includes(extraPathDir.toLowerCase())) {
        childEnv.PATH = `${extraPathDir}${sep}${cur}`;
        childEnv.Path = childEnv.PATH;
      }
    }

    const child = spawn(command, args, {
      cwd,
      env: childEnv,
      windowsHide: true,
      stdio: ['pipe', 'pipe', 'pipe'],
    });

    const timer = setTimeout(() => {
      timedOut = true;
      killProcessTree(child);
    }, timeoutMs);

    const appendChunk = (target, chunk) => {
      const str = chunk.toString('utf8');
      if (Buffer.byteLength(target + str) > MAX_OUTPUT_BYTES) {
        truncated = true;
        return (target + str).slice(0, MAX_OUTPUT_BYTES);
      }
      return target + str;
    };

    child.stdout.on('data', (chunk) => {
      stdout = appendChunk(stdout, chunk);
    });
    child.stderr.on('data', (chunk) => {
      stderr = appendChunk(stderr, chunk);
    });

    child.on('error', (err) => {
      clearTimeout(timer);
      resolve({
        exitCode: -1,
        stdout,
        stderr: stderr || err.message,
        timedOut,
        truncated,
        elapsedMs: Date.now() - start,
      });
    });

    child.on('close', (code) => {
      clearTimeout(timer);
      resolve({
        exitCode: typeof code === 'number' ? code : -1,
        stdout,
        stderr,
        timedOut,
        truncated,
        elapsedMs: Date.now() - start,
      });
    });

    if (stdin) {
      child.stdin.write(stdin);
    }
    child.stdin.end();
  });
}

async function compileSubmission(language, code, jobDir, runtimes) {
  if (language === 'python') {
    if (!runtimes.python.available) {
      return { error: { statusCode: 503, verdict: 'runtime_unavailable', stderr: 'Python 3 runtime not found on host PATH.' } };
    }
    const scriptPath = path.join(jobDir, 'main.py');
    fs.writeFileSync(scriptPath, code, 'utf8');
    return { cmd: runtimes.python.command, args: ['-I', '-u', scriptPath], compileOutput: '' };
  }

  if (language === 'cpp') {
    if (!runtimes.cpp.available) {
      return { error: { statusCode: 503, verdict: 'runtime_unavailable', stderr: 'C++ compiler (g++) is not installed yet. Install WinLibs MinGW-w64 and restart worker.' } };
    }
    const srcPath = path.join(jobDir, 'main.cpp');
    const exeName = process.platform === 'win32' ? 'main.exe' : 'main';
    const exePath = path.join(jobDir, exeName);
    fs.writeFileSync(srcPath, code, 'utf8');

    const cppBinDir = path.isAbsolute(runtimes.cpp.command) ? path.dirname(runtimes.cpp.command) : null;
    const compile = await runProcess(
      runtimes.cpp.command,
      ['-std=c++17', '-O1', srcPath, '-o', exePath],
      { cwd: jobDir, timeoutMs: COMPILE_TIMEOUT_MS, extraPathDir: cppBinDir }
    );
    if (compile.timedOut || compile.exitCode !== 0 || !fs.existsSync(exePath)) {
      return {
        error: {
          statusCode: 200,
          verdict: 'compile_error',
          stdout: '',
          stderr: '',
          compile_output: compile.timedOut
            ? `C++ compilation timed out after ${COMPILE_TIMEOUT_MS}ms.\n${compile.stderr || ''}`.trim()
            : compile.stderr || compile.stdout || 'C++ compilation failed.',
          runtime_ms: compile.elapsedMs,
          exit_code: compile.exitCode,
        },
      };
    }
    return { cmd: exePath, args: [], compileOutput: compile.stderr || '', extraPathDir: cppBinDir };
  }

  if (language === 'java') {
    if (!runtimes.java.available) {
      return { error: { statusCode: 503, verdict: 'runtime_unavailable', stderr: 'Java JDK (javac + java) not found on host PATH.' } };
    }
    const srcPath = path.join(jobDir, 'Main.java');
    fs.writeFileSync(srcPath, code, 'utf8');

    const compile = await runProcess(runtimes.java.javac, ['-encoding', 'UTF-8', srcPath], {
      cwd: jobDir,
      timeoutMs: COMPILE_TIMEOUT_MS,
    });
    if (compile.timedOut || compile.exitCode !== 0) {
      return {
        error: {
          statusCode: 200,
          verdict: 'compile_error',
          stdout: '',
          stderr: '',
          compile_output: compile.stderr || compile.stdout || 'Java compilation failed (ensure public class Main).',
          runtime_ms: compile.elapsedMs,
          exit_code: compile.exitCode,
        },
      };
    }
    return { cmd: runtimes.java.java, args: ['-XX:TieredStopAtLevel=1', '-Xmx256m', '-cp', jobDir, 'Main'], compileOutput: compile.stderr || '' };
  }

  return { error: { statusCode: 422, verdict: 'invalid_language', stderr: 'Supported languages: python, cpp, java.' } };
}

function normalizeCompareOutput(text) {
  return String(text || '')
    .replace(/\r\n/g, '\n')
    .split('\n')
    .map((line) => line.replace(/\s+$/g, ''))
    .join('\n')
    .trim();
}

async function executeSubmission({ language, code, stdin }) {
  const runtimes = detectRuntimes();
  const jobId = crypto.randomUUID();
  const jobDir = path.join(JOBS_ROOT, jobId);
  fs.mkdirSync(jobDir, { recursive: true });

  try {
    const prepared = await compileSubmission(language, code, jobDir, runtimes);
    if (prepared.error) {
      return prepared.error;
    }
    const run = await runProcess(prepared.cmd, prepared.args, {
      cwd: jobDir,
      stdin,
      timeoutMs: language === 'cpp' ? 2500 : RUN_TIMEOUT_MS,
      extraPathDir: prepared.extraPathDir || null,
    });
    return formatRunResult(run, prepared.compileOutput);
  } finally {
    fs.rmSync(jobDir, { recursive: true, force: true });
  }
}

async function evaluateBatch({ language, code, testCases }) {
  const runtimes = detectRuntimes();
  const jobId = crypto.randomUUID();
  const jobDir = path.join(JOBS_ROOT, jobId);
  fs.mkdirSync(jobDir, { recursive: true });

  try {
    const prepared = await compileSubmission(language, code, jobDir, runtimes);
    if (prepared.error) {
      return {
        statusCode: prepared.error.statusCode || 200,
        verdict: prepared.error.verdict,
        compile_output: prepared.error.compile_output || prepared.error.stderr || '',
        passed_count: 0,
        total_count: testCases.length,
        all_passed: false,
        total_runtime_ms: prepared.error.runtime_ms || 0,
        results: [],
      };
    }

    const results = [];
    let passedCount = 0;
    let totalMs = 0;
    let overallVerdict = 'accepted';

    for (let i = 0; i < testCases.length; i++) {
      const tc = testCases[i];
      const tcInput = String(tc.input ?? '');
      const tcExpected = String(tc.expected_output ?? '');
      const run = await runProcess(prepared.cmd, prepared.args, {
        cwd: jobDir,
        stdin: tcInput,
        timeoutMs: language === 'cpp' ? 2500 : RUN_TIMEOUT_MS,
        extraPathDir: prepared.extraPathDir || null,
      });

      totalMs += run.elapsedMs;
      const expectedNorm = normalizeCompareOutput(tcExpected);
      const actualNorm = normalizeCompareOutput(run.stdout);
      const passed = !run.timedOut && run.exitCode === 0 && actualNorm === expectedNorm;

      let tcVerdict = 'passed';
      if (run.timedOut) {
        tcVerdict = 'tle';
        if (overallVerdict === 'accepted') overallVerdict = 'tle';
      } else if (run.exitCode !== 0) {
        tcVerdict = 'runtime_error';
        if (overallVerdict === 'accepted') overallVerdict = 'runtime_error';
      } else if (!passed) {
        tcVerdict = 'wrong_answer';
        if (overallVerdict === 'accepted') overallVerdict = 'wrong_answer';
      } else {
        passedCount++;
      }

      results.push({
        index: i,
        label: String(tc.label || `Case ${i + 1}`),
        input: tcInput,
        expected_output: tcExpected,
        actual_output: run.stdout,
        stderr: run.timedOut ? `Time Limit Exceeded (${RUN_TIMEOUT_MS}ms)` : run.stderr,
        passed,
        verdict: tcVerdict,
        runtime_ms: run.elapsedMs,
      });
    }

    return {
      statusCode: 200,
      verdict: overallVerdict,
      compile_output: prepared.compileOutput,
      passed_count: passedCount,
      total_count: results.length,
      all_passed: results.length > 0 && passedCount === results.length,
      total_runtime_ms: totalMs,
      results,
    };
  } finally {
    fs.rmSync(jobDir, { recursive: true, force: true });
  }
}

function formatRunResult(run, compileOutput) {
  const verdict = run.timedOut
    ? 'tle'
    : run.exitCode === 0
      ? 'executed'
      : 'runtime_error';

  return {
    statusCode: 200,
    verdict,
    stdout: run.stdout,
    stderr: run.timedOut ? `Time Limit Exceeded (${RUN_TIMEOUT_MS}ms)\n${run.stderr}` : run.stderr,
    compile_output: compileOutput || '',
    runtime_ms: run.elapsedMs,
    exit_code: run.exitCode,
    truncated: run.truncated,
  };
}

function sendJson(res, statusCode, payload) {
  res.writeHead(statusCode, { 'Content-Type': 'application/json' });
  res.end(JSON.stringify(payload));
}

const server = http.createServer((req, res) => {
  if (req.method === 'GET' && req.url === '/health') {
    const runtimes = detectRuntimes();
    sendJson(res, 200, {
      success: true,
      worker: 'prepos-native-sandbox',
      runtimes,
    });
    return;
  }

  if (req.method === 'POST' && req.url === '/execute') {
    const chunks = [];
    let bodyBytes = 0;
    req.on('data', (chunk) => {
      bodyBytes += chunk.length;
      if (bodyBytes <= MAX_SOURCE_BYTES + MAX_STDIN_BYTES + 4096) {
        chunks.push(chunk);
      }
    });
    req.on('end', async () => {
      try {
        const parsed = JSON.parse(Buffer.concat(chunks).toString('utf8') || '{}');
        const language = String(parsed.language || '').toLowerCase();
        const code = String(parsed.code || '');
        const stdin = String(parsed.stdin || '');

        if (!['python', 'cpp', 'java'].includes(language)) {
          sendJson(res, 422, { success: false, message: 'Unsupported language.' });
          return;
        }
        if (!code.trim() || Buffer.byteLength(code) > MAX_SOURCE_BYTES) {
          sendJson(res, 422, { success: false, message: 'Source code is required and must be under 64 KB.' });
          return;
        }
        if (Buffer.byteLength(stdin) > MAX_STDIN_BYTES) {
          sendJson(res, 422, { success: false, message: 'Standard input exceeds 64 KB.' });
          return;
        }

        const result = await executeSubmission({ language, code, stdin });
        sendJson(res, result.statusCode || 200, {
          success: result.verdict === 'executed',
          data: result,
        });
      } catch (err) {
        sendJson(res, 400, { success: false, message: 'Invalid request payload: ' + err.message });
      }
    });
    return;
  }

  if (req.method === 'POST' && req.url === '/evaluate') {
    const chunks = [];
    let bodyBytes = 0;
    req.on('data', (chunk) => {
      bodyBytes += chunk.length;
      if (bodyBytes <= MAX_SOURCE_BYTES + MAX_STDIN_BYTES * 4 + 8192) {
        chunks.push(chunk);
      }
    });
    req.on('end', async () => {
      try {
        const parsed = JSON.parse(Buffer.concat(chunks).toString('utf8') || '{}');
        const language = String(parsed.language || '').toLowerCase();
        const code = String(parsed.code || '');
        const testCases = Array.isArray(parsed.test_cases) ? parsed.test_cases.slice(0, 60) : [];

        if (!['python', 'cpp', 'java'].includes(language)) {
          sendJson(res, 422, { success: false, message: 'Unsupported language.' });
          return;
        }
        if (!code.trim() || Buffer.byteLength(code) > MAX_SOURCE_BYTES) {
          sendJson(res, 422, { success: false, message: 'Source code is required and must be under 64 KB.' });
          return;
        }
        if (testCases.length === 0) {
          sendJson(res, 422, { success: false, message: 'At least one test case is required.' });
          return;
        }

        const result = await evaluateBatch({ language, code, testCases });
        sendJson(res, result.statusCode || 200, {
          success: result.all_passed,
          data: result,
        });
      } catch (err) {
        sendJson(res, 400, { success: false, message: 'Invalid evaluation payload: ' + err.message });
      }
    });
    return;
  }

  sendJson(res, 404, { success: false, message: 'Not found' });
});

server.listen(PORT, HOST, () => {
  console.log(`PrepOS offline compiler worker listening on http://${HOST}:${PORT}`);
});

