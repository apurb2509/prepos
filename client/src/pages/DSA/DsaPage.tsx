import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  BookOpen,
  CalendarDays,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  ExternalLink,
  Filter,
  Flame,
  GraduationCap,
  Play,
  Search,
  Sparkles,
  Star,
  Upload,
} from 'lucide-react';
import { api, ensureCsrfToken } from '../../services/api';
import { useToastStore } from '../../store/toastStore';
import type {
  CourseDayItem,
  DsaCourseOverview,
  LibraryQuestion,
  QuestionDifficulty,
  QuestionStatus,
} from '../../types';
import { Badge } from '../../components/common/Badge';
import { Button } from '../../components/common/Button';
import { Card } from '../../components/common/Card';
import { EmptyState } from '../../components/common/EmptyState';
import { Skeleton } from '../../components/common/Skeleton';

type DsaTab = 'today' | 'roadmap' | 'library' | 'resources';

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

export function DsaPage() {
  const pushToast = useToastStore((s) => s.push);

  const [tab, setTab] = useState<DsaTab>('today');
  const [overview, setOverview] = useState<DsaCourseOverview | null>(null);
  const [loading, setLoading] = useState(true);
  const [starting, setStarting] = useState(false);

  const [selectedDay, setSelectedDay] = useState<number | null>(null);
  const [selectedWeek, setSelectedWeek] = useState<number | null>(null);
  const [editingNoteId, setEditingNoteId] = useState<number | null>(null);
  const [noteDraft, setNoteDraft] = useState('');
  const [updatingQuestionId, setUpdatingQuestionId] = useState<number | null>(null);

  // Library state
  const [libItems, setLibItems] = useState<LibraryQuestion[]>([]);
  const [libLoading, setLibLoading] = useState(false);
  const [libPage, setLibPage] = useState(1);
  const [libTotalPages, setLibTotalPages] = useState(1);
  const [libTotal, setLibTotal] = useState(0);
  const [libSearch, setLibSearch] = useState('');
  const [libDifficulty, setLibDifficulty] = useState('');
  const [libStatus, setLibStatus] = useState('');
  const [libWeek, setLibWeek] = useState('');

  const loadCourse = async (weekParam?: number | null, dayParam?: number | null) => {
    setLoading(true);
    try {
      const params: Record<string, number> = {};
      if (weekParam) params.week = weekParam;
      if (dayParam) params.day = dayParam;
      const res = await api.get('/dsa/course', { params });
      const data = res.data?.data as DsaCourseOverview;
      setOverview(data);
      setSelectedDay(data.journey.active_day_number);
      setSelectedWeek(data.journey.active_week_number);
    } catch {
      pushToast({ variant: 'error', title: 'Could not load 12-week DSA course' });
    } finally {
      setLoading(false);
    }
  };

  const loadLibrary = async (page = libPage) => {
    setLibLoading(true);
    try {
      const res = await api.get('/dsa/questions', {
        params: {
          page,
          limit: 15,
          search: libSearch || undefined,
          difficulty: libDifficulty || undefined,
          status: libStatus || undefined,
          week: libWeek || undefined,
        },
      });
      const payload = res.data?.data;
      setLibItems(payload?.items ?? []);
      setLibPage(payload?.page ?? 1);
      setLibTotalPages(payload?.total_pages ?? 1);
      setLibTotal(payload?.total ?? 0);
    } catch {
      pushToast({ variant: 'error', title: 'Failed to load question library' });
    } finally {
      setLibLoading(false);
    }
  };

  useEffect(() => {
    void loadCourse();
  }, []);

  useEffect(() => {
    if (tab === 'library') {
      void loadLibrary(1);
    }
  }, [tab, libDifficulty, libStatus, libWeek]);

  const handleStartJourney = async () => {
    setStarting(true);
    try {
      await ensureCsrfToken();
      const res = await api.post('/dsa/course/start');
      const data = res.data?.data as DsaCourseOverview;
      setOverview(data);
      setSelectedDay(data.journey.active_day_number);
      setSelectedWeek(data.journey.active_week_number);
      pushToast({
        variant: 'success',
        title: 'Day 1 started!',
        description: 'Your 12-week DSA journey begins today. Good luck!',
      });
    } catch {
      pushToast({ variant: 'error', title: 'Could not start journey' });
    } finally {
      setStarting(false);
    }
  };

  const handleStatusChange = async (
    questionId: number | null,
    nextStatus: QuestionStatus,
    notesOverride?: string
  ) => {
    if (!questionId) {
      pushToast({
        variant: 'info',
        title: 'Start your journey first',
        description: 'Click "Start 12-Week Journey" so Day 1 is tracked on your profile.',
      });
      return;
    }

    setUpdatingQuestionId(questionId);
    try {
      await ensureCsrfToken();
      await api.patch(`/dsa/questions/${questionId}`, {
        status: nextStatus,
        ...(notesOverride !== undefined ? { personal_notes: notesOverride } : {}),
      });
      pushToast({
        variant: 'success',
        title: nextStatus === 'solved' ? 'Marked solved!' : 'Progress saved',
      });
      await loadCourse(selectedWeek, selectedDay);
      if (tab === 'library') {
        await loadLibrary(libPage);
      }
    } catch {
      pushToast({ variant: 'error', title: 'Failed to update progress' });
    } finally {
      setUpdatingQuestionId(null);
      setEditingNoteId(null);
    }
  };

  if (loading && !overview) {
    return (
      <div className="space-y-6">
        <Skeleton className="h-36 w-full" />
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <Skeleton className="h-52" />
          <Skeleton className="h-52" />
          <Skeleton className="h-52" />
        </div>
      </div>
    );
  }

  if (!overview) {
    return (
      <EmptyState
        icon={<BookOpen className="w-8 h-8" />}
        title="DSA Curriculum unavailable"
        description="Upload your 12-week Excel planner in Question Planner to generate daily sets."
      />
    );
  }

  const { track, journey, active_day, weeks, active_week_days } = overview;

  return (
    <div className="space-y-6">
      {/* Top 12-Week Course Header & Journey Control */}
      <Card className="relative overflow-hidden border-primary/20">
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-5">
          <div className="space-y-2">
            <div className="flex flex-wrap items-center gap-2">
              <Badge variant="primary">
                <GraduationCap className="w-3.5 h-3.5 mr-1" />
                {track.total_weeks}-Week Course
              </Badge>
              <Badge variant="default">
                {track.total_days} Days · {track.total_questions} Questions
              </Badge>
              {journey.started && (
                <Badge variant="success">
                  <Flame className="w-3.5 h-3.5 mr-1" />
                  Day {journey.current_day_number} Active
                </Badge>
              )}
            </div>
            <h1 className="text-2xl font-bold text-main tracking-tight">{track.title}</h1>
            <p className="text-sm text-muted max-w-2xl">
              {journey.started
                ? `Started on ${journey.started_date}. Each day gives up to 3 topic-wise problems (1 Easy, 1 Medium, 1 Hard approximated per week).`
                : 'Topic-wise 12-week roadmap imported cleanly from your Excel sheet. Start whenever ready — that day becomes Day 1.'}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3 shrink-0">
            {!journey.started ? (
              <Button onClick={handleStartJourney} loading={starting}>
                <Play className="w-4 h-4 mr-1.5" />
                Start 12-Week Journey (Today = Day 1)
              </Button>
            ) : (
              <div className="flex items-center gap-4">
                <div className="text-right">
                  <p className="text-xs text-muted">Course Completion</p>
                  <p className="text-lg font-bold text-main">
                    {journey.counts.solved}/{journey.counts.total}{' '}
                    <span className="text-sm font-medium text-primary">({journey.progress_pct}%)</span>
                  </p>
                </div>
                <Button variant="secondary" size="sm" onClick={handleStartJourney} loading={starting}>
                  Restart from Day 1
                </Button>
              </div>
            )}

            <Link to="/planner">
              <Button variant="ghost" size="sm">
                <Upload className="w-4 h-4 mr-1.5" />
                Upload / Add Questions
              </Button>
            </Link>
          </div>
        </div>

        {journey.started && (
          <div className="mt-4 h-2 w-full rounded-full bg-app overflow-hidden">
            <div
              className="h-full bg-primary rounded-full transition-all duration-500"
              style={{ width: `${Math.max(2, journey.progress_pct)}%` }}
            />
          </div>
        )}
      </Card>

      {/* Module View Switcher */}
      <div className="flex flex-wrap items-center gap-2 border-b border-subtle pb-3">
        {[
          { id: 'today' as const, label: `Daily Engine (Day ${journey.active_day_number})`, icon: Sparkles },
          { id: 'roadmap' as const, label: '12-Week Topic Roadmap', icon: CalendarDays },
          { id: 'library' as const, label: 'Question Library', icon: Filter },
          { id: 'resources' as const, label: 'Pre-Requisites & Videos', icon: BookOpen },
        ].map(({ id, label, icon: Icon }) => (
          <button
            key={id}
            type="button"
            onClick={() => setTab(id)}
            className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-xl text-sm font-medium transition-colors ${
              tab === id
                ? 'bg-primary text-white shadow-sm'
                : 'bg-card border border-subtle text-muted hover:text-main'
            }`}
          >
            <Icon className="w-4 h-4" />
            {label}
          </button>
        ))}
      </div>

      {/* TAB 1: DAILY 3-QUESTION ENGINE */}
      {tab === 'today' && active_day && (
        <div className="space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <p className="text-xs font-semibold uppercase tracking-wider text-primary">
                {active_day.week_title}
              </p>
              <h2 className="text-xl font-bold text-main">
                Day {active_day.day_number} · {active_day.topic_focus}
              </h2>
            </div>

            <div className="flex items-center gap-2">
              <Button
                variant="secondary"
                size="sm"
                disabled={active_day.day_number <= 1 || loading}
                onClick={() => void loadCourse(null, active_day.day_number - 1)}
              >
                <ChevronLeft className="w-4 h-4 mr-1" />
                Prev Day
              </Button>
              {journey.started && active_day.day_number !== journey.current_day_number && (
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => void loadCourse(null, journey.current_day_number)}
                >
                  Jump to Today (Day {journey.current_day_number})
                </Button>
              )}
              <Button
                variant="secondary"
                size="sm"
                disabled={active_day.day_number >= track.total_days || loading}
                onClick={() => void loadCourse(null, active_day.day_number + 1)}
              >
                Next Day
                <ChevronRight className="w-4 h-4 ml-1" />
              </Button>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
            {active_day.items.map((item) => (
              <DailyQuestionCard
                key={item.id}
                item={item}
                busy={updatingQuestionId === item.question_id}
                editingNotes={editingNoteId === item.id}
                noteDraft={noteDraft}
                onStartEditNotes={() => {
                  setEditingNoteId(item.id);
                  setNoteDraft(item.personal_notes || '');
                }}
                onCancelEditNotes={() => setEditingNoteId(null)}
                onChangeNoteDraft={setNoteDraft}
                onSaveNotes={() =>
                  void handleStatusChange(
                    item.question_id,
                    item.status === 'not_started' ? 'attempted' : item.status,
                    noteDraft
                  )
                }
                onStatusChange={(nextStatus) => void handleStatusChange(item.question_id, nextStatus)}
              />
            ))}
          </div>

          {active_day.study_resources && active_day.study_resources.length > 0 && (
            <Card>
              <h3 className="text-sm font-semibold text-main mb-3 flex items-center gap-2">
                <BookOpen className="w-4 h-4 text-primary" />
                Week {active_day.week_number} Study Playlists & Guidance
              </h3>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                {active_day.study_resources.map((res, idx) => (
                  <div
                    key={idx}
                    className="p-3 rounded-xl bg-app border border-subtle flex items-start justify-between gap-3"
                  >
                    <div className="min-w-0">
                      <p className="text-xs font-medium text-main break-words">{res.label}</p>
                      {res.notes && <p className="text-xs text-muted mt-0.5">{res.notes}</p>}
                    </div>
                    {res.url && (
                      <a
                        href={res.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="shrink-0 text-primary hover:underline text-xs font-semibold inline-flex items-center gap-1"
                      >
                        Open
                        <ExternalLink className="w-3.5 h-3.5" />
                      </a>
                    )}
                  </div>
                ))}
              </div>
            </Card>
          )}
        </div>
      )}

      {/* TAB 2: 12-WEEK ROADMAP */}
      {tab === 'roadmap' && (
        <div className="space-y-4">
          <div className="flex flex-wrap gap-2">
            {weeks.map((w) => {
              const active = w.week_number === selectedWeek;
              return (
                <button
                  key={w.id}
                  type="button"
                  onClick={() => void loadCourse(w.week_number, selectedDay)}
                  className={`px-3 py-2 rounded-xl text-left border transition-colors ${
                    active
                      ? 'bg-primary text-white border-primary'
                      : 'bg-card text-main border-subtle hover:border-primary/50'
                  }`}
                >
                  <p className="text-xs font-bold">
                    Week {w.week_number} ({w.solved_count}/{w.question_count})
                  </p>
                  <p className={`text-[11px] truncate max-w-[160px] ${active ? 'text-white/85' : 'text-muted'}`}>
                    {w.topic_label}
                  </p>
                </button>
              );
            })}
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {active_week_days.map((day) => (
              <Card key={day.id} className="space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <h3 className="text-sm font-bold text-main">
                      Day {day.day_number} · {day.topic_focus}
                    </h3>
                    <p className="text-xs text-muted">Week {day.week_number}, Day {day.day_in_week}</p>
                  </div>
                  <Button
                    size="sm"
                    variant="ghost"
                    onClick={() => {
                      setTab('today');
                      void loadCourse(day.week_number, day.day_number);
                    }}
                  >
                    Open Day
                  </Button>
                </div>

                <div className="space-y-2">
                  {day.items.map((item) => {
                    const meta = DIFF_META[item.normalized_difficulty] ?? DIFF_META.moderate;
                    const solved = item.status === 'solved';
                    return (
                      <div
                        key={item.id}
                        className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl bg-app border border-subtle"
                      >
                        <div className="flex items-center gap-2 min-w-0">
                          <button
                            type="button"
                            onClick={() =>
                              void handleStatusChange(
                                item.question_id,
                                solved ? 'not_started' : 'solved'
                              )
                            }
                            aria-label={`Toggle solved for ${item.title}`}
                            className={`shrink-0 ${solved ? 'text-success' : 'text-muted hover:text-primary'}`}
                          >
                            <CheckCircle2 className="w-4 h-4" />
                          </button>
                          <a
                            href={item.external_url}
                            target="_blank"
                            rel="noopener noreferrer"
                            className={`text-xs font-medium truncate hover:underline ${
                              solved ? 'line-through text-muted' : 'text-main'
                            }`}
                          >
                            {item.title}
                          </a>
                        </div>
                        <Badge variant={meta.badge}>{meta.label}</Badge>
                      </div>
                    );
                  })}
                </div>
              </Card>
            ))}
          </div>
        </div>
      )}

      {/* TAB 3: QUESTION LIBRARY (SERVER-SIDE FILTER + PAGINATION) */}
      {tab === 'library' && (
        <Card className="space-y-4">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
            <div>
              <h2 className="text-lg font-bold text-main">DSA Question Library</h2>
              <p className="text-xs text-muted">
                {journey.started
                  ? `${libTotal} total questions synced to your profile (Week 1–12 + personal additions).`
                  : 'Start your 12-week journey first to populate and track all 251 course questions here.'}
              </p>
            </div>

            <div className="flex flex-wrap gap-2">
              <div className="relative">
                <Search className="w-3.5 h-3.5 text-muted absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  value={libSearch}
                  onChange={(e) => setLibSearch(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') void loadLibrary(1);
                  }}
                  placeholder="Search title or topic..."
                  className="pl-8 pr-3 py-1.5 text-xs rounded-xl bg-app border border-subtle text-main focus:outline-none focus:border-primary"
                />
              </div>

              <select
                value={libDifficulty}
                onChange={(e) => setLibDifficulty(e.target.value)}
                className="px-2.5 py-1.5 text-xs rounded-xl bg-app border border-subtle text-main"
              >
                <option value="">All Difficulties</option>
                <option value="easy">Easy</option>
                <option value="moderate">Medium</option>
                <option value="hard">Hard</option>
              </select>

              <select
                value={libStatus}
                onChange={(e) => setLibStatus(e.target.value)}
                className="px-2.5 py-1.5 text-xs rounded-xl bg-app border border-subtle text-main"
              >
                <option value="">All Statuses</option>
                <option value="not_started">Not Started</option>
                <option value="attempted">Attempted</option>
                <option value="solved">Solved</option>
                <option value="needs_revision">Needs Revision</option>
              </select>

              <select
                value={libWeek}
                onChange={(e) => setLibWeek(e.target.value)}
                className="px-2.5 py-1.5 text-xs rounded-xl bg-app border border-subtle text-main"
              >
                <option value="">All Weeks</option>
                {weeks.map((w) => (
                  <option key={w.week_number} value={String(w.week_number)}>
                    Week {w.week_number}
                  </option>
                ))}
              </select>

              <Button size="sm" variant="secondary" onClick={() => void loadLibrary(1)}>
                Apply
              </Button>
            </div>
          </div>

          {libLoading ? (
            <Skeleton className="h-64 w-full" />
          ) : libItems.length === 0 ? (
            <EmptyState
              icon={<Search className="w-8 h-8" />}
              title="No matching questions found"
              description={
                journey.started
                  ? 'Try clearing your filters or upload custom questions in Question Planner.'
                  : 'Click "Start 12-Week Journey" above to activate your question bank.'
              }
            />
          ) : (
            <>
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="border-b border-subtle text-muted">
                      <th className="py-2.5 px-2">Day / Code</th>
                      <th className="py-2.5 px-2">Question</th>
                      <th className="py-2.5 px-2">Topic</th>
                      <th className="py-2.5 px-2">Difficulty</th>
                      <th className="py-2.5 px-2">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-subtle">
                    {libItems.map((q) => {
                      const meta = DIFF_META[q.difficulty] ?? DIFF_META.moderate;
                      return (
                        <tr key={q.id} className="hover:bg-app/60">
                          <td className="py-2.5 px-2 whitespace-nowrap font-mono text-muted">
                            {q.course_day_number ? `Day ${q.course_day_number}` : q.question_code}
                          </td>
                          <td className="py-2.5 px-2">
                            {q.external_url ? (
                              <a
                                href={q.external_url}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="font-semibold text-main hover:text-primary inline-flex items-center gap-1"
                              >
                                {q.title}
                                <ExternalLink className="w-3 h-3 text-muted" />
                              </a>
                            ) : (
                              <span className="font-semibold text-main">{q.title}</span>
                            )}
                            <span className="ml-2 text-[11px] text-muted">
                              {q.source_platform}
                            </span>
                          </td>
                          <td className="py-2.5 px-2 text-muted">{q.topic_name || 'General'}</td>
                          <td className="py-2.5 px-2">
                            <Badge variant={meta.badge}>{meta.label}</Badge>
                          </td>
                          <td className="py-2.5 px-2">
                            <select
                              value={q.status}
                              disabled={updatingQuestionId === q.id}
                              onChange={(e) =>
                                void handleStatusChange(q.id, e.target.value as QuestionStatus)
                              }
                              className="px-2 py-1 rounded-lg bg-app border border-subtle text-main text-xs"
                            >
                              {Object.entries(STATUS_LABEL).map(([val, lbl]) => (
                                <option key={val} value={val}>
                                  {lbl}
                                </option>
                              ))}
                            </select>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>

              <div className="flex items-center justify-between pt-2 text-xs text-muted">
                <span>
                  Page {libPage} of {libTotalPages} ({libTotal} questions)
                </span>
                <div className="flex gap-2">
                  <Button
                    size="sm"
                    variant="secondary"
                    disabled={libPage <= 1}
                    onClick={() => void loadLibrary(libPage - 1)}
                  >
                    Previous
                  </Button>
                  <Button
                    size="sm"
                    variant="secondary"
                    disabled={libPage >= libTotalPages}
                    onClick={() => void loadLibrary(libPage + 1)}
                  >
                    Next
                  </Button>
                </div>
              </div>
            </>
          )}
        </Card>
      )}

      {/* TAB 4: PRE-REQUISITES & FREE LANGUAGE PLAYLISTS */}
      {tab === 'resources' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <Card className="space-y-3">
            <h2 className="text-base font-bold text-main">Language & Data Structure Pre-Requisites</h2>
            <div className="space-y-2 max-h-[420px] overflow-y-auto pr-1">
              {track.prerequisites.map((p, idx) => (
                <div
                  key={idx}
                  className="p-2.5 rounded-xl bg-app border border-subtle flex items-center justify-between gap-2 text-xs"
                >
                  <div className="min-w-0">
                    {p.url ? (
                      <a
                        href={p.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="font-semibold text-primary hover:underline break-all"
                      >
                        {p.title}
                      </a>
                    ) : (
                      <span className="text-main">{p.title}</span>
                    )}
                  </div>
                  {p.estimate && <Badge variant="default">{p.estimate}</Badge>}
                </div>
              ))}
            </div>
          </Card>

          <Card className="space-y-4">
            <h2 className="text-base font-bold text-main">Free Study Playlists (C++, Java, Python, JS)</h2>
            <div className="space-y-4 max-h-[420px] overflow-y-auto pr-1">
              {Object.entries(track.resources).map(([lang, items]) => (
                <div key={lang} className="space-y-1.5">
                  <h3 className="text-xs font-bold uppercase tracking-wider text-primary">{lang}</h3>
                  {items.map((r, i) => (
                    <a
                      key={i}
                      href={r.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="block p-2.5 rounded-xl bg-app border border-subtle hover:border-primary/40 text-xs"
                    >
                      <p className="font-medium text-main">{r.label}</p>
                      <p className="text-[11px] text-primary truncate mt-0.5">{r.url}</p>
                    </a>
                  ))}
                </div>
              ))}
            </div>
          </Card>
        </div>
      )}
    </div>
  );
}

interface DailyQuestionCardProps {
  item: CourseDayItem;
  busy: boolean;
  editingNotes: boolean;
  noteDraft: string;
  onStartEditNotes: () => void;
  onCancelEditNotes: () => void;
  onChangeNoteDraft: (value: string) => void;
  onSaveNotes: () => void;
  onStatusChange: (status: QuestionStatus) => void;
}

function DailyQuestionCard({
  item,
  busy,
  editingNotes,
  noteDraft,
  onStartEditNotes,
  onCancelEditNotes,
  onChangeNoteDraft,
  onSaveNotes,
  onStatusChange,
}: DailyQuestionCardProps) {
  const diffMeta = DIFF_META[item.normalized_difficulty] ?? DIFF_META.moderate;
  const isSolved = item.status === 'solved';

  return (
    <Card className={`flex flex-col justify-between gap-4 ${isSolved ? 'border-success/50' : ''}`}>
      <div className="space-y-3">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5">
            <Badge variant={diffMeta.badge}>{diffMeta.label}</Badge>
            <Badge variant="default">{item.source_platform}</Badge>
          </div>
          <span
            className="inline-flex items-center gap-0.5 text-warning text-xs font-semibold"
            title={`Mentor importance: ${item.importance}/5`}
          >
            <Star className="w-3.5 h-3.5 fill-current" />
            {item.importance}/5
          </span>
        </div>

        <div>
          <p className="text-[11px] font-semibold text-muted uppercase tracking-wide">
            Slot {item.slot_order} · {item.topic_name} ({item.original_difficulty})
          </p>
          <h3 className="text-base font-bold text-main mt-0.5 leading-snug">{item.title}</h3>
          {item.mentor_notes && (
            <p className="text-xs text-muted mt-1.5 bg-app px-2.5 py-1.5 rounded-lg border border-subtle">
              Tip: {item.mentor_notes}
            </p>
          )}
        </div>
      </div>

      <div className="space-y-3 pt-2 border-t border-subtle">
        <div className="flex items-center justify-between gap-2">
          <a
            href={item.external_url}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 text-xs font-bold text-primary hover:underline"
          >
            Solve on {item.source_platform}
            <ExternalLink className="w-3.5 h-3.5" />
          </a>

          <select
            aria-label={`Status for ${item.title}`}
            value={item.status}
            disabled={busy}
            onChange={(e) => onStatusChange(e.target.value as QuestionStatus)}
            className={`px-2.5 py-1 rounded-xl text-xs font-semibold border focus:outline-none ${
              isSolved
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
        </div>

        {editingNotes ? (
          <div className="space-y-2">
            <textarea
              rows={2}
              value={noteDraft}
              onChange={(e) => onChangeNoteDraft(e.target.value)}
              placeholder="Write your approach, edge cases, or time complexity..."
              className="w-full px-2.5 py-1.5 text-xs rounded-xl bg-app border border-subtle text-main focus:outline-none focus:border-primary"
            />
            <div className="flex justify-end gap-2">
              <Button size="sm" variant="ghost" onClick={onCancelEditNotes}>
                Cancel
              </Button>
              <Button size="sm" loading={busy} onClick={onSaveNotes}>
                Save Note
              </Button>
            </div>
          </div>
        ) : (
          <button
            type="button"
            onClick={onStartEditNotes}
            className="text-[11px] text-muted hover:text-primary font-medium"
          >
            {item.personal_notes ? `Note: ${item.personal_notes}` : '+ Add personal note'}
          </button>
        )}
      </div>
    </Card>
  );
}

