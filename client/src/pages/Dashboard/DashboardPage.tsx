import { useEffect, useRef, useState } from 'react';
import {
  CheckCircle2,
  Circle,
  Plus,
  Target,
} from 'lucide-react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
} from 'recharts';
import { ThreeDPaper } from '../../shaders/3d-paper/ThreeDPaper';
import '../../shaders/threeui.css';
import { api } from '../../services/api';
import { useOfflineStore } from '../../store/offlineStore';
import { useToastStore } from '../../store/toastStore';
import { useCoinStore } from '../../store/coinStore';
import { useAuthStore } from '../../store/authStore';
import { useThemeStore } from '../../store/themeStore';
import type { DashboardData, TaskItem } from '../../types';
import { Card } from '../../components/common/Card';
import { Badge } from '../../components/common/Badge';
import { Button } from '../../components/common/Button';
import { Skeleton } from '../../components/common/Skeleton';
import { SmoothSelect } from '../../components/common/SmoothSelect';
import { MonthlyStreakGraph } from '../../components/common/StreakHeatmap';
import { EmptyState } from '../../components/common/EmptyState';
import { MiloMascot } from '../../components/auth/MiloMascot';
import { DashboardMetricCards } from '../../components/dashboard/DashboardMetricCards';
import { LeetCodeDifficultyRing } from '../../components/dashboard/LeetCodeDifficultyRing';
import { useCountUp, useMountAnimation } from '../../hooks/useCountUp';

const DASHBOARD_CACHE_KEY = 'prepos_dashboard_cache';

function DynamicCompletionRing({
  percentage,
  onBanner = false,
}: {
  percentage: number;
  onBanner?: boolean;
}) {
  const clamped = Math.max(0, Math.min(100, percentage));
  const [displayPct, setDisplayPct] = useState(0);
  const animPct = useCountUp(clamped, 850);

  useEffect(() => {
    let raf2 = 0;
    const raf1 = window.requestAnimationFrame(() => {
      raf2 = window.requestAnimationFrame(() => {
        setDisplayPct(clamped);
      });
    });
    return () => {
      window.cancelAnimationFrame(raf1);
      window.cancelAnimationFrame(raf2);
    };
  }, [clamped]);

  const size = 68;
  const strokeWidth = 6;
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  const offset = circumference * (1 - displayPct / 100);

  return (
    <div
      data-testid="today-completion-ring"
      data-pct={clamped}
      className="relative inline-flex items-center justify-center shrink-0"
      style={{ width: size, height: size }}
    >
      <svg width={size} height={size} className="-rotate-90" aria-hidden="true">
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke={onBanner ? 'rgba(255,255,255,0.28)' : 'currentColor'}
          strokeWidth={strokeWidth}
          className={onBanner ? '' : 'text-subtle'}
        />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke={onBanner ? '#FFFFFF' : '#3730A3'}
          strokeWidth={strokeWidth}
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={offset}
          style={{ transition: 'stroke-dashoffset 750ms cubic-bezier(0.22, 1, 0.36, 1)' }}
        />
      </svg>
      <span
        className={`absolute text-sm font-bold tabular-nums ${
          onBanner ? 'text-white' : 'text-[#3730A3] dark:text-[#818CF8]'
        }`}
      >
        {animPct}%
      </span>
    </div>
  );
}

export function DashboardPage() {
  const [data, setData] = useState<DashboardData | null>(null);
  const [loading, setLoading] = useState(true);
  const [newTaskTitle, setNewTaskTitle] = useState('');
  const [newTaskCategory, setNewTaskCategory] = useState<TaskItem['category']>('custom');
  const [submittingTask, setSubmittingTask] = useState(false);

  const { isOnline, enqueue } = useOfflineStore();
  const authUser = useAuthStore((s) => s.user);
  const resolvedTheme = useThemeStore((s) => s.resolved);
  const dashboardSectionRef = useRef<HTMLElement>(null);
  const miloReaction = useCoinStore((s) => s.miloMood);
  const pushToast = useToastStore((s) => s.push);
  const mounted = useMountAnimation();
  const animBannerStreak = useCountUp(data?.welcome.streak ?? 0, 750);
  const animBannerCompleted = useCountUp(data?.welcome.completed_tasks ?? 0, 750);

  const loadDashboard = async () => {
    setLoading(true);
    try {
      const res = await api.get('/dashboard');
      const payload = res.data?.data as DashboardData & {
        pos_coins?: Parameters<ReturnType<typeof useCoinStore.getState>['syncFromPayload']>[0];
      };
      setData(payload);
      useCoinStore.getState().syncFromPayload(payload?.pos_coins);
      localStorage.setItem(DASHBOARD_CACHE_KEY, JSON.stringify(payload));
    } catch {
      const cached = localStorage.getItem(DASHBOARD_CACHE_KEY);
      if (cached) {
        setData(JSON.parse(cached) as DashboardData);
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadDashboard();
  }, []);

  const syncCurrentMonthTodayCell = (
    currentMonth: DashboardData['charts']['current_month_streak'],
    todayDate: string,
    doneCount: number,
    totalCount: number
  ) => {
    if (!currentMonth) return currentMonth;
    const nextPct = totalCount > 0 ? Math.min(100, Math.round((doneCount / totalCount) * 100)) : 0;
    return {
      ...currentMonth,
      days: currentMonth.days.map((d) =>
        d.date === todayDate ? { ...d, completed: doneCount, total: totalCount, pct: nextPct } : d
      ),
    };
  };

  const handleToggleTask = async (taskId: number) => {
    if (!data) return;

    const optimisticTasks = data.today_checklist.map((t) =>
      t.id === taskId ? { ...t, is_completed: t.is_completed === 1 ? 0 : 1 } : t
    );
    const doneCount = optimisticTasks.filter((t) => t.is_completed === 1).length;
    const totalCount = optimisticTasks.length;
    const prevDoneCount = data.welcome.completed_tasks;
    const deltaDone = doneCount - prevDoneCount;
    const nextWeeklyCompleted = Math.max(0, (data.metrics.weekly_completed_tasks ?? prevDoneCount) + deltaDone);
    const weeklyPlanned = Math.max(1, data.metrics.weekly_planned_tasks ?? totalCount);
    const nextWeeklyRate = Math.min(100, Math.round((nextWeeklyCompleted / weeklyPlanned) * 100));

    setData({
      ...data,
      today_checklist: optimisticTasks,
      welcome: {
        ...data.welcome,
        completed_tasks: doneCount,
        today_completion_pct: totalCount ? Math.round((doneCount / totalCount) * 100) : 0,
      },
      metrics: {
        ...data.metrics,
        weekly_completed_tasks: nextWeeklyCompleted,
        weekly_completion_rate: nextWeeklyRate,
      },
      charts: {
        ...data.charts,
        current_month_streak: syncCurrentMonthTodayCell(
          data.charts.current_month_streak,
          data.welcome.date,
          doneCount,
          totalCount
        ),
      },
    });

    if (!isOnline) {
      enqueue('toggle_task', { taskId });
      const toggledItem = optimisticTasks.find((t) => t.id === taskId);
      useCoinStore.getState().triggerMiloMood(toggledItem?.is_completed === 1 ? 'cheering' : 'sad');
      pushToast({ variant: 'info', title: 'Saved offline', description: 'Will sync when reconnected.' });
      return;
    }

    try {
      const res = await api.patch(`/dashboard/tasks/${taskId}/toggle`);
      const posCoins = res.data?.data?.pos_coins;
      useCoinStore.getState().syncFromPayload(posCoins);
      if (!posCoins?.newly_awarded?.length) {
        const toggledItem = optimisticTasks.find((t) => t.id === taskId);
        useCoinStore.getState().triggerMiloMood(toggledItem?.is_completed === 1 ? 'cheering' : 'sad');
      }
    } catch {
      pushToast({ variant: 'error', title: 'Could not update task' });
      void loadDashboard();
    }
  };

  const handleAddTask = async (e: React.FormEvent) => {
    e.preventDefault();
    const title = newTaskTitle.trim();
    if (!title || !data) return;

    setSubmittingTask(true);
    if (!isOnline) {
      const tempTask: TaskItem = {
        id: Date.now(),
        title,
        category: newTaskCategory,
        due_date: data.welcome.date,
        is_completed: 0,
        completed_at: null,
        is_auto_generated: 0,
      };
      setData({ ...data, today_checklist: [...data.today_checklist, tempTask] });
      enqueue('add_task', { title, category: newTaskCategory, due_date: data.welcome.date });
      setNewTaskTitle('');
      setSubmittingTask(false);
      pushToast({ variant: 'info', title: 'Task queued offline' });
      return;
    }

    try {
      const res = await api.post('/dashboard/tasks', {
        title,
        category: newTaskCategory,
        due_date: data.welcome.date,
      });
      const created = res.data?.data?.task as TaskItem;
      const nextTasks = [...data.today_checklist, created];
      const doneCount = nextTasks.filter((t) => t.is_completed === 1).length;
      setData({
        ...data,
        today_checklist: nextTasks,
        welcome: {
          ...data.welcome,
          total_tasks: nextTasks.length,
          today_completion_pct: nextTasks.length
            ? Math.round((doneCount / nextTasks.length) * 100)
            : 0,
        },
        charts: {
          ...data.charts,
          current_month_streak: syncCurrentMonthTodayCell(
            data.charts.current_month_streak,
            data.welcome.date,
            doneCount,
            nextTasks.length
          ),
        },
      });
      setNewTaskTitle('');
      pushToast({ variant: 'success', title: 'Task added to today’s checklist' });
    } catch {
      pushToast({ variant: 'error', title: 'Failed to add task' });
    } finally {
      setSubmittingTask(false);
    }
  };

  if (loading) {
    return (
      <div className="space-y-6">
        <Skeleton className="h-28 w-full" />
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-4">
          {Array.from({ length: 6 }).map((_, i) => (
            <Skeleton key={i} className="h-28" />
          ))}
        </div>
      </div>
    );
  }

  if (!data) {
    return (
      <EmptyState
        icon={<Target className="w-6 h-6" />}
        title="Dashboard unavailable"
        description="Connect to the PrepOS API server to load your metrics and daily checklist."
        action={<Button onClick={() => void loadDashboard()}>Retry</Button>}
      />
    );
  }

  const handleScrollDown = () => {
    if (dashboardSectionRef.current) {
      dashboardSectionRef.current.scrollIntoView({ behavior: 'smooth', block: 'start' });
    } else if (typeof window !== 'undefined') {
      window.scrollBy({ top: window.innerHeight - 80, behavior: 'smooth' });
    }
  };

  return (
    <div className="space-y-5">
      {/* First Section: Full-bleed ThreeDPaper (Original) from ThreeUI */}
      <div
        data-testid="home-three-d-paper"
        className="shader-frame relative w-screen left-1/2 -translate-x-1/2 -mt-4 sm:-mt-5 h-[calc(100dvh-4rem)] min-h-[480px] overflow-hidden"
      >
        <ThreeDPaper variant="original" theme={resolvedTheme} />
        <button
          type="button"
          data-testid="home-scroll-down-btn"
          onClick={handleScrollDown}
          aria-label="Scroll down to dashboard"
          className="absolute bottom-4 left-1/2 -translate-x-1/2 z-20 flex flex-col items-center gap-1.5 group cursor-pointer focus:outline-none"
        >
          <span className="scroll-pill-jelly relative w-7 h-12 rounded-full border-2 border-indigo-950/65 dark:border-indigo-100/75 bg-transparent group-hover:bg-[#3730A3] group-hover:border-[#3730A3] dark:group-hover:bg-white dark:group-hover:border-white group-hover:shadow-lg group-hover:shadow-[#3730A3]/25 dark:group-hover:shadow-white/20 flex items-end justify-center p-1.5">
            <span className="w-2.5 h-2.5 rounded-full border-2 border-indigo-950/75 dark:border-indigo-100/85 group-hover:border-white group-hover:bg-white dark:group-hover:border-[#0b0f1e] dark:group-hover:bg-[#0b0f1e] transition-colors duration-200 animate-bounce" />
          </span>
          <span className="text-[11px] font-medium tracking-wider text-indigo-950/75 dark:text-indigo-100/80 group-hover:text-[#3730A3] dark:group-hover:text-white transition-colors">
            scroll
          </span>
        </button>
      </div>

      {/* Welcome Banner + 6 Metric Cards fitted cleanly to 100% screen */}
      <section
        ref={dashboardSectionRef}
        className="h-[calc(100dvh-5.25rem)] min-h-[560px] flex flex-col gap-4 scroll-mt-[4.75rem]"
      >
      {/* Welcome Banner: LeetCode-inspired Indigo-Violet Gradient + Geometric Graph Nodes Pattern */}
      <div
        data-testid="home-welcome-banner"
        className="relative overflow-hidden rounded-3xl p-4 sm:p-5 text-white shadow-xl border border-indigo-400/30 flex flex-col lg:flex-row lg:items-center justify-start gap-5 lg:gap-10"
        style={{
          background:
            'linear-gradient(135deg, #9333EA 0%, #5B21B6 24%, #4338CA 58%, #3730A3 78%, #6366F1 100%)',
        }}
      >
        {/* Decorative rotated diamond outlines & soft connected tree/graph nodes */}
        <svg
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 w-full h-full"
          viewBox="0 0 1100 220"
          preserveAspectRatio="xMaxYMid slice"
          fill="none"
        >
          <defs>
            <radialGradient id="preposNodeSphere" cx="35%" cy="30%" r="70%">
              <stop offset="0%" stopColor="#E0E7FF" stopOpacity="0.92" />
              <stop offset="55%" stopColor="#818CF8" stopOpacity="0.72" />
              <stop offset="100%" stopColor="#312E81" stopOpacity="0.65" />
            </radialGradient>
            <linearGradient id="preposDiamondStroke" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.28" />
              <stop offset="100%" stopColor="#312E81" stopOpacity="0.06" />
            </linearGradient>
          </defs>

          {/* Subtle rotated diamond layers */}
          <rect
            x="560"
            y="-120"
            width="360"
            height="360"
            rx="16"
            transform="rotate(45 740 60)"
            stroke="url(#preposDiamondStroke)"
            strokeWidth="22"
          />
          <rect
            x="640"
            y="-90"
            width="280"
            height="280"
            rx="14"
            transform="rotate(45 780 50)"
            stroke="url(#preposDiamondStroke)"
            strokeWidth="12"
          />
          <rect
            x="720"
            y="-50"
            width="220"
            height="220"
            rx="12"
            transform="rotate(45 830 60)"
            stroke="#C7D2FE"
            strokeOpacity="0.18"
            strokeWidth="3"
          />

          {/* Connected graph edges */}
          <g stroke="#312E81" strokeOpacity="0.38" strokeWidth="4">
            <line x1="765" y1="48" x2="670" y2="112" />
            <line x1="765" y1="48" x2="862" y2="96" />
            <line x1="670" y1="112" x2="725" y2="188" />
            <line x1="862" y1="96" x2="948" y2="42" />
            <line x1="862" y1="96" x2="958" y2="174" />
            <line x1="725" y1="188" x2="862" y2="96" />
          </g>

          {/* Soft 3D-shaded graph nodes */}
          <circle cx="765" cy="48" r="24" fill="url(#preposNodeSphere)" opacity="0.55" />
          <circle cx="670" cy="112" r="20" fill="url(#preposNodeSphere)" opacity="0.45" />
          <circle cx="862" cy="96" r="26" fill="url(#preposNodeSphere)" opacity="0.5" />
          <circle cx="725" cy="188" r="18" fill="url(#preposNodeSphere)" opacity="0.4" />
          <circle cx="948" cy="42" r="22" fill="url(#preposNodeSphere)" opacity="0.48" />
          <circle cx="958" cy="174" r="19" fill="url(#preposNodeSphere)" opacity="0.4" />
        </svg>

        {/* Left: Crisp Welcome Heading & Streak */}
        <div className="relative z-10 space-y-2">
          <div className="flex flex-wrap items-center gap-2.5">
            <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-white drop-shadow-sm">
              Welcome back, {authUser?.full_name || data.welcome.full_name}
            </h1>
            <span className="inline-flex items-center px-3 py-1 rounded-full bg-white text-[#3730A3] text-xs font-bold shadow-sm tabular-nums">
              {animBannerStreak}d streak
            </span>
          </div>
          <p className="text-sm font-medium text-indigo-100/95 tabular-nums">
            {data.welcome.date} · {animBannerCompleted} of{' '}
            {data.welcome.total_tasks} daily items completed
          </p>
        </div>

        {/* Right: Plain Today's Completion Ring + Current Month Streak Graph (no inner box backgrounds) */}
        <div className="relative z-10 flex flex-wrap items-center gap-6 sm:gap-8 lg:gap-10 shrink-0">
          <div className="flex items-center gap-3 shrink-0">
            <div className="text-right">
              <p className="text-xs font-medium text-indigo-100 drop-shadow-sm">Today’s Completion</p>
              <p className="text-xs font-bold text-white drop-shadow-sm tabular-nums">
                {animBannerCompleted}/{data.welcome.total_tasks} tasks
              </p>
            </div>
            <DynamicCompletionRing percentage={data.welcome.today_completion_pct} onBanner />
          </div>

          {data.charts.current_month_streak && (
            <MonthlyStreakGraph
              year={data.charts.current_month_streak.year}
              month={data.charts.current_month_streak.month}
              monthLabel={data.charts.current_month_streak.month_label}
              days={data.charts.current_month_streak.days}
              todayIso={data.welcome.date}
              onBanner
            />
          )}
        </div>

        {/* Right Edge: Smaller Slanting Milo peeking out from the right edge (around 20% tucked behind right wall) */}
        <div className="hidden sm:block absolute right-0 bottom-0 z-10 -rotate-12 origin-bottom-right translate-x-[34%] translate-y-2">
          <MiloMascot
            mood={
              miloReaction === 'cheering'
                ? 'cheering'
                : miloReaction === 'sad'
                  ? 'sad'
                  : 'greeting'
            }
            hoverWaveOnly
            peekRight
          />
        </div>
      </div>

      {/* 6 Rich Theme-Matched Metric Cards */}
      <DashboardMetricCards data={data} />
      </section>

      {/* Checklist + Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <Card glass className="lg:col-span-5 flex flex-col justify-between space-y-4">
          <div className="relative z-10">
            <div className="flex items-center justify-between mb-3">
              <h2 className="text-base font-semibold text-main">Today’s Preparation</h2>
              <Badge>{data.welcome.completed_tasks}/{data.welcome.total_tasks}</Badge>
            </div>

            <ul className="space-y-2">
              {data.today_checklist.map((task) => {
                const done = task.is_completed === 1;
                return (
                  <li key={task.id}>
                    <button
                      type="button"
                      onClick={() => void handleToggleTask(task.id)}
                      className="w-full flex items-center gap-3 p-2.5 rounded-xl bg-white/35 hover:bg-white/55 dark:bg-white/[0.04] dark:hover:bg-white/[0.08] border border-white/55 dark:border-white/10 text-left transition-colors"
                    >
                      {done ? (
                        <CheckCircle2 className="w-4 h-4 text-success shrink-0" />
                      ) : (
                        <Circle className="w-4 h-4 text-muted shrink-0" />
                      )}
                      <span className={`flex-1 text-sm ${done ? 'line-through text-muted' : 'text-main'}`}>
                        {task.title}
                      </span>
                      <Badge variant="default" className="uppercase text-[10px]">
                        {task.category}
                      </Badge>
                    </button>
                  </li>
                );
              })}
            </ul>
          </div>

          <form onSubmit={handleAddTask} className="relative z-10 pt-2 border-t border-white/45 dark:border-white/10 flex gap-2">
            <input
              type="text"
              value={newTaskTitle}
              onChange={(e) => setNewTaskTitle(e.target.value)}
              placeholder="Add custom preparation task..."
              className="flex-1 px-3 py-2 text-sm rounded-xl bg-white/40 dark:bg-white/[0.04] border border-white/60 dark:border-white/10 text-main placeholder:text-muted/60 focus:outline-none focus:border-primary"
            />
            <SmoothSelect
              ariaLabel="Task category"
              value={newTaskCategory}
              onChange={(val) => setNewTaskCategory(val as TaskItem['category'])}
              placement="top"
              buttonClassName="!py-2 !px-2.5 !text-xs min-w-[110px]"
              options={[
                { value: 'custom', label: 'Custom' },
                { value: 'dsa', label: 'DSA' },
                { value: 'cs', label: 'CS' },
                { value: 'revision', label: 'Revision' },
                { value: 'placement', label: 'Placement' },
              ]}
            />
            <Button type="submit" size="sm" loading={submittingTask} aria-label="Add task">
              <Plus className="w-4 h-4" />
            </Button>
          </form>
        </Card>

        <div className="lg:col-span-7 space-y-6">
          <Card glass>
            <h2 className="relative z-10 text-base font-semibold text-main mb-4">Weekly Activity (Study Hours & Solved)</h2>
            <div className="relative z-10 h-56">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={data.charts.weekly_activity}>
                  <CartesianGrid strokeDasharray="3 3" stroke="rgba(139,155,184,0.15)" />
                  <XAxis dataKey="label" stroke="#8B9BB8" fontSize={12} />
                  <YAxis stroke="#8B9BB8" fontSize={12} />
                  <Tooltip />
                  <Bar dataKey="study_hours" name="Study Hours" fill="#818CF8" radius={[6, 6, 0, 0]} />
                  <Bar dataKey="problems_solved" name="Problems Solved" fill="#3730A3" radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </Card>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <Card glass>
              <h2 className="relative z-10 text-base font-semibold text-main mb-3">DSA Progress</h2>
              <div className="relative z-10">
                <LeetCodeDifficultyRing
                  distribution={data.charts.difficulty_distribution}
                  totalSolved={data.metrics.total_dsa_solved}
                  totalQuestions={data.metrics.total_dsa_questions}
                  attempting={data.metrics.total_dsa_attempting ?? 0}
                />
              </div>
            </Card>

            <Card glass>
              <h2 className="relative z-10 text-base font-semibold text-main mb-3">Readiness Components</h2>
              <div className="relative z-10 space-y-2.5">
                {Object.entries(data.metrics.readiness_breakdown).map(([key, val]) => (
                  <div key={key} className="space-y-1">
                    <div className="flex justify-between text-xs">
                      <span className="capitalize text-muted">{key.replace('_', ' ')}</span>
                      <span className="font-medium text-main tabular-nums">{val}%</span>
                    </div>
                    <div className="h-2 rounded-full bg-[#3730A3]/15 overflow-hidden">
                      <div
                        className="h-full bg-[#3730A3] dark:bg-[#6366F1] rounded-full transition-all duration-700 ease-out"
                        style={{ width: `${mounted ? val : 0}%` }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            </Card>
          </div>
        </div>
      </div>
    </div>
  );
}

