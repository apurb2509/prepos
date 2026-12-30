import { useEffect, useRef, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  AlertCircle,
  ArrowLeft,
  CheckCircle2,
  Code2,
  ExternalLink,
  GripHorizontal,
  GripVertical,
  History,
  Pause,
  Play,
  Plus,
  RotateCcw,
  Send,
  Sparkles,
  Star,
  Terminal,
  Timer,
  Trash2,
  XCircle,
} from 'lucide-react';
import { api, ensureCsrfToken } from '../../services/api';
import { useToastStore } from '../../store/toastStore';
import { useCoinStore } from '../../store/coinStore';
import { useNotificationStore } from '../../store/notificationStore';
import type { QuestionDifficulty, QuestionStatus } from '../../types';
import { SmoothSelect } from '../../components/common/SmoothSelect';
import { Badge } from '../../components/common/Badge';
import { Button } from '../../components/common/Button';
import { Skeleton } from '../../components/common/Skeleton';
import { QUESTION_STATUS_META, QUESTION_STATUS_OPTIONS } from '../../constants/dsaStatus';

type CompilerLang = 'python' | 'java' | 'cpp';

const LANG_OPTIONS: Array<{ key: CompilerLang; label: string }> = [
  { key: 'python', label: 'Python 3' },
  { key: 'java', label: 'Java' },
  { key: 'cpp', label: 'C++17' },
];

const AUTO_CLOSE_PAIRS: Record<string, string> = {
  '(': ')',
  '[': ']',
  '{': '}',
  '"': '"',
  "'": "'",
};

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

interface SubmitSolutionResponse {
  verdict: string;
  compile_output: string;
  passed_count: number;
  total_count: number;
  sample_total: number;
  hidden_passed: number;
  hidden_total: number;
  all_passed: boolean;
  total_runtime_ms: number;
  sample_results: CaseEvalResult[];
  first_failure_label: string | null;
  first_failure_verdict: string | null;
  question_status: QuestionStatus;
}

interface CustomRunResponse {
  verdict: string;
  stdout?: string;
  stderr?: string;
  compile_output?: string;
  runtime_ms?: number;
}

interface AttemptEntry {
  id: number;
  language: string | null;
  verdict: string;
  passed_cases: number;
  total_cases: number;
  runtime_ms: number | null;
  duration_seconds: number | null;
  timer_used: number | boolean;
  attempted_at: string;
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
  hidden_cases_count?: number;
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
  recent_attempts?: AttemptEntry[];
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

const STARTER_CODE: Record<CompilerLang, (q: QuestionDetail) => string> = {
  python: (q) =>
    `# ${q.question_code}: ${q.title} (${q.source_platform || 'Practice'})\n# Input format: ${(q.input_format || 'Read from stdin').replace(/\n/g, ' | ')}\nimport sys\n\ndef solve():\n    data = sys.stdin.read().strip().split()\n    if not data:\n        return\n    # Write your solution below and print the output\n    print(" ".join(data))\n\nif __name__ == "__main__":\n    solve()\n`,
  java: (q) =>
    `// ${q.question_code}: ${q.title}\n// Entry class MUST remain Main\nimport java.util.*;\n\npublic class Main {\n    public static void main(String[] args) {\n        Scanner sc = new Scanner(System.in);\n        // Read stdin and print exact expected output\n        if (sc.hasNextLine()) {\n            System.out.println(sc.nextLine());\n        }\n    }\n}\n`,
  cpp: (q) =>
    `// ${q.question_code}: ${q.title}\n#include <bits/stdc++.h>\nusing namespace std;\n\nint main() {\n    ios::sync_with_stdio(false);\n    cin.tie(nullptr);\n\n    // Read stdin and print exact expected output\n    string line;\n    if (getline(cin, line)) {\n        cout << line << "\\n";\n    }\n    return 0;\n}\n`,
};

function formatTimerClock(seconds: number): string {
  const hrs = Math.floor(seconds / 3600);
  const mins = Math.floor((seconds % 3600) / 60);
  const secs = seconds % 60;
  if (hrs > 0) {
    return `${hrs}:${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
  }
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

function formatAttemptDateTime(raw: string): string {
  if (!raw) return 'Just now';
  const normalized = raw.includes('T') ? raw : `${raw.replace(' ', 'T')}Z`;
  const dt = new Date(normalized);
  if (Number.isNaN(dt.getTime())) return raw;
  return dt.toLocaleString(undefined, {
    year: 'numeric',
    month: 'short',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  });
}

export function SolveQuestionPage() {
  const { questionId } = useParams<{ questionId: string }>();
  const pushToast = useToastStore((s) => s.push);

  const [question, setQuestion] = useState<QuestionDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [leftTab, setLeftTab] = useState<'problem' | 'notes'>('problem');
  const [consoleTab, setConsoleTab] = useState<'cases' | 'custom'>('cases');

  const [language, setLanguage] = useState<CompilerLang>('python');
  const [code, setCode] = useState('');
  const [autoComplete, setAutoComplete] = useState(false);

  const [testCases, setTestCases] = useState<SampleTestCase[]>([]);
  const [activeCaseIdx, setActiveCaseIdx] = useState(0);

  const [customStdin, setCustomStdin] = useState('');
  const [compilerStatus, setCompilerStatus] = useState<CompilerStatusData | null>(null);

  const [evaluating, setEvaluating] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [evalResult, setEvalResult] = useState<BatchEvalResponse | null>(null);
  const [submitResult, setSubmitResult] = useState<SubmitSolutionResponse | null>(null);

  const [runningCustom, setRunningCustom] = useState(false);
  const [customResult, setCustomResult] = useState<CustomRunResponse | null>(null);

  const [noteDraft, setNoteDraft] = useState('');
  const [savingNote, setSavingNote] = useState(false);

  // Attempt Timer State (per question)
  const [timerStarted, setTimerStarted] = useState(false);
  const [timerRunning, setTimerRunning] = useState(false);
  const [elapsedSeconds, setElapsedSeconds] = useState(0);

  // Draggable Resizing State
  const splitContainerRef = useRef<HTMLDivElement | null>(null);
  const rightPaneRef = useRef<HTMLDivElement | null>(null);
  const [leftPanePct, setLeftPanePct] = useState(44);
  const [consoleHeightPx, setConsoleHeightPx] = useState(255);
  const [draggingAxis, setDraggingAxis] = useState<'horizontal' | 'vertical' | null>(null);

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
    setTimerStarted(false);
    setTimerRunning(false);
    setElapsedSeconds(0);
    setSubmitResult(null);
    setEvalResult(null);
    void loadQuestion();
    void loadCompilerStatus();
  }, [questionId]);

  useEffect(() => {
    if (!timerRunning) return;
    const id = window.setInterval(() => {
      setElapsedSeconds((prev) => prev + 1);
    }, 1000);
    return () => window.clearInterval(id);
  }, [timerRunning]);

  useEffect(() => {
    if (!draggingAxis) return;
    const handleMove = (e: PointerEvent) => {
      if (draggingAxis === 'horizontal' && splitContainerRef.current) {
        const rect = splitContainerRef.current.getBoundingClientRect();
        if (rect.width > 0) {
          const pct = ((e.clientX - rect.left) / rect.width) * 100;
          setLeftPanePct(Math.max(25, Math.min(72, pct)));
        }
      } else if (draggingAxis === 'vertical' && rightPaneRef.current) {
        const rect = rightPaneRef.current.getBoundingClientRect();
        if (rect.height > 0) {
          const nextConsoleHeight = rect.bottom - e.clientY - 12;
          const maxConsole = Math.max(220, Math.floor(rect.height * 0.72));
          setConsoleHeightPx(Math.max(135, Math.min(maxConsole, nextConsoleHeight)));
        }
      }
    };
    const handleUp = () => setDraggingAxis(null);
    window.addEventListener('pointermove', handleMove);
    window.addEventListener('pointerup', handleUp);
    return () => {
      window.removeEventListener('pointermove', handleMove);
      window.removeEventListener('pointerup', handleUp);
    };
  }, [draggingAxis]);

  useEffect(() => {
    if (!question) return;
    const saved = localStorage.getItem(`prepos_solve_${question.question_code}_${language}`);
    setCode(saved ?? STARTER_CODE[language](question));
    setEvalResult(null);
    setSubmitResult(null);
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
    setSubmitResult(null);
    setCustomResult(null);
  };

  const refreshRecentAttempts = async (qId: number, fallbackStatus?: QuestionStatus) => {
    const qRes = await api.get(`/dsa/questions/${qId}`);
    const refreshed = qRes.data?.data?.question as QuestionDetail;
    if (refreshed) {
      setQuestion((prev) =>
        prev
          ? {
              ...prev,
              status: fallbackStatus ?? refreshed.status,
              recent_attempts: refreshed.recent_attempts,
            }
          : prev
      );
    }
  };

  const getTimerPayload = (): { duration_seconds?: number } => {
    if (timerStarted || timerRunning || elapsedSeconds > 0) {
      return { duration_seconds: elapsedSeconds };
    }
    return {};
  };

  const handleEvaluateTestCases = async () => {
    if (!question || !code.trim() || evaluating) return;
    setConsoleTab('cases');
    setEvaluating(true);
    setEvalResult(null);
    setSubmitResult(null);
    try {
      await ensureCsrfToken();
      const res = await api.post('/compiler/evaluate', {
        language,
        code,
        question_id: question.id,
        test_cases: testCases,
        ...getTimerPayload(),
      });
      const result = res.data?.data as BatchEvalResponse;
      setEvalResult(result);

      if (result.all_passed) {
        pushToast({
          variant: 'success',
          title: `All ${result.total_count} sample test cases passed!`,
        });
      }
      await refreshRecentAttempts(question.id);
    } catch (err: unknown) {
      const msg =
        (err as { response?: { data?: { message?: string } } })?.response?.data?.message ||
        'Test case execution failed.';
      pushToast({ variant: 'error', title: 'Evaluation error', description: msg });
    } finally {
      setEvaluating(false);
    }
  };

  const handleSubmitSolution = async () => {
    if (!question || !code.trim() || submitting) return;
    setConsoleTab('cases');
    setSubmitting(true);
    setSubmitResult(null);
    try {
      await ensureCsrfToken();
      const res = await api.post(`/dsa/questions/${question.id}/submit`, {
        language,
        code,
        ...getTimerPayload(),
      });
      const data = res.data?.data as SubmitSolutionResponse & {
        pos_coins?: Parameters<ReturnType<typeof useCoinStore.getState>['syncFromPayload']>[0];
      };
      useCoinStore.getState().syncFromPayload(data.pos_coins);
      setSubmitResult(data);
      setEvalResult({
        verdict: data.verdict,
        compile_output: data.compile_output,
        passed_count: data.passed_count,
        total_count: data.total_count,
        all_passed: data.all_passed,
        total_runtime_ms: data.total_runtime_ms,
        results: data.sample_results || [],
      });

      if (data.all_passed) {
        setTimerRunning(false);
        pushToast({
          variant: 'success',
          title: `Accepted! ${data.passed_count}/${data.total_count} cases passed.`,
          description: 'Marked Solved across your Daily Engine & DSA Arena.',
        });
      } else {
        pushToast({
          variant: 'error',
          title: `${data.passed_count}/${data.total_count} test cases passed`,
          description: data.first_failure_label
            ? `Failed at ${data.first_failure_label}`
            : 'Check sample outputs or compile errors.',
        });
      }
      await refreshRecentAttempts(question.id, data.question_status);
    } catch (err: unknown) {
      const msg =
        (err as { response?: { data?: { message?: string } } })?.response?.data?.message ||
        'Submission failed.';
      pushToast({ variant: 'error', title: 'Submission error', description: msg });
    } finally {
      setSubmitting(false);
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
        ...getTimerPayload(),
      });
      setCustomResult(res.data?.data as CustomRunResponse);
      await refreshRecentAttempts(question.id);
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
      const res = await api.patch(`/dsa/questions/${question.id}`, {
        status: nextStatus,
        ...(overrideNotes !== undefined ? { personal_notes: overrideNotes } : {}),
      });
      useCoinStore.getState().syncFromPayload(res.data?.data?.pos_coins);
      const unread = res.data?.data?.unread_notifications;
      if (typeof unread === 'number') {
        useNotificationStore.getState().setUnreadCount(unread);
      } else {
        void useNotificationStore.getState().fetchUnreadCount();
      }
      setQuestion({
        ...question,
        status: nextStatus,
        personal_notes: overrideNotes !== undefined ? overrideNotes : question.personal_notes,
      });
      pushToast({
        variant: nextStatus === 'skipped' ? 'warning' : 'success',
        title: nextStatus === 'skipped' ? 'Exercise skipped' : 'Progress saved',
        description:
          nextStatus === 'skipped'
            ? 'Marked skipped — a minimal POS Coin penalty may apply and is logged in Notifications.'
            : undefined,
      });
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

  const updateEditorTextWithCaret = (
    target: HTMLTextAreaElement,
    nextCode: string,
    nextCaretStart: number,
    nextCaretEnd = nextCaretStart
  ) => {
    handleCodeChange(nextCode);
    window.requestAnimationFrame(() => {
      target.selectionStart = nextCaretStart;
      target.selectionEnd = nextCaretEnd;
    });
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

    const target = e.currentTarget;
    const start = target.selectionStart;
    const end = target.selectionEnd;

    if (e.key === 'Tab') {
      e.preventDefault();
      const updated = code.slice(0, start) + '    ' + code.slice(end);
      updateEditorTextWithCaret(target, updated, start + 4);
      return;
    }

    if (!autoComplete) return;

    // 1. Auto-close brackets & quotes (wrapping selected text if any)
    if (e.key in AUTO_CLOSE_PAIRS) {
      const closing = AUTO_CLOSE_PAIRS[e.key];
      // Skip over closing quote if already right ahead and no selection
      if ((e.key === '"' || e.key === "'") && start === end && code[start] === e.key) {
        e.preventDefault();
        window.requestAnimationFrame(() => {
          target.selectionStart = start + 1;
          target.selectionEnd = start + 1;
        });
        return;
      }
      e.preventDefault();
      const selected = code.slice(start, end);
      const updated = code.slice(0, start) + e.key + selected + closing + code.slice(end);
      updateEditorTextWithCaret(target, updated, start + 1, start + 1 + selected.length);
      return;
    }

    // 2. Skip over closing bracket if next char already matches
    if ((e.key === ')' || e.key === ']' || e.key === '}') && start === end && code[start] === e.key) {
      e.preventDefault();
      window.requestAnimationFrame(() => {
        target.selectionStart = start + 1;
        target.selectionEnd = start + 1;
      });
      return;
    }

    // 3. Delete matching empty pair on Backspace
    if (e.key === 'Backspace' && start === end && start > 0) {
      const prevChar = code[start - 1];
      const nextChar = code[start];
      if (AUTO_CLOSE_PAIRS[prevChar] === nextChar) {
        e.preventDefault();
        const updated = code.slice(0, start - 1) + code.slice(start + 1);
        updateEditorTextWithCaret(target, updated, start - 1);
        return;
      }
    }

    // 4. Smart auto-indentation on Enter
    if (e.key === 'Enter') {
      e.preventDefault();
      const lineStart = code.lastIndexOf('\n', start - 1) + 1;
      const lineBefore = code.slice(lineStart, start);
      const indentMatch = lineBefore.match(/^[\t ]*/);
      const baseIndent = indentMatch ? indentMatch[0] : '';
      const trimmedBefore = lineBefore.trimEnd();
      const opensBlock = trimmedBefore.endsWith('{') || trimmedBefore.endsWith(':');
      const innerIndent = opensBlock ? baseIndent + '    ' : baseIndent;

      if (trimmedBefore.endsWith('{') && code[start] === '}') {
        const updated = code.slice(0, start) + '\n' + innerIndent + '\n' + baseIndent + code.slice(end);
        updateEditorTextWithCaret(target, updated, start + 1 + innerIndent.length);
      } else {
        const updated = code.slice(0, start) + '\n' + innerIndent + code.slice(end);
        updateEditorTextWithCaret(target, updated, start + 1 + innerIndent.length);
      }
    }
  };

  const toggleTimer = () => {
    setTimerStarted(true);
    setTimerRunning((prev) => !prev);
  };

  const resetTimer = () => {
    setTimerRunning(false);
    setTimerStarted(false);
    setElapsedSeconds(0);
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
          <Button>Back to DSA Arena</Button>
        </Link>
      </div>
    );
  }

  const diffMeta = DIFF_META[question.difficulty] ?? DIFF_META.moderate;
  const activeRuntime = compilerStatus?.runtimes?.[language];
  const activeLangIndex = LANG_OPTIONS.findIndex((o) => o.key === language);
  const currentCase = testCases[activeCaseIdx] ?? testCases[0];
  const currentCaseEval = evalResult?.results?.find((r) => r.index === activeCaseIdx);
  const totalWithHidden = (question.sample_cases?.length ?? 0) + (question.hidden_cases_count ?? 32);

  return (
    <div
      className={`h-dvh w-screen overflow-hidden flex flex-col bg-app text-main ${
        draggingAxis ? 'select-none' : ''
      }`}
    >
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

        <div className="flex flex-wrap items-center gap-2.5">
          {/* Attempt Timer Widget */}
          <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-xl bg-app border border-subtle text-xs">
            <Timer className={`w-3.5 h-3.5 ${timerRunning ? 'text-emerald-400 animate-pulse' : 'text-primary'}`} />
            <span className="font-mono font-semibold tabular-nums text-main min-w-[44px]">
              {formatTimerClock(elapsedSeconds)}
            </span>
            <button
              type="button"
              onClick={toggleTimer}
              className={`px-2 py-0.5 rounded-lg font-semibold transition-colors ${
                timerRunning
                  ? 'bg-warning/20 text-warning hover:bg-warning/30'
                  : 'bg-[#3730A3] hover:bg-[#312E81] active:bg-[#1E1B4B] text-white'
              }`}
            >
              {timerRunning ? (
                <span className="inline-flex items-center gap-1">
                  <Pause className="w-3 h-3" /> Pause
                </span>
              ) : timerStarted ? (
                'Resume'
              ) : (
                'Start Timer'
              )}
            </button>
            {timerStarted && (
              <button
                type="button"
                aria-label="Reset Timer"
                onClick={resetTimer}
                className="p-0.5 text-muted hover:text-main"
              >
                <RotateCcw className="w-3 h-3" />
              </button>
            )}
          </div>

          {/* Single Direct Redirect Link from Excel */}
          {question.external_url && (
            <a
              href={question.external_url}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold bg-[#3730A3] hover:bg-[#312E81] active:bg-[#1E1B4B] text-white transition-colors"
            >
              Solve on {question.source_platform || 'Platform'}
              <ExternalLink className="w-3.5 h-3.5" />
            </a>
          )}

          {/* Status Selector */}
          <SmoothSelect
            ariaLabel="Solve status"
            value={question.status}
            onChange={(val) => void handleStatusUpdate(val as QuestionStatus)}
            buttonClassName={`!py-1.5 !px-2.5 !text-xs font-semibold min-w-[140px] ${
              QUESTION_STATUS_META[question.status]?.buttonClass || ''
            }`}
            options={QUESTION_STATUS_OPTIONS}
          />

          {/* Smooth Extended Tab-Pill Language Guide */}
          <div
            role="tablist"
            aria-label="Compiler language switcher"
            className="relative grid grid-cols-3 min-w-[270px] sm:min-w-[310px] p-1 rounded-xl bg-app border border-subtle overflow-hidden"
          >
            <div
              aria-hidden="true"
              className="absolute top-1 bottom-1 left-1 w-[calc((100%-0.5rem)/3)] rounded-lg bg-[#3730A3] shadow-sm transition-transform duration-300 ease-out"
              style={{ transform: `translateX(${Math.max(0, activeLangIndex) * 100}%)` }}
            />
            {LANG_OPTIONS.map((opt) => {
              const rt = compilerStatus?.runtimes?.[opt.key];
              const online = Boolean(rt?.available);
              const active = language === opt.key;
              return (
                <button
                  key={opt.key}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setLanguage(opt.key)}
                  title={rt?.version || 'Not installed'}
                  className={`relative z-10 inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors duration-200 ${
                    active ? 'text-white' : 'text-muted hover:text-main'
                  }`}
                >
                  <span
                    className={`w-1.5 h-1.5 rounded-full transition-colors ${
                      online ? 'bg-emerald-400' : 'bg-amber-400'
                    }`}
                  />
                  {opt.label}
                </button>
              );
            })}
          </div>

          <Button size="sm" variant="secondary" onClick={handleEvaluateTestCases} loading={evaluating}>
            <Play className="w-3.5 h-3.5 mr-1" />
            Run Samples
          </Button>
          <Button size="sm" onClick={handleSubmitSolution} loading={submitting}>
            <Send className="w-3.5 h-3.5 mr-1" />
            Submit ({totalWithHidden} Cases)
          </Button>
        </div>
      </header>

      {/* Missing Runtime Notice */}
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

      {/* SPLIT-SCREEN BODY WITH DRAGGABLE HORIZONTAL SPLITTER */}
      <div
        ref={splitContainerRef}
        className="flex-1 min-h-0 flex flex-col lg:flex-row"
      >
        {/* LEFT PANE: ORIGINAL QUESTION SPEC + EXAMPLES (DRAGGABLE WIDTH ON DESKTOP) */}
        <section
          style={{ ['--left-pane-width' as string]: `${leftPanePct}%` }}
          className="h-full lg:w-[var(--left-pane-width)] lg:shrink-0 overflow-y-auto border-b lg:border-b-0 border-subtle bg-card/40 p-5 space-y-5"
        >
          <div className="flex items-center justify-between border-b border-subtle pb-2.5">
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setLeftTab('problem')}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
                  leftTab === 'problem' ? 'bg-[#3730A3] hover:bg-[#312E81] active:bg-[#1E1B4B] text-white' : 'text-muted hover:text-main'
                }`}
              >
                Problem &amp; Examples
              </button>
              <button
                type="button"
                onClick={() => setLeftTab('notes')}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold inline-flex items-center gap-1 transition-colors ${
                  leftTab === 'notes' ? 'bg-[#3730A3] hover:bg-[#312E81] active:bg-[#1E1B4B] text-white' : 'text-muted hover:text-main'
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
                <div className="flex items-center justify-between">
                  <h3 className="text-xs font-bold uppercase tracking-wider text-muted">
                    Sample Examples ({testCases.length})
                  </h3>
                  <span className="text-[11px] text-muted">
                    + {question.hidden_cases_count ?? 32} hidden suite cases on Submit
                  </span>
                </div>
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

              <div className="space-y-2.5">
                <h3 className="text-xs font-bold uppercase tracking-wider text-muted">
                  Your Execution &amp; Submission History
                </h3>
                {!question.recent_attempts || question.recent_attempts.length === 0 ? (
                  <p className="text-xs text-muted">No runs logged for this problem yet.</p>
                ) : (
                  <div className="space-y-2">
                    {question.recent_attempts.map((att) => (
                      <div
                        key={att.id}
                        className="p-3 rounded-xl bg-app border border-subtle flex flex-col gap-1.5 text-xs"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="flex flex-wrap items-center gap-2">
                            <Badge
                              variant={
                                att.verdict === 'accepted'
                                  ? 'success'
                                  : att.verdict === 'tle'
                                    ? 'warning'
                                    : att.verdict === 'manual'
                                      ? 'default'
                                      : 'error'
                              }
                            >
                              {att.verdict.toUpperCase().replace('_', ' ')}
                            </Badge>
                            <span className="font-mono text-muted">{att.language || 'manual'}</span>
                            {att.total_cases > 0 ? (
                              <span className="text-main font-semibold">
                                {att.passed_cases}/{att.total_cases} cases passed
                              </span>
                            ) : (
                              <span className="text-muted">Custom / Status entry</span>
                            )}
                          </div>
                          {att.runtime_ms !== null && (
                            <span className="text-[11px] font-mono text-muted">
                              {att.runtime_ms} ms
                            </span>
                          )}
                        </div>
                        <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-muted">
                          <span>{formatAttemptDateTime(att.attempted_at)}</span>
                          <span className="font-mono">
                            {Number(att.timer_used) === 1 || att.duration_seconds !== null
                              ? `Timer: ${formatTimerClock(Number(att.duration_seconds ?? 0))}`
                              : 'Timer: Not started'}
                          </span>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}
        </section>

        {/* HORIZONTAL DRAGGABLE SPLITTER (Drag right/left to resize Problem & Examples) */}
        <div
          role="separator"
          aria-orientation="vertical"
          aria-label="Resize problem panel"
          data-testid="split-horizontal"
          onPointerDown={() => setDraggingAxis('horizontal')}
          className={`hidden lg:flex items-center justify-center w-2 shrink-0 cursor-col-resize border-r border-subtle transition-colors ${
            draggingAxis === 'horizontal' ? 'bg-primary/40' : 'bg-card/60 hover:bg-primary/25'
          }`}
          title="Drag left or right to resize Problem & Examples pane"
        >
          <GripVertical className="w-3.5 h-3.5 text-muted" />
        </div>

        {/* RIGHT PANE: EDITOR + VERTICAL SPLITTER + TEST CASES CONSOLE */}
        <section
          ref={rightPaneRef}
          className="flex-1 min-w-0 h-full min-h-0 flex flex-col p-3.5 gap-2 bg-app"
        >
          <div className="shrink-0 flex flex-wrap items-center justify-between gap-2 text-xs">
            <span className="text-muted inline-flex items-center gap-1.5">
              <Code2 className="w-3.5 h-3.5 text-primary" />
              {language === 'java'
                ? 'Java (public class Main)'
                : language === 'cpp'
                  ? 'C++17 (compiled once for all test cases)'
                  : 'Python 3 isolated runner'}
              {activeRuntime?.version ? ` · ${activeRuntime.version}` : ''}
            </span>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                aria-pressed={autoComplete}
                onClick={() => setAutoComplete((v) => !v)}
                className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border text-xs font-semibold transition-colors ${
                  autoComplete
                    ? 'bg-[#3730A3] hover:bg-[#312E81] active:bg-[#1E1B4B] text-white border-[#3730A3]'
                    : 'bg-card text-muted border-subtle hover:text-main'
                }`}
              >
                <Sparkles className="w-3.5 h-3.5" />
                Auto-Complete: {autoComplete ? 'On' : 'Off'}
              </button>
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
            className="flex-1 min-h-[120px] w-full px-4 py-3 text-xs sm:text-sm font-mono leading-relaxed rounded-2xl bg-[#0B1020] text-[#E2E8F0] border border-subtle focus:outline-none focus:border-primary resize-none"
          />

          {/* VERTICAL DRAGGABLE SPLITTER (Drag up/down between Code Editor and Test Cases Console) */}
          <div
            role="separator"
            aria-orientation="horizontal"
            aria-label="Resize code editor and test cases height"
            data-testid="split-vertical"
            onPointerDown={() => setDraggingAxis('vertical')}
            className={`shrink-0 h-2.5 w-full rounded-full flex items-center justify-center cursor-row-resize transition-colors ${
              draggingAxis === 'vertical' ? 'bg-primary/40' : 'bg-card hover:bg-primary/20 border border-subtle/60'
            }`}
            title="Drag up or down to resize Code Editor and Test Cases box"
          >
            <GripHorizontal className="w-4 h-3.5 text-muted" />
          </div>

          {/* BOTTOM TEST-CASES & OUTPUT CONSOLE (DRAGGABLE HEIGHT) */}
          <div
            style={{ height: `${consoleHeightPx}px` }}
            className="shrink-0 flex flex-col rounded-2xl bg-card border border-subtle overflow-hidden"
          >
            <div className="px-4 py-2 border-b border-subtle flex flex-wrap items-center justify-between gap-2 bg-app/50">
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setConsoleTab('cases')}
                  className={`px-2.5 py-1 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 transition-colors ${
                    consoleTab === 'cases' ? 'bg-[#3730A3] hover:bg-[#312E81] active:bg-[#1E1B4B] text-white' : 'text-muted hover:text-main'
                  }`}
                >
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  Test Cases ({testCases.length})
                </button>
                <button
                  type="button"
                  onClick={() => setConsoleTab('custom')}
                  className={`px-2.5 py-1 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 transition-colors ${
                    consoleTab === 'custom' ? 'bg-[#3730A3] hover:bg-[#312E81] active:bg-[#1E1B4B] text-white' : 'text-muted hover:text-main'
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
                  {/* Submission Summary Banner */}
                  {submitResult && (
                    <div
                      className={`p-2.5 rounded-xl border text-xs flex flex-wrap items-center justify-between gap-2 ${
                        submitResult.all_passed
                          ? 'bg-success/10 border-success/40 text-success'
                          : 'bg-error/10 border-error/40 text-error'
                      }`}
                    >
                      <span className="font-semibold">
                        {submitResult.all_passed
                          ? `Accepted · All ${submitResult.passed_count}/${submitResult.total_count} test cases passed!`
                          : `Submission Verdict: ${submitResult.passed_count}/${submitResult.total_count} passed${
                              submitResult.first_failure_label ? ` (Stopped/Failed at ${submitResult.first_failure_label})` : ''
                            }`}
                      </span>
                      <span className="font-mono">
                        Samples: {submitResult.sample_results.filter((r) => r.passed).length}/{submitResult.sample_total} · Hidden:{' '}
                        {submitResult.hidden_passed}/{submitResult.hidden_total}
                      </span>
                    </div>
                  )}

                  {/* Compile Error Box */}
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
                                ? 'bg-[#3730A3] hover:bg-[#312E81] active:bg-[#1E1B4B] text-white border-[#3730A3]'
                                : 'bg-app text-main border-subtle hover:border-[#3730A3]/50'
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
                            : 'Click "Run Samples" or "Submit"'}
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
