import { useEffect, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Code2,
  ExternalLink,
  Play,
  RotateCcw,
  Terminal,
  X,
} from 'lucide-react';
import { api, ensureCsrfToken } from '../../services/api';
import { useToastStore } from '../../store/toastStore';
import type { QuestionDifficulty, QuestionStatus } from '../../types';
import { Badge } from '../common/Badge';
import { Button } from '../common/Button';

export type CompilerLang = 'python' | 'cpp' | 'java';

export interface WorkbenchQuestion {
  id: number | null;
  question_code: string;
  title: string;
  difficulty: QuestionDifficulty;
  topic_name: string;
  source_platform: string;
  external_url: string | null;
  status: QuestionStatus;
  mentor_notes?: string | null;
}

interface CompilerStatusData {
  worker_online: boolean;
  sandbox_url: string;
  setup_hint: string | null;
  runtimes: {
    python?: { available: boolean; version: string | null };
    cpp?: { available: boolean; version: string | null };
    java?: { available: boolean; version: string | null };
  };
}

interface ExecutionResult {
  verdict: string;
  stdout?: string;
  stderr?: string;
  compile_output?: string;
  runtime_ms?: number;
  exit_code?: number;
}

interface CodeWorkbenchProps {
  question?: WorkbenchQuestion | null;
  embedded?: boolean;
  onClose?: () => void;
  onStatusUpdated?: (questionId: number, status: QuestionStatus) => void;
}

const STARTER_CODE: Record<CompilerLang, (title?: string) => string> = {
  python: (title) => `# ${title || 'PrepOS Offline Playground'} (Python 3)\nimport sys\n\ndef solve():\n    data = sys.stdin.read().strip()\n    print("Hello from Python! Input:", data if data else "<empty>")\n\nif __name__ == "__main__":\n    solve()\n`,
  cpp: (title) => `// ${title || 'PrepOS Offline Playground'} (C++17)\n#include <bits/stdc++.h>\nusing namespace std;\n\nint main() {\n    ios::sync_with_stdio(false);\n    cin.tie(nullptr);\n\n    string line;\n    getline(cin, line);\n    cout << "Hello from C++! Input: " << (line.empty() ? "<empty>" : line) << "\\n";\n    return 0;\n}\n`,
  java: (title) => `// ${title || 'PrepOS Offline Playground'} (Java)\nimport java.util.*;\n\npublic class Main {\n    public static void main(String[] args) {\n        Scanner sc = new Scanner(System.in);\n        String input = sc.hasNextLine() ? sc.nextLine() : "<empty>";\n        System.out.println("Hello from Java! Input: " + input);\n    }\n}\n`,
};

export function buildPlatformRedirectLinks(
  title: string,
  externalUrl: string | null | undefined,
  primaryPlatform?: string | null
) {
  const query = encodeURIComponent(title.trim());
  const links: Array<{ label: string; url: string; primary?: boolean }> = [];

  if (externalUrl) {
    links.push({
      label: primaryPlatform ? `${primaryPlatform} (Exact)` : 'Exact Problem',
      url: externalUrl,
      primary: true,
    });
  }

  links.push(
    { label: 'LeetCode', url: `https://leetcode.com/problemset/?search=${query}` },
    { label: 'Coding Ninjas', url: `https://www.naukri.com/code360/problems?search=${query}` },
    { label: 'GFG', url: `https://www.geeksforgeeks.org/explore?search=${query}` }
  );

  return links;
}

export function CodeWorkbench({
  question = null,
  embedded = false,
  onClose,
  onStatusUpdated,
}: CodeWorkbenchProps) {
  const pushToast = useToastStore((s) => s.push);
  const storageScope = question?.question_code || 'playground';

  const [language, setLanguage] = useState<CompilerLang>('python');
  const [code, setCode] = useState<string>(() => {
    const saved = localStorage.getItem(`prepos_code_${storageScope}_python`);
    return saved ?? STARTER_CODE.python(question?.title);
  });
  const [stdin, setStdin] = useState('test input');
  const [running, setRunning] = useState(false);
  const [result, setResult] = useState<ExecutionResult | null>(null);
  const [compilerStatus, setCompilerStatus] = useState<CompilerStatusData | null>(null);

  const loadCompilerStatus = async () => {
    try {
      const res = await api.get('/compiler/status');
      setCompilerStatus(res.data?.data as CompilerStatusData);
    } catch {
      setCompilerStatus(null);
    }
  };

  useEffect(() => {
    void loadCompilerStatus();
  }, []);

  useEffect(() => {
    const saved = localStorage.getItem(`prepos_code_${storageScope}_${language}`);
    setCode(saved ?? STARTER_CODE[language](question?.title));
    setResult(null);
  }, [storageScope, language]);

  const handleCodeChange = (nextCode: string) => {
    setCode(nextCode);
    localStorage.setItem(`prepos_code_${storageScope}_${language}`, nextCode);
  };

  const handleResetTemplate = () => {
    const template = STARTER_CODE[language](question?.title);
    setCode(template);
    localStorage.removeItem(`prepos_code_${storageScope}_${language}`);
    setResult(null);
  };

  const handleRun = async () => {
    if (!code.trim() || running) return;
    setRunning(true);
    setResult(null);
    try {
      await ensureCsrfToken();
      const res = await api.post('/compiler/run', {
        language,
        code,
        stdin,
        question_id: question?.id ?? undefined,
      });
      setResult(res.data?.data as ExecutionResult);
    } catch (err: unknown) {
      const msg =
        (err as { response?: { data?: { message?: string } } })?.response?.data?.message ||
        'Compiler worker unreachable.';
      setResult({
        verdict: 'worker_offline',
        stderr: msg,
      });
      pushToast({ variant: 'error', title: 'Execution failed', description: msg });
    } finally {
      setRunning(false);
    }
  };

  const handleEditorKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
      e.preventDefault();
      void handleRun();
      return;
    }
    if (e.key === 'Tab') {
      e.preventDefault();
      const target = e.currentTarget;
      const start = target.selectionStart;
      const end = target.selectionEnd;
      const updated = code.slice(0, start) + '  ' + code.slice(end);
      handleCodeChange(updated);
      window.requestAnimationFrame(() => {
        target.selectionStart = start + 2;
        target.selectionEnd = start + 2;
      });
    }
  };

  const activeRuntime = compilerStatus?.runtimes?.[language];
  const redirectLinks = question
    ? buildPlatformRedirectLinks(question.title, question.external_url, question.source_platform)
    : [
        { label: 'LeetCode', url: 'https://leetcode.com/problemset/' },
        { label: 'Coding Ninjas', url: 'https://www.naukri.com/code360/problems' },
        { label: 'GFG Practice', url: 'https://www.geeksforgeeks.org/explore' },
        { label: 'HackerRank', url: 'https://www.hackerrank.com/domains/algorithms' },
      ];

  const body = (
    <div
      className={`${
        embedded
          ? 'rounded-2xl bg-card border border-subtle overflow-hidden'
          : 'w-full max-w-6xl max-h-[92vh] rounded-3xl bg-card border border-subtle shadow-2xl overflow-hidden flex flex-col'
      }`}
    >
      {/* Top Workbench Toolbar */}
      <div className="px-5 py-3.5 border-b border-subtle flex flex-wrap items-center justify-between gap-3 bg-app/50">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="p-2 rounded-xl bg-primary/15 text-primary shrink-0">
            <Code2 className="w-4 h-4" />
          </div>
          <div className="min-w-0">
            <h2 className="text-sm sm:text-base font-bold text-main truncate">
              {question ? question.title : 'PrepOS Offline Compiler Workbench'}
            </h2>
            <p className="text-[11px] text-muted truncate">
              {question
                ? `${question.topic_name} · Local Java, C++ & Python sandbox`
                : 'Test Java, C++17, or Python 3 offline before submitting'}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {/* Live runtime readiness pills */}
          {(['python', 'java', 'cpp'] as CompilerLang[]).map((langKey) => {
            const rt = compilerStatus?.runtimes?.[langKey];
            const online = Boolean(compilerStatus?.worker_online && rt?.available);
            const active = language === langKey;
            const label = langKey === 'cpp' ? 'C++17' : langKey === 'java' ? 'Java' : 'Python 3';
            return (
              <button
                key={langKey}
                type="button"
                onClick={() => setLanguage(langKey)}
                title={rt?.version || (compilerStatus?.worker_online ? 'Compiler missing' : 'Worker offline')}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold border transition-colors ${
                  active
                    ? 'bg-primary text-white border-primary'
                    : 'bg-card text-main border-subtle hover:border-primary/50'
                }`}
              >
                <span
                  className={`w-2 h-2 rounded-full ${
                    online ? 'bg-emerald-400' : 'bg-amber-400'
                  }`}
                />
                {label}
              </button>
            );
          })}

          {onClose && (
            <button
              type="button"
              onClick={onClose}
              aria-label="Close offline compiler"
              className="p-1.5 rounded-xl text-muted hover:text-main hover:bg-card border border-transparent hover:border-subtle"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>
      </div>

      {/* Warning banner if worker offline or selected runtime (like g++) missing */}
      {compilerStatus && (!compilerStatus.worker_online || !activeRuntime?.available) && (
        <div className="px-5 py-2.5 bg-warning/10 border-b border-warning/25 text-xs text-main flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <AlertCircle className="w-4 h-4 text-warning shrink-0" />
            <span>
              {!compilerStatus.worker_online
                ? 'Offline compiler worker is stopped. Run in a terminal from E:\\PrepOS: '
                : language === 'cpp'
                  ? 'C++ compiler (g++) not found on Windows yet. Install WinLibs once: '
                  : `${language.toUpperCase()} runtime not found on PATH.`}
              <code className="px-1.5 py-0.5 rounded bg-card border border-subtle font-mono text-[11px]">
                {!compilerStatus.worker_online
                  ? 'node compiler/server.mjs'
                  : language === 'cpp'
                    ? 'winget install BrechtSanders.WinLibs.POSIX.UCRT'
                    : 'Check PATH'}
              </code>
            </span>
          </div>
          <Button size="sm" variant="ghost" onClick={() => void loadCompilerStatus()}>
            Re-check
          </Button>
        </div>
      )}

      {/* Split Pane: Problem / Redirects / Stdin on Left | Editor + Output on Right */}
      <div className="grid grid-cols-1 lg:grid-cols-[320px_1fr] flex-1 min-h-0 overflow-y-auto">
        <div className="p-4 border-b lg:border-b-0 lg:border-r border-subtle space-y-4 bg-app/30">
          {/* Side-by-Side Platform Redirect Links */}
          <div className="space-y-2">
            <p className="text-[11px] font-bold uppercase tracking-wider text-muted">
              Open / Submit on Platform
            </p>
            <div className="flex flex-wrap gap-1.5">
              {redirectLinks.map((lnk) => (
                <a
                  key={lnk.label}
                  href={lnk.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl text-xs font-semibold border transition-colors ${
                    lnk.primary
                      ? 'bg-primary text-white border-primary hover:opacity-90'
                      : 'bg-card text-main border-subtle hover:border-primary/50 hover:text-primary'
                  }`}
                >
                  {lnk.label}
                  <ExternalLink className="w-3 h-3" />
                </a>
              ))}
            </div>
          </div>

          {question?.mentor_notes && (
            <div className="p-2.5 rounded-xl bg-card border border-subtle text-xs text-muted">
              <span className="font-semibold text-main">Mentor Tip:</span> {question.mentor_notes}
            </div>
          )}

          {question?.id && onStatusUpdated && (
            <div className="space-y-1.5">
              <p className="text-[11px] font-bold uppercase tracking-wider text-muted">
                Mark Progress
              </p>
              <div className="flex flex-wrap gap-1.5">
                {(['solved', 'attempted', 'needs_revision'] as QuestionStatus[]).map((st) => (
                  <button
                    key={st}
                    type="button"
                    onClick={() => onStatusUpdated(question.id!, st)}
                    className={`px-2.5 py-1 rounded-lg text-xs font-semibold border ${
                      question.status === st
                        ? 'bg-success/15 text-success border-success/40'
                        : 'bg-card text-muted border-subtle hover:text-main'
                    }`}
                  >
                    {st === 'solved' ? 'Solved' : st === 'attempted' ? 'Attempted' : 'Revision'}
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Custom Standard Input (stdin) */}
          <div className="space-y-1.5">
            <label htmlFor="workbench-stdin" className="block text-[11px] font-bold uppercase tracking-wider text-muted">
              Custom Stdin Input
            </label>
            <textarea
              id="workbench-stdin"
              rows={5}
              value={stdin}
              onChange={(e) => setStdin(e.target.value)}
              placeholder="Paste sample test case input..."
              className="w-full px-3 py-2 text-xs font-mono rounded-xl bg-card border border-subtle text-main focus:outline-none focus:border-primary"
            />
          </div>
        </div>

        {/* Right: Code Editor & Output Console */}
        <div className="p-4 flex flex-col gap-3 min-w-0">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs text-muted">
              {language === 'java'
                ? 'Entry class must be public class Main'
                : language === 'cpp'
                  ? 'GCC / MinGW C++17 (-O2)'
                  : 'Python 3 isolated script'}
              {activeRuntime?.version ? ` · ${activeRuntime.version}` : ''}
            </span>
            <div className="flex items-center gap-2">
              <Button size="sm" variant="ghost" onClick={handleResetTemplate}>
                <RotateCcw className="w-3.5 h-3.5 mr-1" />
                Reset
              </Button>
              <Button size="sm" onClick={handleRun} loading={running}>
                <Play className="w-3.5 h-3.5 mr-1" />
                Run Offline (Ctrl+Enter)
              </Button>
            </div>
          </div>

          <textarea
            aria-label="Offline code editor"
            spellCheck={false}
            rows={embedded ? 13 : 11}
            value={code}
            onChange={(e) => handleCodeChange(e.target.value)}
            onKeyDown={handleEditorKeyDown}
            className="w-full px-3.5 py-3 text-xs sm:text-sm font-mono leading-relaxed rounded-2xl bg-[#0B1020] text-[#E2E8F0] border border-subtle focus:outline-none focus:border-primary resize-y"
          />

          {/* Output Panel */}
          <div className="rounded-2xl bg-app border border-subtle p-3 space-y-2">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-bold text-main inline-flex items-center gap-1.5">
                <Terminal className="w-3.5 h-3.5 text-primary" />
                Execution Output
              </span>
              {result && (
                <div className="flex items-center gap-2">
                  {result.runtime_ms !== undefined && (
                    <span className="text-[11px] font-mono text-muted">{result.runtime_ms} ms</span>
                  )}
                  <Badge
                    variant={
                      result.verdict === 'executed'
                        ? 'success'
                        : result.verdict === 'tle'
                          ? 'warning'
                          : 'error'
                    }
                  >
                    {result.verdict === 'executed' && <CheckCircle2 className="w-3 h-3 mr-1" />}
                    {result.verdict.toUpperCase().replace('_', ' ')}
                  </Badge>
                </div>
              )}
            </div>

            {!result ? (
              <p className="text-xs text-muted">
                Click <strong>Run Offline</strong> to compile and execute locally in an isolated temp sandbox.
              </p>
            ) : (
              <div className="space-y-2 text-xs font-mono">
                {result.compile_output && (
                  <div>
                    <p className="text-[11px] font-sans font-semibold text-warning mb-1">Compiler Output:</p>
                    <pre className="p-2.5 rounded-xl bg-[#0B1020] text-amber-200 whitespace-pre-wrap overflow-x-auto max-h-36">
                      {result.compile_output}
                    </pre>
                  </div>
                )}
                {result.stdout !== undefined && result.stdout !== '' && (
                  <div>
                    <p className="text-[11px] font-sans font-semibold text-success mb-1">Stdout:</p>
                    <pre className="p-2.5 rounded-xl bg-[#0B1020] text-emerald-200 whitespace-pre-wrap overflow-x-auto max-h-40">
                      {result.stdout}
                    </pre>
                  </div>
                )}
                {result.stderr && (
                  <div>
                    <p className="text-[11px] font-sans font-semibold text-error mb-1">Stderr:</p>
                    <pre className="p-2.5 rounded-xl bg-[#0B1020] text-rose-200 whitespace-pre-wrap overflow-x-auto max-h-36">
                      {result.stderr}
                    </pre>
                  </div>
                )}
                {result.verdict === 'executed' && !result.stdout && !result.stderr && (
                  <p className="text-muted font-sans">Program exited cleanly with empty stdout.</p>
                )}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );

  if (embedded) {
    return body;
  }

  return (
    <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-3 sm:p-5">
      {body}
    </div>
  );
}

