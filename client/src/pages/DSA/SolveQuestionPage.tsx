import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  AlertCircle,
  ArrowLeft,
  CheckCircle2,
  Code2,
  ExternalLink,
  History,
  Play,
  Plus,
  RotateCcw,
  Star,
  Terminal,
  Trash2,
  XCircle,
} from 'lucide-react';
import { api, ensureCsrfToken } from '../../services/api';
import { useToastStore } from '../../store/toastStore';
import type { QuestionDifficulty, QuestionStatus } from '../../types';
import { Badge } from '../../components/common/Badge';
import { Button } from '../../components/common/Button';
import { Skeleton } from '../../components/common/Skeleton';

type CompilerLang = 'python' | 'java' | 'cpp';

interface SampleTestCase {
  label: string;
  input: string;
  expected_output: string;
  explanation?: string;
  isCustom?: boolean;
}

interface CaseEvalResult {
  index: number;
  label: string;
  input: string;
  expected_output: string;
  actual_output: string;
  stderr: string;
  passed: boolean;
  verdict: string;
  runtime_ms: number;
}

interface BatchEvalResponse {
  verdict: string;
  compile_output: string;
  passed_count: number;
  total_count: number;
  all_passed: boolean;
  total_runtime_ms: number;
  results: CaseEvalResult[];
}

interface CustomRunResponse {
  verdict: string;
  stdout?: string;
  stderr?: string;
  compile_output?: string;
  runtime_ms?: number;
}

interface QuestionDetail {
  id: number;
  question_code: string;
  title: string;
  problem_statement: string;
  input_format: string | null;
  output_format: string | null;
  constraints_text: string | null;
  sample_cases: SampleTestCase[];
  difficulty: QuestionDifficulty;
  original_difficulty?: string | null;
  subtopic: string | null;
  importance: number | null;
  source_platform: string | null;
  external_url: string | null;
  status: QuestionStatus;
  personal_notes: string | null;
  course_day_number: number | null;
  course_week_number: number | null;
  phase_title?: string | null;
  mentor_notes?: string | null;
  recent_attempts?: Array<{
    id: number;
    language: string | null;
    verdict: string;
    passed_cases: number;
    total_cases: number;
    runtime_ms: number | null;
    attempted_at: string;
  }>;
}

interface CompilerStatusData {
  worker_online: boolean;
  execution_mode?: string;
  setup_hint: string | null;
  runtimes: {
    python?: { available: boolean; version: string | null };
    cpp?: { available: boolean; version: string | null };
    java?: { available: boolean; version: string | null };
  };
}

const DIFF_META: Record<QuestionDifficulty, { label: string; badge: 'success' | 'warning' | 'error' }> = {
  easy: { label: 'Easy', badge: 'success' },
  moderate: { label: 'Medium', badge: 'warning' },
  hard: { label: 'Hard', badge: 'error' },
};

const STATUS_LABEL: Record<QuestionStatus, string> = {
  not_started: 'Not Started',
  attempted: 'Attempted',
  solved: 'Solved',
  needs_revision: 'Needs Revision',
  failed: 'Needs Retry',
  skipped: 'Skipped',
};

const STARTER_CODE: Record<CompilerLang, (q: QuestionDetail) => string> = {
  python: (q) =>
    `# ${q.question_code}: ${q.title} (${q.source_platform || 'Practice'})\n# Input format: ${(q.input_format || 'Read from stdin').replace(/\n/g, ' | ')}\nimport sys\n\ndef solve():\n    data = sys.stdin.read().strip().split()\n    if not data:\n        return\n    # Write your solution below and print the output\n    print(" ".join(data))\n\nif __name__ == "__main__":\n    solve()\n`,
  java: (q) =>
    `// ${q.question_code}: ${q.title}\n// Entry class MUST remain Main\nimport java.util.*;\n\npublic class Main {\n    public static void main(String[] args) {\n        Scanner sc = new Scanner(System.in);\n        // Read stdin and print exact expected output\n        if (sc.hasNextLine()) {\n            System.out.println(sc.nextLine());\n        }\n    }\n}\n`,
  cpp: (q) =>
    `// ${q.question_code}: ${q.title}\n#include <bits/stdc++.h>\nusing namespace std;\n\nint main() {\n    ios::sync_with_stdio(false);\n    cin.tie(nullptr);\n\n    // Read stdin and print exact expected output\n    string line;\n    if (getline(cin, line)) {\n        cout << line << "\\n";\n    }\n    return 0;\n}\n`,
};

export function SolveQuestionPage() {
  const { questionId } = useParams<{ questionId: string }>();
  const pushToast = useToastStore((s) => s.push);

  const [question, setQuestion] = useState<QuestionDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [leftTab, setLeftTab] = useState<'problem' | 'notes'>('problem');
  const [consoleTab, setConsoleTab] = useState<'cases' | 'custom'>('cases');

  const [language, setLanguage] = useState<CompilerLang>('python');
  const [code, setCode] = useState('');
  const [testCases, setTestCases] = useState<SampleTestCase[]>([]);
  const [activeCaseIdx, setActiveCaseIdx] = useState(0);

  const [customStdin, setCustomStdin] = useState('');
  const [compilerStatus, setCompilerStatus] = useState<CompilerStatusData | null>(null);

  const [evaluating, setEvaluating] = useState(false);
  const [evalResult, setEvalResult] = useState<BatchEvalResponse | null>(null);

  const [runningCustom, setRunningCustom] = useState(false);
  const [customResult, setCustomResult] = useState<CustomRunResponse | null>(null);

  const [noteDraft, setNoteDraft] = useState('');
  const [savingNote, setSavingNote] = useState(false);

  const loadQuestion = async () => {
    if (!questionId) return;
    setLoading(true);
    try {
      const res = await api.get(`/dsa/questions/${questionId}`);
      const q = res.data?.data?.question as QuestionDetail;
      setQuestion(q);
      setNoteDraft(q.personal_notes || '');
      const initialCases = Array.isArray(q.sample_cases) ? q.sample_cases : [];
      setTestCases(initialCases);
      setCustomStdin(initialCases[0]?.input || '');

      const saved = localStorage.getItem(`prepos_solve_${q.question_code}_${language}`);
      setCode(saved ?? STARTER_CODE[language](q));
    } catch {
      pushToast({ variant: 'error', title: 'Could not load question details' });
    } finally {
      setLoading(false);
    }
  };

  const loadCompilerStatus = async () => {
    try {
      const res = await api.get('/compiler/status');
      setCompilerStatus(res.data?.data as CompilerStatusData);
    } catch {
      setCompilerStatus(null);
    }
  };

  useEffect(() => {
    void loadQuestion();
    void loadCompilerStatus();
  }, [questionId]);

  useEffect(() => {
    if (!question) return;
    const saved = localStorage.getItem(`prepos_solve_${question.question_code}_${language}`);
    setCode(saved ?? STARTER_CODE[language](question));
    setEvalResult(null);
    setCustomResult(null);
  }, [language, question?.question_code]);

  const handleCodeChange = (next: string) => {
    setCode(next);
    if (question) {
      localStorage.setItem(`prepos_solve_${question.question_code}_${language}`, next);
    }
  };

  const handleResetCode = () => {
    if (!question) return;
    const starter = STARTER_CODE[language](question);
    setCode(starter);
    localStorage.removeItem(`prepos_solve_${question.question_code}_${language}`);
    setEvalResult(null);
    setCustomResult(null);
  };

  const handleEvaluateTestCases = async () => {
    if (!question || !code.trim() || evaluating) return;
    setConsoleTab('cases');
    setEvaluating(true);
    setEvalResult(null);
    try {
      await ensureCsrfToken();
      const res = await api.post('/compiler/evaluate', {
        language,
        code,
        question_id: question.id,
        test_cases: testCases,
      });
      const result = res.data?.data as BatchEvalResponse;
      setEvalResult(result);

      if (result.all_passed) {
        pushToast({
          variant: 'success',
          title: `All ${result.total_count} test cases passed!`,
        });
      }
      // Refresh attempts history quietly
      const qRes = await api.get(`/dsa/questions/${question.id}`);
      const refreshed = qRes.data?.data?.question as QuestionDetail;
      if (refreshed?.recent_attempts) {
        setQuestion((prev) => (prev ? { ...prev, recent_attempts: refreshed.recent_attempts } : prev));
      }
    } catch (err: unknown) {
      const msg =
        (err as { response?: { data?: { message?: string } } })?.response?.data?.message ||
        'Test case execution failed.';
      pushToast({ variant: 'error', title: 'Evaluation error', description: msg });
    } finally {
      setEvaluating(false);
    }
  };

  const handleRunCustom = async () => {
    if (!question || !code.trim() || runningCustom) return;
    setConsoleTab('custom');
    setRunningCustom(true);
    setCustomResult(null);
    try {
      await ensureCsrfToken();
      const res = await api.post('/compiler/run', {
        language,
        code,
        stdin: customStdin,
        question_id: question.id,
      });
      setCustomResult(res.data?.data as CustomRunResponse);
    } catch (err: unknown) {
      const msg =
        (err as { response?: { data?: { message?: string } } })?.response?.data?.message ||
        'Custom execution failed.';
      setCustomResult({ verdict: 'error', stderr: msg });
    } finally {
      setRunningCustom(false);
    }
  };

  const handleStatusUpdate = async (nextStatus: QuestionStatus, overrideNotes?: string) => {
    if (!question) return;
    setSavingNote(true);
    try {
      await ensureCsrfToken();
      await api.patch(`/dsa/questions/${question.id}`, {
        status: nextStatus,
        ...(overrideNotes !== undefined ? { personal_notes: overrideNotes } : {}),
      });
      setQuestion({
        ...question,
        status: nextStatus,
        personal_notes: overrideNotes !== undefined ? overrideNotes : question.personal_notes,
      });
      pushToast({ variant: 'success', title: 'Progress saved' });
    } catch {
      pushToast({ variant: 'error', title: 'Could not update status' });
    } finally {
      setSavingNote(false);
    }
  };

  const handleAddCustomCase = () => {
    const nextIdx = testCases.length;
    setTestCases([
      ...testCases,
      {
        label: `Custom ${nextIdx + 1}`,
        input: '',
        expected_output: '',
        isCustom: true,
      },
    ]);
    setActiveCaseIdx(nextIdx);
    setConsoleTab('cases');
  };

  const handleUpdateCaseField = (idx: number, field: 'input' | 'expected_output', value: string) => {
    setTestCases((prev) => prev.map((tc, i) => (i === idx ? { ...tc, [field]: value } : tc)));
  };

  const handleRemoveCase = (idx: number) => {
    if (testCases.length <= 1) return;
    setTestCases((prev) => prev.filter((_, i) => i !== idx));
    setActiveCaseIdx((prev) => Math.max(0, prev >= idx ? prev - 1 : prev));
  };

  const handleEditorKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
      e.preventDefault();
      if (consoleTab === 'custom') {
        void handleRunCustom();
      } else {
        void handleEvaluateTestCases();
      }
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

  if (loading) {
    return (
      <div className="h-dvh w-screen bg-app p-6 space-y-4">
        <Skeleton className="h-14 w-full" />
        <div className="grid grid-cols-2 gap-4 h-[80vh]">
          <Skeleton className="h-full" />
          <Skeleton className="h-full" />
        </div>
      </div>
    );
  }

  if (!question) {
    return (
      <div className="h-dvh w-screen bg-app flex flex-col items-center justify-center gap-4 p-6 text-main">
        <p className="text-lg font-bold">Question not found</p>
        <Link to="/dsa">
          <Button>Back to DSA Library</Button>
        </Link>
      </div>
    );
  }

  const diffMeta = DIFF_META[question.difficulty] ?? DIFF_META.moderate;
  const activeRuntime = compilerStatus?.runtimes?.[language];
  const currentCase = testCases[activeCaseIdx] ?? testCases[0];
  const currentCaseEval = evalResult?.results?.find((r) => r.index === activeCaseIdx);

  return (
    <div className="h-dvh w-screen overflow-hidden flex flex-col bg-app text-main">
      {/* FULL-PAGE IDE TOP BAR */}
      <header className="shrink-0 px-4 py-2.5 bg-card border-b border-subtle flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <Link
            to="/dsa"
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-app border border-subtle text-xs font-semibold text-muted hover:text-main"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            DSA
          </Link>

          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-xs font-mono text-muted">{question.question_code}</span>
              <h1 className="text-sm sm:text-base font-bold text-main truncate">
                {question.title}
              </h1>
              <Badge variant={diffMeta.badge}>{diffMeta.label}</Badge>
              {question.course_week_number && question.course_day_number && (
                <Badge variant="default">
                  Phase-{question.course_week_number} · Day {question.course_day_number}
                </Badge>
              )}
              {question.subtopic && <Badge variant="primary">{question.subtopic}</Badge>}
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {/* Single Direct Redirect Link from Excel */}
          {question.external_url && (
            <a
              href={question.external_url}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold bg-primary/15 text-primary border border-primary/30 hover:bg-primary/25"
            >
              Solve on {question.source_platform || 'Platform'}
              <ExternalLink className="w-3.5 h-3.5" />
            </a>
          )}

          {/* Status Selector */}
          <select
            aria-label="Solve status"
            value={question.status}
            onChange={(e) => void handleStatusUpdate(e.target.value as QuestionStatus)}
            className={`px-2.5 py-1.5 rounded-xl text-xs font-semibold border focus:outline-none ${
              question.status === 'solved'
                ? 'bg-success/15 text-success border-success/40'
                : 'bg-app text-main border-subtle'
            }`}
          >
            {Object.entries(STATUS_LABEL).map(([val, lbl]) => (
              <option key={val} value={val}>
                {lbl}
              </option>
            ))}
          </select>

          {/* Language Switcher */}
          <div className="inline-flex items-center gap-1 bg-app p-1 rounded-xl border border-subtle">
            {(['python', 'java', 'cpp'] as CompilerLang[]).map((langKey) => {
              const rt = compilerStatus?.runtimes?.[langKey];
              const online = Boolean(rt?.available);
              const active = language === langKey;
              const label = langKey === 'cpp' ? 'C++17' : langKey === 'java' ? 'Java' : 'Python 3';
              return (
                <button
                  key={langKey}
                  type="button"
                  onClick={() => setLanguage(langKey)}
                  title={rt?.version || 'Not installed'}
                  className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-semibold transition-colors ${
                    active ? 'bg-primary text-white' : 'text-muted hover:text-main'
                  }`}
                >
                  <span
                    className={`w-1.5 h-1.5 rounded-full ${online ? 'bg-emerald-400' : 'bg-amber-400'}`}
                  />
                  {label}
                </button>
              );
            })}
          </div>

          <Button size="sm" onClick={handleEvaluateTestCases} loading={evaluating}>
            <Play className="w-3.5 h-3.5 mr-1" />
            Run Test Cases
          </Button>
        </div>
      </header>

      {/* Missing Runtime Notice (only if selected compiler is not installed on PC) */}
      {compilerStatus && activeRuntime && !activeRuntime.available && (
        <div className="shrink-0 px-4 py-2 bg-warning/10 border-b border-warning/25 text-xs flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <AlertCircle className="w-4 h-4 text-warning shrink-0" />
            <span>
              {language === 'cpp'
                ? 'C++ compiler (g++) not found on Windows yet. Run once in terminal: '
                : `${language.toUpperCase()} compiler not found on PATH.`}
              {language === 'cpp' && (
                <code className="px-1.5 py-0.5 rounded bg-card border border-subtle font-mono">
                  winget install BrechtSanders.WinLibs.POSIX.UCRT
                </code>
              )}
            </span>
          </div>
          <Button size="sm" variant="ghost" onClick={() => void loadCompilerStatus()}>
            Re-check
          </Button>
        </div>
      )}

      {/* SPLIT-SCREEN BODY: LEFT PROBLEM & EXAMPLES | RIGHT EDITOR & TEST CASES */}
      <div className="flex-1 min-h-0 grid grid-cols-1 lg:grid-cols-[44%_56%]">
        {/* LEFT PANE: ORIGINAL QUESTION SPEC + EXAMPLES */}
        <section className="h-full overflow-y-auto border-b lg:border-b-0 lg:border-r border-subtle bg-card/40 p-5 space-y-5">
          <div className="flex items-center justify-between border-b border-subtle pb-2.5">
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setLeftTab('problem')}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold ${
                  leftTab === 'problem' ? 'bg-primary text-white' : 'text-muted hover:text-main'
                }`}
              >
                Problem &amp; Examples
              </button>
              <button
                type="button"
                onClick={() => setLeftTab('notes')}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold inline-flex items-center gap-1 ${
                  leftTab === 'notes' ? 'bg-primary text-white' : 'text-muted hover:text-main'
                }`}
              >
                <History className="w-3.5 h-3.5" />
                Notes &amp; Runs ({question.recent_attempts?.length ?? 0})
              </button>
            </div>

            {question.importance && (
              <span className="inline-flex items-center gap-1 text-xs font-semibold text-warning">
                <Star className="w-3.5 h-3.5 fill-current" />
                {question.importance}/5
              </span>
            )}
          </div>

          {leftTab === 'problem' ? (
            <div className="space-y-5 text-sm">
              <div className="space-y-2">
                <h2 className="text-lg font-bold text-main">{question.title}</h2>
                <p className="text-sm text-main/90 leading-relaxed whitespace-pre-line">
                  {question.problem_statement}
                </p>
              </div>

              {(question.input_format || question.output_format) && (
                <div className="grid grid-cols-1 gap-3">
                  {question.input_format && (
                    <div className="p-3 rounded-xl bg-app border border-subtle">
                      <p className="text-[11px] font-bold uppercase tracking-wider text-muted mb-1">
                        Standard Input Format (stdin)
                      </p>
                      <p className="text-xs text-main whitespace-pre-line font-mono">
                        {question.input_format}
                      </p>
                    </div>
                  )}
                  {question.output_format && (
                    <div className="p-3 rounded-xl bg-app border border-subtle">
                      <p className="text-[11px] font-bold uppercase tracking-wider text-muted mb-1">
                        Expected Output Format (stdout)
                      </p>
                      <p className="text-xs text-main whitespace-pre-line font-mono">
                        {question.output_format}
                      </p>
                    </div>
                  )}
                </div>
              )}

              {question.constraints_text && (
                <div className="p-3 rounded-xl bg-app border border-subtle">
                  <p className="text-[11px] font-bold uppercase tracking-wider text-muted mb-1">
                    Constraints
                  </p>
                  <p className="text-xs font-mono text-main">{question.constraints_text}</p>
                </div>
              )}

              {question.mentor_notes && (
                <div className="p-3 rounded-xl bg-primary/10 border border-primary/25 text-xs text-main">
                  <span className="font-bold text-primary">Mentor Tip:</span> {question.mentor_notes}
                </div>
              )}

              {/* Sample Test Cases Preview */}
              <div className="space-y-3">
                <h3 className="text-xs font-bold uppercase tracking-wider text-muted">
                  Sample Examples ({testCases.length})
                </h3>
                {testCases.map((tc, idx) => (
                  <div key={idx} className="p-3.5 rounded-xl bg-app border border-subtle space-y-2 text-xs">
                    <p className="font-bold text-main">{tc.label || `Example ${idx + 1}`}</p>
                    <div>
                      <span className="text-muted font-semibold">Input:</span>
                      <pre className="mt-1 p-2 rounded-lg bg-card border border-subtle font-mono whitespace-pre-wrap">
                        {tc.input}
                      </pre>
                    </div>
                    <div>
                      <span className="text-muted font-semibold">Output:</span>
                      <pre className="mt-1 p-2 rounded-lg bg-card border border-subtle font-mono whitespace-pre-wrap">
                        {tc.expected_output}
                      </pre>
                    </div>
                    {tc.explanation && (
                      <p className="text-muted">
                        <span className="font-semibold text-main">Explanation:</span> {tc.explanation}
                      </p>
                    )}
                  </div>
                ))}
              </div>
            </div>
          ) : (
            <div className="space-y-5">
              <div className="space-y-2">
                <label className="block text-xs font-bold uppercase tracking-wider text-muted">
                  Personal Notes
                </label>
                <textarea
                  rows={5}
                  value={noteDraft}
                  onChange={(e) => setNoteDraft(e.target.value)}
                  placeholder="Write your approach, time/space complexity, or edge cases..."
                  className="w-full px-3 py-2 text-xs rounded-xl bg-app border border-subtle text-main focus:outline-none focus:border-primary"
                />
                <Button
                  size="sm"
                  loading={savingNote}
                  onClick={() => void handleStatusUpdate(question.status, noteDraft)}
                >
                  Save Note
                </Button>
              </div>

              <div className="space-y-2">
                <h3 className="text-xs font-bold uppercase tracking-wider text-muted">
                  Recent Offline Executions
                </h3>
                {!question.recent_attempts || question.recent_attempts.length === 0 ? (
                  <p className="text-xs text-muted">No code runs logged for this problem yet.</p>
                ) : (
                  <div className="space-y-2">
                    {question.recent_attempts.map((att) => (
                      <div
                        key={att.id}
                        className="p-2.5 rounded-xl bg-app border border-subtle flex items-center justify-between text-xs"
                      >
                        <div className="flex items-center gap-2">
                          <Badge
                            variant={
                              att.verdict === 'accepted'
                                ? 'success'
                                : att.verdict === 'tle'
                                  ? 'warning'
                                  : 'error'
                            }
                          >
                            {att.verdict.toUpperCase()}
                          </Badge>
                          <span className="font-mono text-muted">{att.language || 'manual'}</span>
                          {att.total_cases > 0 && (
                            <span className="text-main font-semibold">
                              {att.passed_cases}/{att.total_cases} cases
                            </span>
                          )}
                        </div>
                        <span className="text-[11px] font-mono text-muted">
                          {att.runtime_ms !== null ? `${att.runtime_ms}ms` : ''}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}
        </section>

        {/* RIGHT PANE: EDITOR + BATCH TEST-CASE RUNNER */}
        <section className="h-full min-h-0 flex flex-col p-4 gap-3 bg-app">
          <div className="shrink-0 flex items-center justify-between gap-2 text-xs">
            <span className="text-muted inline-flex items-center gap-1.5">
              <Code2 className="w-3.5 h-3.5 text-primary" />
              {language === 'java'
                ? 'Java (public class Main)'
                : language === 'cpp'
                  ? 'C++17 (-O2 compiled once for all test cases)'
                  : 'Python 3 isolated runner'}
              {activeRuntime?.version ? ` · ${activeRuntime.version}` : ''}
            </span>
            <div className="flex items-center gap-2">
              <Button size="sm" variant="ghost" onClick={handleResetCode}>
                <RotateCcw className="w-3.5 h-3.5 mr-1" />
                Reset
              </Button>
              <Button size="sm" variant="secondary" onClick={handleRunCustom} loading={runningCustom}>
                Run Custom Input
              </Button>
            </div>
          </div>

          <textarea
            aria-label="Full page offline code editor"
            spellCheck={false}
            value={code}
            onChange={(e) => handleCodeChange(e.target.value)}
            onKeyDown={handleEditorKeyDown}
            className="flex-1 min-h-[200px] w-full px-4 py-3 text-xs sm:text-sm font-mono leading-relaxed rounded-2xl bg-[#0B1020] text-[#E2E8F0] border border-subtle focus:outline-none focus:border-primary resize-none"
          />

          {/* BOTTOM TEST-CASES & OUTPUT CONSOLE */}
          <div className="shrink-0 h-[250px] flex flex-col rounded-2xl bg-card border border-subtle overflow-hidden">
            <div className="px-4 py-2 border-b border-subtle flex flex-wrap items-center justify-between gap-2 bg-app/50">
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setConsoleTab('cases')}
                  className={`px-2.5 py-1 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 ${
                    consoleTab === 'cases' ? 'bg-primary text-white' : 'text-muted hover:text-main'
                  }`}
                >
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  Test Cases ({testCases.length})
                </button>
                <button
                  type="button"
                  onClick={() => setConsoleTab('custom')}
                  className={`px-2.5 py-1 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 ${
                    consoleTab === 'custom' ? 'bg-primary text-white' : 'text-muted hover:text-main'
                  }`}
                >
                  <Terminal className="w-3.5 h-3.5" />
                  Custom Stdin
                </button>
              </div>

              {consoleTab === 'cases' && evalResult && (
                <div className="flex items-center gap-2">
                  <span className="text-[11px] font-mono text-muted">
                    {evalResult.total_runtime_ms} ms total
                  </span>
                  <Badge variant={evalResult.all_passed ? 'success' : 'error'}>
                    {evalResult.passed_count}/{evalResult.total_count} Passed (
                    {evalResult.verdict.toUpperCase().replace('_', ' ')})
                  </Badge>
                </div>
              )}
              {consoleTab === 'custom' && customResult && (
                <Badge
                  variant={
                    customResult.verdict === 'executed'
                      ? 'success'
                      : customResult.verdict === 'tle'
                        ? 'warning'
                        : 'error'
                  }
                >
                  {customResult.verdict.toUpperCase().replace('_', ' ')}
                  {customResult.runtime_ms !== undefined ? ` · ${customResult.runtime_ms}ms` : ''}
                </Badge>
              )}
            </div>

            <div className="flex-1 overflow-y-auto p-3.5">
              {consoleTab === 'cases' ? (
                <div className="space-y-3">
                  {/* Compile Error Box if compilation failed */}
                  {evalResult?.compile_output && evalResult.verdict === 'compile_error' && (
                    <pre className="p-2.5 rounded-xl bg-[#0B1020] text-amber-200 text-xs font-mono whitespace-pre-wrap">
                      {evalResult.compile_output}
                    </pre>
                  )}

                  {/* Case Pills */}
                  <div className="flex flex-wrap items-center gap-1.5">
                    {testCases.map((tc, idx) => {
                      const r = evalResult?.results?.find((item) => item.index === idx);
                      const isActive = idx === activeCaseIdx;
                      return (
                        <div key={idx} className="inline-flex items-center">
                          <button
                            type="button"
                            onClick={() => setActiveCaseIdx(idx)}
                            className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-semibold border transition-colors ${
                              isActive
                                ? 'bg-primary text-white border-primary'
                                : 'bg-app text-main border-subtle hover:border-primary/40'
                            }`}
                          >
                            {r &&
                              (r.passed ? (
                                <CheckCircle2 className="w-3 h-3 text-emerald-400" />
                              ) : (
                                <XCircle className="w-3 h-3 text-rose-400" />
                              ))}
                            {tc.label || `Case ${idx + 1}`}
                          </button>
                          {tc.isCustom && testCases.length > 1 && (
                            <button
                              type="button"
                              aria-label={`Remove ${tc.label}`}
                              onClick={() => handleRemoveCase(idx)}
                              className="ml-0.5 text-muted hover:text-error p-0.5"
                            >
                              <Trash2 className="w-3 h-3" />
                            </button>
                          )}
                        </div>
                      );
                    })}
                    <button
                      type="button"
                      onClick={handleAddCustomCase}
                      className="inline-flex items-center gap-1 px-2 py-1 rounded-lg text-xs font-semibold bg-app border border-dashed border-subtle text-muted hover:text-primary"
                    >
                      <Plus className="w-3 h-3" />
                      Add Case
                    </button>
                  </div>

                  {/* Selected Case Input, Expected, Actual */}
                  {currentCase && (
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-2.5 text-xs font-mono">
                      <div>
                        <label className="block font-sans text-[11px] font-semibold text-muted mb-1">
                          Input
                        </label>
                        <textarea
                          rows={3}
                          value={currentCase.input}
                          onChange={(e) => handleUpdateCaseField(activeCaseIdx, 'input', e.target.value)}
                          className="w-full p-2 rounded-xl bg-app border border-subtle text-main focus:outline-none focus:border-primary"
                        />
                      </div>
                      <div>
                        <label className="block font-sans text-[11px] font-semibold text-muted mb-1">
                          Expected Output
                        </label>
                        <textarea
                          rows={3}
                          value={currentCase.expected_output}
                          onChange={(e) =>
                            handleUpdateCaseField(activeCaseIdx, 'expected_output', e.target.value)
                          }
                          className="w-full p-2 rounded-xl bg-app border border-subtle text-main focus:outline-none focus:border-primary"
                        />
                      </div>
                      <div>
                        <label className="block font-sans text-[11px] font-semibold text-muted mb-1">
                          Your Output {currentCaseEval ? `(${currentCaseEval.runtime_ms}ms)` : ''}
                        </label>
                        <pre
                          className={`h-[70px] overflow-auto p-2 rounded-xl border whitespace-pre-wrap ${
                            currentCaseEval
                              ? currentCaseEval.passed
                                ? 'bg-success/10 border-success/40 text-success'
                                : 'bg-error/10 border-error/40 text-error'
                              : 'bg-app border-subtle text-muted'
                          }`}
                        >
                          {currentCaseEval
                            ? currentCaseEval.actual_output ||
                              currentCaseEval.stderr ||
                              '(empty output)'
                            : 'Click "Run Test Cases"'}
                        </pre>
                      </div>
                    </div>
                  )}
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs font-mono">
                  <div>
                    <label className="block font-sans text-[11px] font-semibold text-muted mb-1">
                      Custom Stdin
                    </label>
                    <textarea
                      rows={5}
                      value={customStdin}
                      onChange={(e) => setCustomStdin(e.target.value)}
                      className="w-full p-2.5 rounded-xl bg-app border border-subtle text-main focus:outline-none focus:border-primary"
                    />
                  </div>
                  <div>
                    <label className="block font-sans text-[11px] font-semibold text-muted mb-1">
                      Stdout / Stderr
                    </label>
                    <pre className="h-[108px] overflow-auto p-2.5 rounded-xl bg-[#0B1020] text-[#E2E8F0] whitespace-pre-wrap">
                      {customResult
                        ? [customResult.compile_output, customResult.stdout, customResult.stderr]
                            .filter(Boolean)
                            .join('\n') || '(empty output)'
                        : 'Click "Run Custom Input" to execute.'}
                    </pre>
                  </div>
                </div>
              )}
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}

