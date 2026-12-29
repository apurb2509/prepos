import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  Award,
  Check,
  CheckCircle2,
  ClipboardCheck,
  Clock,
  Code2,
  Flame,
  Target,
  TrendingUp,
} from 'lucide-react';
import type { DashboardData } from '../../types';
import { Card } from '../common/Card';
import { useCountUp, useMountAnimation } from '../../hooks/useCountUp';

interface DashboardMetricCardsProps {
  data: DashboardData;
}

function formatStudyDuration(totalMinutes: number): string {
  const safe = Math.max(0, Math.round(totalMinutes));
  const h = Math.floor(safe / 60);
  const m = safe % 60;
  return `${h}h ${m}m`;
}

function useExamCountdown(targetDateIso?: string | null) {
  const compute = () => {
    if (!targetDateIso) {
      return { days: '00', hours: '00', minutes: '00' };
    }
    const targetMs = new Date(`${targetDateIso}T23:59:59`).getTime();
    const diffMs = Math.max(0, targetMs - Date.now());
    const totalMin = Math.floor(diffMs / 60000);
    const days = Math.floor(totalMin / 1440);
    const hours = Math.floor((totalMin % 1440) / 60);
    const minutes = totalMin % 60;
    return {
      days: String(days).padStart(2, '0'),
      hours: String(hours).padStart(2, '0'),
      minutes: String(minutes).padStart(2, '0'),
    };
  };

  const [countdown, setCountdown] = useState(compute);

  useEffect(() => {
    setCountdown(compute());
    const id = window.setInterval(() => setCountdown(compute()), 30000);
    return () => window.clearInterval(id);
  }, [targetDateIso]);

  return countdown;
}

const CARD_CLASS =
  'group relative overflow-hidden flex flex-col justify-between gap-2.5 p-4 sm:p-5 h-full border-subtle transition-all duration-300 hover:bg-[#3730A3]/[0.05] dark:hover:bg-[#818CF8]/[0.09] hover:border-[#3730A3]/45 dark:hover:border-[#818CF8]/45';

export function DashboardMetricCards({ data }: DashboardMetricCardsProps) {
  const mounted = useMountAnimation();
  const { metrics, charts } = data;
  const [hoveredDayIdx, setHoveredDayIdx] = useState<number | null>(null);

  // Card 1: DSA Problems Solved
  const dsaTotal = Math.max(1, metrics.total_dsa_questions);
  const dsaPct = Math.min(100, Math.round((metrics.total_dsa_solved / dsaTotal) * 100));
  const weeklyDsaDelta = Math.min(metrics.total_dsa_solved, metrics.weekly_dsa_delta ?? 0);
  const animDsaSolved = useCountUp(metrics.total_dsa_solved, 900);
  const animDsaDelta = useCountUp(weeklyDsaDelta, 750);

  // Card 2: Total Study Hours & 7-day miniature bars
  const totalStudyMinutes =
    metrics.total_study_minutes ?? Math.round(metrics.total_study_hours * 60);
  const studyDeltaPct = metrics.weekly_study_delta_pct ?? 0;
  const animStudyMinutes = useCountUp(totalStudyMinutes, 950);
  const animStudyDelta = useCountUp(studyDeltaPct, 800);
  const weeklySeries = charts.weekly_activity.slice(-7);
  const maxHours = Math.max(1, ...weeklySeries.map((d) => d.study_hours));

  // Card 3: Current DSA Streak
  const bestStreak = Math.max(metrics.current_dsa_streak, metrics.longest_dsa_streak ?? 0);
  const animStreak = useCountUp(metrics.current_dsa_streak, 800);
  const animBestStreak = useCountUp(bestStreak, 900);
  const streakDots =
    metrics.seven_day_streak_dots && metrics.seven_day_streak_dots.length > 0
      ? metrics.seven_day_streak_dots
      : Array.from({ length: 7 }, (_, i) => ({
          date: String(i),
          label: ['M', 'T', 'W', 'T', 'F', 'S', 'S'][i],
          completed: i < Math.min(7, metrics.current_dsa_streak),
        }));

  // Card 4: Next Examination
  const exam = metrics.upcoming_exam;
  const countdown = useExamCountdown(exam?.cycle_end_date);
  const examDist = exam?.difficulty_breakdown;
  const examDistLabel = examDist
    ? `E:${examDist.easy} · M:${examDist.moderate} · H:${examDist.hard}`
    : 'Easy · Moderate · Hard';

  // Card 5: Weekly Completion
  const weeklyRate = Math.max(0, Math.min(100, metrics.weekly_completion_rate));
  const weeklyCompleted = metrics.weekly_completed_tasks ?? data.welcome.completed_tasks;
  const weeklyPlanned = metrics.weekly_planned_tasks ?? data.welcome.total_tasks;
  const weeklyDelta = metrics.weekly_completion_delta_pct ?? 0;
  const animWeeklyRate = useCountUp(weeklyRate, 900);
  const animWeeklyCompleted = useCountUp(weeklyCompleted, 850);
  const animWeeklyPlanned = useCountUp(weeklyPlanned, 850);
  const animWeeklyDelta = useCountUp(weeklyDelta, 800);

  // Card 6: Placement Readiness
  const readiness = Math.max(0, Math.min(100, metrics.placement_readiness_score));
  const animReadiness = useCountUp(readiness, 950);
  const breakdown = metrics.readiness_breakdown;
  const ringSize = 62;
  const ringStroke = 6;
  const ringRadius = (ringSize - ringStroke) / 2;
  const ringCirc = 2 * Math.PI * ringRadius;
  const ringOffset = ringCirc * (1 - (mounted ? readiness : 0) / 100);

  const readinessComponents = [
    { label: 'DSA', value: breakdown.dsa ?? 0 },
    { label: 'CS', value: breakdown.cs_fundamentals ?? 0 },
    { label: 'Aptitude', value: breakdown.aptitude ?? 0 },
    { label: 'Projects', value: breakdown.projects ?? 0 },
    { label: 'Interviews', value: breakdown.mock_interviews ?? 0 },
  ];

  return (
    <div className="flex-1 grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-3.5">
      {/* CARD 1: DSA Problems Solved */}
      <Card className={CARD_CLASS}>
        <div aria-hidden="true" className="sparkle-card-sheen" />

        <div className="relative z-10 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <span className="w-6 h-6 rounded-lg bg-[#3730A3]/15 text-[#3730A3] dark:text-[#818CF8] flex items-center justify-center shrink-0">
              <Code2 className="w-3.5 h-3.5" />
            </span>
            <span className="text-xs sm:text-sm font-semibold text-main">DSA Problems Solved</span>
          </div>
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[#3730A3]/12 dark:bg-[#818CF8]/15 text-[#3730A3] dark:text-[#A5B4FC] text-[10px] font-semibold shrink-0">
            <TrendingUp className="w-2.5 h-2.5" />+{animDsaDelta} this week
          </span>
        </div>

        <div className="relative z-10 flex items-end justify-between gap-3">
          <div className="flex-1 min-w-0 space-y-2">
            <div className="flex items-baseline gap-1.5">
              <span className="text-2xl font-extrabold text-main tabular-nums">
                {animDsaSolved}
              </span>
              <span className="text-[11px] font-medium text-muted">
                / {metrics.total_dsa_questions} tracked
              </span>
            </div>

            <div className="h-1.5 w-full rounded-full bg-[#3730A3]/15 overflow-hidden">
              <div
                className="h-full rounded-full bg-[#3730A3] dark:bg-[#6366F1] transition-all duration-700 ease-out"
                style={{ width: `${mounted ? dsaPct : 0}%` }}
              />
            </div>
          </div>

          <svg
            aria-hidden="true"
            viewBox="0 0 80 62"
            className="w-14 h-11 shrink-0 opacity-90"
            fill="none"
          >
            <rect
              x="12"
              y="6"
              width="56"
              height="38"
              rx="6"
              fill="#3730A3"
              fillOpacity="0.16"
              stroke="#3730A3"
              strokeOpacity="0.45"
              strokeWidth="1.5"
            />
            <rect x="16" y="10" width="48" height="30" rx="3" fill="#3730A3" fillOpacity="0.88" />
            <text
              x="40"
              y="29"
              textAnchor="middle"
              fill="#E0E7FF"
              fontSize="12"
              fontFamily="monospace"
              fontWeight="700"
            >
              &lt;/&gt;
            </text>
            <path d="M4 47H76L70 55H10L4 47Z" fill="#6366F1" fillOpacity="0.28" />
          </svg>
        </div>

        <Link
          to="/dsa"
          className="relative z-10 inline-flex items-center gap-1 text-[11px] font-semibold text-[#3730A3] dark:text-[#818CF8] hover:underline w-fit"
        >
          <span>View DSA Tracker</span>
          <ArrowRight className="w-3 h-3" />
        </Link>
      </Card>

      {/* CARD 2: Total Study Hours */}
      <Card className={CARD_CLASS}>
        <div aria-hidden="true" className="sparkle-card-sheen" />

        <svg
          aria-hidden="true"
          viewBox="0 0 80 80"
          className="pointer-events-none absolute -top-3 -right-3 w-20 h-20 text-[#3730A3]/[0.06] dark:text-[#818CF8]/[0.08]"
          fill="none"
        >
          <circle cx="40" cy="40" r="34" stroke="currentColor" strokeWidth="6" />
          <path d="M40 20V40L54 48" stroke="currentColor" strokeWidth="6" strokeLinecap="round" />
        </svg>

        <div className="relative z-10 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <span className="w-6 h-6 rounded-lg bg-[#3730A3]/15 text-[#3730A3] dark:text-[#818CF8] flex items-center justify-center shrink-0">
              <Clock className="w-3.5 h-3.5" />
            </span>
            <span className="text-xs sm:text-sm font-semibold text-main">Total Study Hours</span>
          </div>
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[#3730A3]/12 dark:bg-[#818CF8]/15 text-[#3730A3] dark:text-[#A5B4FC] text-[10px] font-semibold shrink-0">
            <TrendingUp className="w-2.5 h-2.5" />
            {animStudyDelta >= 0 ? `+${animStudyDelta}%` : `${animStudyDelta}%`}
          </span>
        </div>

        <div className="relative z-10 space-y-1.5">
          <p className="text-2xl font-extrabold text-main tabular-nums">
            {formatStudyDuration(animStudyMinutes)}
          </p>

          <div className="grid grid-cols-7 gap-1 items-end h-9 pt-1">
            {weeklySeries.map((day, idx) => {
              const barPct = Math.max(16, Math.round((day.study_hours / maxHours) * 100));
              const mins = Math.round(day.study_hours * 60);
              return (
                <div
                  key={day.date}
                  onMouseEnter={() => setHoveredDayIdx(idx)}
                  onMouseLeave={() => setHoveredDayIdx(null)}
                  className="relative flex flex-col items-center gap-0.5 h-full justify-end"
                >
                  {hoveredDayIdx === idx && (
                    <div className="absolute -top-6 left-1/2 -translate-x-1/2 z-20 px-1.5 py-0.5 rounded bg-slate-900 text-white text-[10px] font-medium whitespace-nowrap shadow">
                      {day.label}: {formatStudyDuration(mins)}
                    </div>
                  )}
                  <div className="w-full h-5 flex items-end justify-center">
                    <div
                      className={`w-full max-w-[14px] rounded-t transition-all duration-500 ${
                        day.study_hours > 0
                          ? 'bg-[#3730A3] dark:bg-[#6366F1]'
                          : 'bg-[#3730A3]/20 dark:bg-[#818CF8]/20'
                      }`}
                      style={{ height: `${mounted ? barPct : 16}%` }}
                    />
                  </div>
                  <span className="text-[9px] text-muted leading-none">{day.label}</span>
                </div>
              );
            })}
          </div>
        </div>

        <Link
          to="/analytics"
          className="relative z-10 inline-flex items-center gap-1 text-[11px] font-semibold text-[#3730A3] dark:text-[#818CF8] hover:underline w-fit"
        >
          <span>View Study Report</span>
          <ArrowRight className="w-3 h-3" />
        </Link>
      </Card>

      {/* CARD 3: Current DSA Streak */}
      <Card className={CARD_CLASS}>
        <div aria-hidden="true" className="sparkle-card-sheen" />

        <div className="relative z-10 flex items-center gap-2">
          <span className="w-6 h-6 rounded-lg bg-[#3730A3]/15 text-[#3730A3] dark:text-[#818CF8] flex items-center justify-center shrink-0">
            <Flame className="w-3.5 h-3.5" />
          </span>
          <span className="text-xs sm:text-sm font-semibold text-main">Current DSA Streak</span>
        </div>

        <div className="relative z-10 flex items-center justify-between gap-3">
          <div className="space-y-1.5 flex-1 min-w-0">
            <div>
              <p className="text-2xl font-extrabold text-main tabular-nums">
                {animStreak} {metrics.current_dsa_streak === 1 ? 'Day' : 'Days'}
              </p>
              <p className="text-[11px] text-muted flex items-center gap-1 mt-0.5">
                <Award className="w-3 h-3 text-[#3730A3] dark:text-[#818CF8] shrink-0" />
                <span>Best: {animBestStreak} Days</span>
              </p>
            </div>

            <div className="flex items-center gap-1 pt-0.5">
              {streakDots.map((dot) => (
                <span
                  key={dot.date}
                  title={`${dot.date}: ${dot.completed ? 'Solved' : 'No accepted solve'}`}
                  className={`w-4 h-4 rounded-full flex items-center justify-center transition-colors ${
                    dot.completed
                      ? 'bg-[#3730A3] dark:bg-[#6366F1] text-white shadow-sm'
                      : 'bg-[#3730A3]/12 dark:bg-white/10 text-muted/60'
                  }`}
                >
                  <Check className="w-2.5 h-2.5" />
                </span>
              ))}
            </div>
          </div>

          {/* Animated indigo-blue flame SVG */}
          <svg
            aria-hidden="true"
            viewBox="0 0 64 72"
            className="w-12 h-14 shrink-0 animate-pulse"
            fill="none"
          >
            <defs>
              <linearGradient id="preposBlueFlame" x1="32" y1="4" x2="32" y2="68" gradientUnits="userSpaceOnUse">
                <stop offset="0%" stopColor="#A5B4FC" />
                <stop offset="55%" stopColor="#6366F1" />
                <stop offset="100%" stopColor="#3730A3" />
              </linearGradient>
            </defs>
            <path
              d="M34 5C36 18 49 24 49 41C49 54 40 65 30 65C18 65 11 55 11 43C11 31 19 23 23 16C25 22 28 24 30 22C29 14 31 9 34 5Z"
              fill="url(#preposBlueFlame)"
            />
            <path
              d="M32 30C35 37 41 41 41 49C41 56 36 61 30 61C24 61 20 56 20 49C20 43 25 38 27 33C29 36 31 36 32 30Z"
              fill="#E0E7FF"
              fillOpacity="0.9"
            />
          </svg>
        </div>

        <Link
          to="/calendar"
          className="relative z-10 inline-flex items-center gap-1 text-[11px] font-semibold text-[#3730A3] dark:text-[#818CF8] hover:underline w-fit"
        >
          <span>View Calendar</span>
          <ArrowRight className="w-3 h-3" />
        </Link>
      </Card>

      {/* CARD 4: Next Examination */}
      <Card className={CARD_CLASS}>
        <div aria-hidden="true" className="sparkle-card-sheen" />

        <div className="relative z-10 flex items-center gap-2">
          <span className="w-6 h-6 rounded-lg bg-[#3730A3]/15 text-[#3730A3] dark:text-[#818CF8] flex items-center justify-center shrink-0">
            <ClipboardCheck className="w-3.5 h-3.5" />
          </span>
          <span className="text-xs sm:text-sm font-semibold text-main">Next Examination</span>
        </div>

        <div className="relative z-10 flex items-center justify-between gap-2">
          <div className="space-y-1.5 flex-1 min-w-0">
            <p className="text-sm font-bold text-main truncate">
              {exam ? `PrepOS Exam #${String(exam.exam_number).padStart(2, '0')}` : 'No Exam Scheduled'}
            </p>

            <div className="flex items-center gap-1.5">
              {[
                { val: countdown.days, unit: 'Days' },
                { val: countdown.hours, unit: 'Hours' },
                { val: countdown.minutes, unit: 'Min' },
              ].map((tile) => (
                <div
                  key={tile.unit}
                  className="px-2 py-1 rounded-lg bg-[#3730A3]/10 dark:bg-[#3730A3]/25 border border-[#3730A3]/20 text-center min-w-[40px]"
                >
                  <p className="text-xs font-extrabold text-[#3730A3] dark:text-[#C7D2FE] tabular-nums leading-none">
                    {tile.val}
                  </p>
                  <p className="text-[8px] font-medium text-muted mt-0.5">{tile.unit}</p>
                </div>
              ))}
            </div>

            <p className="text-[10px] text-muted truncate">
              {exam ? `${exam.question_count ?? 3} Questions · ${exam.duration_minutes} Min · ${examDistLabel}` : '3-day cycle pending · 90 Minutes · E/M/H'}
            </p>
          </div>

          {/* Subtle bluish trophy SVG matching Card 1 laptop style */}
          <svg
            aria-hidden="true"
            viewBox="0 0 72 72"
            className="w-12 h-12 shrink-0 opacity-90"
            fill="none"
          >
            <rect x="14" y="54" width="44" height="9" rx="3" fill="#3730A3" fillOpacity="0.22" stroke="#3730A3" strokeOpacity="0.45" strokeWidth="1.2" />
            <path d="M24 14H48V28C48 35 42.5 41 36 41C29.5 41 24 35 24 28V14Z" fill="#3730A3" fillOpacity="0.85" />
            <path d="M24 18H17C17 25 20 29 24 30" stroke="#6366F1" strokeWidth="2.8" strokeLinecap="round" />
            <path d="M48 18H55C55 25 52 29 48 30" stroke="#6366F1" strokeWidth="2.8" strokeLinecap="round" />
            <rect x="33" y="40" width="6" height="8" fill="#4F46E5" />
            <rect x="27" y="47" width="18" height="5" rx="2" fill="#3730A3" />
          </svg>
        </div>

        <Link
          to="/exams"
          className="relative z-10 inline-flex items-center gap-1 text-[11px] font-semibold text-[#3730A3] dark:text-[#818CF8] hover:underline w-fit"
        >
          <span>View Exam Details</span>
          <ArrowRight className="w-3 h-3" />
        </Link>
      </Card>

      {/* CARD 5: Weekly Completion */}
      <Card className={CARD_CLASS}>
        <div aria-hidden="true" className="sparkle-card-sheen" />

        <div className="relative z-10 flex items-center gap-2">
          <span className="w-6 h-6 rounded-lg bg-[#3730A3]/15 text-[#3730A3] dark:text-[#818CF8] flex items-center justify-center shrink-0">
            <CheckCircle2 className="w-3.5 h-3.5" />
          </span>
          <span className="text-xs sm:text-sm font-semibold text-main">Weekly Completion</span>
        </div>

        <div className="relative z-10 flex items-center justify-between gap-3">
          <div className="flex-1 min-w-0 space-y-1.5">
            <div className="flex items-center gap-2">
              <span className="text-2xl font-extrabold text-main tabular-nums">
                {animWeeklyRate}%
              </span>
              <span className="inline-flex items-center gap-0.5 px-2 py-0.5 rounded-full bg-[#3730A3]/12 dark:bg-[#818CF8]/15 text-[#3730A3] dark:text-[#A5B4FC] text-[10px] font-semibold">
                <TrendingUp className="w-2.5 h-2.5" />
                {animWeeklyDelta >= 0 ? `+${animWeeklyDelta}%` : `${animWeeklyDelta}%`}
              </span>
            </div>

            <div className="h-1.5 w-full rounded-full bg-[#3730A3]/15 overflow-hidden">
              <div
                className="h-full rounded-full bg-[#3730A3] dark:bg-[#6366F1] transition-all duration-700 ease-out"
                style={{ width: `${mounted ? weeklyRate : 0}%` }}
              />
            </div>

            <p className="text-[11px] text-muted tabular-nums">
              {animWeeklyCompleted} Completed / {animWeeklyPlanned} Planned
            </p>
          </div>

          {/* Subtle blue target & dart SVG */}
          <svg
            aria-hidden="true"
            viewBox="0 0 68 68"
            className="w-12 h-12 shrink-0 opacity-90"
            fill="none"
          >
            <circle cx="32" cy="36" r="24" fill="#3730A3" fillOpacity="0.12" stroke="#6366F1" strokeOpacity="0.4" strokeWidth="2" />
            <circle cx="32" cy="36" r="15" stroke="#4F46E5" strokeOpacity="0.55" strokeWidth="2" />
            <circle cx="32" cy="36" r="6" fill="#3730A3" />
            <path d="M32 36L54 14M54 14L47 13M54 14L55 21" stroke="#3730A3" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </div>

        <Link
          to="/planner"
          className="relative z-10 inline-flex items-center gap-1 text-[11px] font-semibold text-[#3730A3] dark:text-[#818CF8] hover:underline w-fit"
        >
          <span>View Tasks</span>
          <ArrowRight className="w-3 h-3" />
        </Link>
      </Card>

      {/* CARD 6: Placement Readiness */}
      <Card className={CARD_CLASS}>
        <div aria-hidden="true" className="sparkle-card-sheen" />

        <div className="relative z-10 flex items-center gap-2">
          <span className="w-6 h-6 rounded-lg bg-[#3730A3]/15 text-[#3730A3] dark:text-[#818CF8] flex items-center justify-center shrink-0">
            <Target className="w-3.5 h-3.5" />
          </span>
          <span className="text-xs sm:text-sm font-semibold text-main">Placement Readiness</span>
        </div>

        <div className="relative z-10 flex items-center justify-between gap-3">
          <div className="flex-1 min-w-0 space-y-2">
            <span className="text-2xl font-extrabold text-main tabular-nums block">
              {animReadiness}%
            </span>

            <div className="grid grid-cols-5 gap-1">
              {readinessComponents.map((comp) => (
                <div key={comp.label} title={`${comp.label}: ${comp.value}%`} className="space-y-1">
                  <div className="h-1.5 w-full rounded-full bg-[#3730A3]/15 overflow-hidden">
                    <div
                      className="h-full rounded-full bg-[#3730A3] dark:bg-[#818CF8] transition-all duration-700"
                      style={{ width: `${mounted ? Math.max(8, Math.min(100, comp.value)) : 0}%` }}
                    />
                  </div>
                  <p className="text-[8.5px] text-muted truncate">{comp.label}</p>
                </div>
              ))}
            </div>
          </div>

          <div className="relative inline-flex items-center justify-center shrink-0" style={{ width: ringSize, height: ringSize }}>
            <svg width={ringSize} height={ringSize} className="-rotate-90" aria-hidden="true">
              <circle
                cx={ringSize / 2}
                cy={ringSize / 2}
                r={ringRadius}
                fill="none"
                stroke="currentColor"
                strokeWidth={ringStroke}
                className="text-[#3730A3]/15"
              />
              <circle
                cx={ringSize / 2}
                cy={ringSize / 2}
                r={ringRadius}
                fill="none"
                stroke="#3730A3"
                strokeWidth={ringStroke}
                strokeLinecap="round"
                strokeDasharray={ringCirc}
                strokeDashoffset={ringOffset}
                style={{ transition: 'stroke-dashoffset 800ms cubic-bezier(0.22, 1, 0.36, 1)' }}
              />
            </svg>
            <TrendingUp className="absolute w-4 h-4 text-[#3730A3] dark:text-[#818CF8]" />
          </div>
        </div>

        <Link
          to="/placement"
          className="relative z-10 inline-flex items-center gap-1 text-[11px] font-semibold text-[#3730A3] dark:text-[#818CF8] hover:underline w-fit"
        >
          <span>View Details</span>
          <ArrowRight className="w-3 h-3" />
        </Link>
      </Card>
    </div>
  );
}
