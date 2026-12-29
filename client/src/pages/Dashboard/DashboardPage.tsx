import { useEffect, useState } from 'react';
import {
  CheckCircle2,
  Circle,
  Clock,
  Code2,
  Flame,
  Plus,
  Target,
  TrendingUp,
  ClipboardCheck,
} from 'lucide-react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  PieChart,
  Pie,
  Cell,
} from 'recharts';
import { api } from '../../services/api';
import { useOfflineStore } from '../../store/offlineStore';
import { useToastStore } from '../../store/toastStore';
import type { DashboardData, TaskItem } from '../../types';
import { Card } from '../../components/common/Card';
import { Badge } from '../../components/common/Badge';
import { Button } from '../../components/common/Button';
import { Skeleton } from '../../components/common/Skeleton';
import { SmoothSelect } from '../../components/common/SmoothSelect';
import { MonthlyStreakGraph } from '../../components/common/StreakHeatmap';
import { EmptyState } from '../../components/common/EmptyState';

const DASHBOARD_CACHE_KEY = 'prepos_dashboard_cache';
const DIFFICULTY_COLORS = ['#22C55E', '#F59E0B', '#EF4444'];

function DynamicCompletionRing({ percentage }: { percentage: number }) {
  const clamped = Math.max(0, Math.min(100, percentage));
  const [displayPct, setDisplayPct] = useState(0);

  useEffect(() => {
    const id = window.requestAnimationFrame(() => {
      setDisplayPct(clamped);
    });
    return () => window.cancelAnimationFrame(id);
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
          stroke="currentColor"
          strokeWidth={strokeWidth}
          className="text-subtle"
        />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke="#3730A3"
          strokeWidth={strokeWidth}
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={offset}
          style={{ transition: 'stroke-dashoffset 750ms cubic-bezier(0.22, 1, 0.36, 1)' }}
        />
      </svg>
      <span className="absolute text-sm font-bold text-[#3730A3] dark:text-[#818CF8] tabular-nums">
        {clamped}%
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
  const pushToast = useToastStore((s) => s.push);

  const loadDashboard = async () => {
    setLoading(true);
    try {
      const res = await api.get('/dashboard');
      const payload = res.data?.data as DashboardData;
      setData(payload);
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
    setData({
      ...data,
      today_checklist: optimisticTasks,
      welcome: {
        ...data.welcome,
        completed_tasks: doneCount,
        today_completion_pct: totalCount ? Math.round((doneCount / totalCount) * 100) : 0,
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
      pushToast({ variant: 'info', title: 'Saved offline', description: 'Will sync when reconnected.' });
      return;
    }

    try {
      await api.patch(`/dashboard/tasks/${taskId}/toggle`);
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

  const metricCards = [
    {
      label: 'DSA Problems Solved',
      value: `${data.metrics.total_dsa_solved}`,
      sub: `of ${data.metrics.total_dsa_questions} tracked`,
      icon: Code2,
    },
    {
      label: 'Total Study Hours',
      value: `${data.metrics.total_study_hours}h`,
      sub: 'Recorded study sessions',
      icon: Clock,
    },
    {
      label: 'Current DSA Streak',
      value: `${data.metrics.current_dsa_streak}d`,
      sub: 'Consecutive accepted days',
      icon: Flame,
    },
    {
      label: 'Upcoming Exam',
      value: data.metrics.upcoming_exam ? `#${data.metrics.upcoming_exam.exam_number}` : 'None',
      sub: data.metrics.upcoming_exam
        ? `Due ${data.metrics.upcoming_exam.cycle_end_date}`
        : '3-day cycle pending',
      icon: ClipboardCheck,
    },
    {
      label: 'Weekly Completion',
      value: `${data.metrics.weekly_completion_rate}%`,
      sub: '7-day task adherence',
      icon: TrendingUp,
    },
    {
      label: 'Placement Readiness',
      value: `${data.metrics.placement_readiness_score}%`,
      sub: 'Weighted composite score',
      icon: Target,
    },
  ];

  return (
    <div className="space-y-6">
      {/* Welcome Banner: Fresh Dynamic Completion Ring + Current Month Streak Graph */}
      <Card className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <h1 className="text-xl font-bold text-main">
              Welcome back, {data.welcome.full_name}
            </h1>
            <Badge variant="primary">{data.welcome.streak}d streak</Badge>
          </div>
          <p className="text-sm text-muted">
            {data.welcome.date} ({data.welcome.timezone}) · {data.welcome.completed_tasks} of{' '}
            {data.welcome.total_tasks} daily items completed
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-4">
          <div className="flex items-center gap-3">
            <div className="text-right">
              <p className="text-xs text-muted">Today’s Completion</p>
              <p className="text-xs font-semibold text-main">
                {data.welcome.completed_tasks}/{data.welcome.total_tasks} tasks
              </p>
            </div>
            <DynamicCompletionRing percentage={data.welcome.today_completion_pct} />
          </div>

          {data.charts.current_month_streak && (
            <MonthlyStreakGraph
              year={data.charts.current_month_streak.year}
              month={data.charts.current_month_streak.month}
              monthLabel={data.charts.current_month_streak.month_label}
              days={data.charts.current_month_streak.days}
              todayIso={data.welcome.date}
            />
          )}
        </div>
      </Card>

      {/* 6 Main Metric Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-4">
        {metricCards.map((card) => {
          const Icon = card.icon;
          return (
            <Card key={card.label} className="flex items-start justify-between">
              <div>
                <p className="text-xs font-medium text-muted">{card.label}</p>
                <p className="text-2xl font-bold text-main mt-1">{card.value}</p>
                <p className="text-xs text-muted mt-1">{card.sub}</p>
              </div>
              <div className="p-2.5 rounded-xl bg-primary/10 text-primary">
                <Icon className="w-5 h-5" />
              </div>
            </Card>
          );
        })}
      </div>

      {/* Checklist + Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <Card className="lg:col-span-5 flex flex-col justify-between space-y-4">
          <div>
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
                      className="w-full flex items-center gap-3 p-2.5 rounded-xl bg-app/70 hover:bg-app border border-subtle text-left"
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

          <form onSubmit={handleAddTask} className="pt-2 border-t border-subtle flex gap-2">
            <input
              type="text"
              value={newTaskTitle}
              onChange={(e) => setNewTaskTitle(e.target.value)}
              placeholder="Add custom preparation task..."
              className="flex-1 px-3 py-2 text-sm rounded-xl bg-app border border-subtle text-main placeholder:text-muted/60 focus:outline-none focus:border-primary"
            />
            <SmoothSelect
              ariaLabel="Task category"
              value={newTaskCategory}
              onChange={(val) => setNewTaskCategory(val as TaskItem['category'])}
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
          <Card>
            <h2 className="text-base font-semibold text-main mb-4">Weekly Activity (Study Hours & Solved)</h2>
            <div className="h-56">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={data.charts.weekly_activity}>
                  <CartesianGrid strokeDasharray="3 3" stroke="rgba(139,155,184,0.15)" />
                  <XAxis dataKey="label" stroke="#8B9BB8" fontSize={12} />
                  <YAxis stroke="#8B9BB8" fontSize={12} />
                  <Tooltip />
                  <Bar dataKey="study_hours" name="Study Hours" fill="#638BFF" radius={[6, 6, 0, 0]} />
                  <Bar dataKey="problems_solved" name="Problems Solved" fill="#22C55E" radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </Card>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <Card>
              <h2 className="text-base font-semibold text-main mb-3">DSA Difficulty Breakdown</h2>
              <div className="h-44">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={data.charts.difficulty_distribution}
                      dataKey="solved"
                      nameKey="name"
                      innerRadius={42}
                      outerRadius={68}
                      paddingAngle={4}
                    >
                      {data.charts.difficulty_distribution.map((entry, idx) => (
                        <Cell key={entry.name} fill={DIFFICULTY_COLORS[idx % DIFFICULTY_COLORS.length]} />
                      ))}
                    </Pie>
                    <Tooltip />
                  </PieChart>
                </ResponsiveContainer>
              </div>
              <div className="flex justify-center gap-4 text-xs text-muted">
                {data.charts.difficulty_distribution.map((d, i) => (
                  <span key={d.name} className="inline-flex items-center gap-1.5">
                    <span className="w-2.5 h-2.5 rounded-full" style={{ background: DIFFICULTY_COLORS[i] }} />
                    {d.name}: {d.solved}
                  </span>
                ))}
              </div>
            </Card>

            <Card>
              <h2 className="text-base font-semibold text-main mb-3">Readiness Components</h2>
              <div className="space-y-2.5">
                {Object.entries(data.metrics.readiness_breakdown).map(([key, val]) => (
                  <div key={key} className="space-y-1">
                    <div className="flex justify-between text-xs">
                      <span className="capitalize text-muted">{key.replace('_', ' ')}</span>
                      <span className="font-medium text-main">{val}%</span>
                    </div>
                    <div className="h-2 rounded-full bg-app overflow-hidden">
                      <div className="h-full bg-primary rounded-full" style={{ width: `${val}%` }} />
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

