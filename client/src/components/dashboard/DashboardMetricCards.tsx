import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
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

function wrapSigned(value: number, period: number): number {
  let r = ((value % period) + period) % period;
  if (r >= period / 2) r -= period;
  return r;
}

const NUM_CARDS = 6;
const DWELL_DURATION_MS = 2600;
const CONTRACT_SETTLE_MS = 520;
const GLIDE_SLOTS_PER_SEC = 0.44;
const MANUAL_SLIDE_SPEED = 4.5;

export function DashboardMetricCards({ data }: DashboardMetricCardsProps) {
  const mounted = useMountAnimation();
  const { metrics, charts } = data;
  const [hoveredDayIdx, setHoveredDayIdx] = useState<number | null>(null);
  const [centerCardIdx, setCenterCardIdx] = useState(0);
  const [hoveredCardIdx, setHoveredCardIdx] = useState<number | null>(null);
  const [expandedCardIdx, setExpandedCardIdx] = useState<number | null>(0);

  const viewportRef = useRef<HTMLDivElement>(null);
  const cardRefs = useRef<(HTMLDivElement | null)[]>([]);
  const viewportWidthRef = useRef<number>(1280);

  // Animation engine state (mutated inside RAF for 60-120 FPS without React re-renders per frame)
  const simRef = useRef({
    trackOffset: 0,
    targetOffset: null as number | null,
    centerIdx: 0,
    phase: 'dwell' as 'dwell' | 'contract' | 'moving',
    phaseElapsedMs: 0,
    hoveredIdx: null as number | null,
    expandProg: [1, 0, 0, 0, 0, 0],
    anchorCenterOverride: null as { idx: number; centerX: number } | null,
    lastCenterPositions: [0, 0, 0, 0, 0, 0],
  });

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
  const ringSize = 64;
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

  // Track container width smoothly
  useEffect(() => {
    const el = viewportRef.current;
    if (!el) return;
    const measure = () => {
      if (el.clientWidth > 0) {
        viewportWidthRef.current = el.clientWidth;
      }
    };
    measure();
    if (typeof ResizeObserver !== 'undefined') {
      const ro = new ResizeObserver(measure);
      ro.observe(el);
      return () => ro.disconnect();
    }
    window.addEventListener('resize', measure);
    return () => window.removeEventListener('resize', measure);
  }, []);

  // Sync hover state into simulation ref and lock hovered card's center so neighbors push outward on BOTH sides
  const handleCardMouseEnter = useCallback((idx: number) => {
    const sim = simRef.current;
    sim.hoveredIdx = idx;
    sim.anchorCenterOverride = {
      idx,
      centerX: sim.lastCenterPositions[idx] || viewportWidthRef.current / 2,
    };
    setHoveredCardIdx(idx);
    setExpandedCardIdx(idx);
  }, []);

  const handleCardMouseLeave = useCallback(() => {
    const sim = simRef.current;
    sim.hoveredIdx = null;
    sim.anchorCenterOverride = null;
    setHoveredCardIdx(null);
    setExpandedCardIdx(sim.phase === 'dwell' ? sim.centerIdx : null);
  }, []);

  const handleStep = useCallback((dir: -1 | 1) => {
    const sim = simRef.current;
    sim.hoveredIdx = null;
    sim.anchorCenterOverride = null;
    setHoveredCardIdx(null);

    const baseTarget = sim.targetOffset ?? Math.round(sim.trackOffset);
    const nextOffset = baseTarget + dir;
    const nextCenter = ((Math.round(nextOffset) % NUM_CARDS) + NUM_CARDS) % NUM_CARDS;
    sim.targetOffset = nextOffset;
    sim.centerIdx = nextCenter;
    sim.phase = 'moving';
    sim.phaseElapsedMs = 0;
    setCenterCardIdx(nextCenter);
    setExpandedCardIdx(null);
  }, []);

  // 60-120 FPS continuous conveyor + dwell + smooth expand/contract loop
  useEffect(() => {
    let rafId = 0;
    let lastTs = performance.now();

    const prefersReduced =
      typeof window !== 'undefined' &&
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    const tick = (now: number) => {
      const dtMs = Math.min(48, Math.max(0, now - lastTs));
      const dtSec = dtMs / 1000;
      lastTs = now;

      const sim = simRef.current;
      const vpW = Math.max(640, viewportWidthRef.current || 1280);
      const arrowPad = 40; // extreme left/right clear lane for < > chevrons
      const availW = vpW - arrowPad * 2;
      const gap = 12;
      const usableW = availW - gap * (NUM_CARDS - 1);
      const wExp = Math.max(250, Math.min(420, Math.round(usableW * 0.31)));
      const wNorm = Math.max(104, Math.round((usableW - wExp) / (NUM_CARDS - 1)));
      const stepDist = wNorm + gap;

      // 1. Advance state machine unless user is hovering a card
      if (sim.hoveredIdx === null && !prefersReduced) {
        if (sim.targetOffset !== null) {
          // Arrow navigation glide toward exact targetOffset
          const diff = sim.targetOffset - sim.trackOffset;
          const maxStep = Math.max(0.02, Math.abs(diff) * Math.min(1, dtSec * MANUAL_SLIDE_SPEED * 1.4));
          if (Math.abs(diff) <= 0.008) {
            sim.trackOffset = ((sim.targetOffset % NUM_CARDS) + NUM_CARDS) % NUM_CARDS;
            sim.targetOffset = null;
            sim.phase = 'dwell';
            sim.phaseElapsedMs = 0;
            setExpandedCardIdx(sim.centerIdx);
          } else {
            sim.trackOffset += Math.sign(diff) * maxStep;
          }
        } else if (sim.phase === 'dwell') {
          sim.phaseElapsedMs += dtMs;
          if (sim.phaseElapsedMs >= DWELL_DURATION_MS) {
            sim.phase = 'contract';
            sim.phaseElapsedMs = 0;
            setExpandedCardIdx(null);
          }
        } else if (sim.phase === 'contract') {
          sim.phaseElapsedMs += dtMs;
          if (sim.phaseElapsedMs >= CONTRACT_SETTLE_MS) {
            sim.phase = 'moving';
            sim.phaseElapsedMs = 0;
          }
        } else if (sim.phase === 'moving') {
          const prevCeil = Math.ceil(sim.trackOffset);
          sim.trackOffset -= GLIDE_SLOTS_PER_SEC * dtSec;
          const nextCeil = Math.ceil(sim.trackOffset);
          if (nextCeil < prevCeil) {
            sim.trackOffset = ((nextCeil % NUM_CARDS) + NUM_CARDS) % NUM_CARDS;
            const nextCenter = sim.trackOffset % NUM_CARDS;
            sim.centerIdx = nextCenter;
            sim.phase = 'dwell';
            sim.phaseElapsedMs = 0;
            setCenterCardIdx(nextCenter);
            setExpandedCardIdx(nextCenter);
          }
        }
      }

      // 2. Smoothly ease each card's expansion progress [0..1]
      const targetExpanded =
        sim.hoveredIdx !== null
          ? sim.hoveredIdx
          : sim.phase === 'dwell' && sim.targetOffset === null
            ? sim.centerIdx
            : null;

      const lerpAlpha = 1 - Math.exp(-8.5 * dtSec);
      const widths = new Array<number>(NUM_CARDS);
      for (let i = 0; i < NUM_CARDS; i++) {
        const goal = targetExpanded === i ? 1 : 0;
        let nextVal = sim.expandProg[i] + (goal - sim.expandProg[i]) * lerpAlpha;
        if (Math.abs(goal - nextVal) < 0.002) nextVal = goal;
        sim.expandProg[i] = nextVal;
        widths[i] = wNorm + (wExp - wNorm) * nextVal;
      }

      // 3. Compute circular slot coordinates and sort left-to-right [-3, +3)
      const rels = new Array<number>(NUM_CARDS);
      for (let i = 0; i < NUM_CARDS; i++) {
        rels[i] = wrapSigned(i - sim.trackOffset, NUM_CARDS);
      }

      const sorted = [0, 1, 2, 3, 4, 5].sort((a, b) => rels[a] - rels[b]);

      // Lay out tightly left-to-right in relative strip coordinates
      const localCenters = new Array<number>(NUM_CARDS);
      let cursor = 0;
      for (let s = 0; s < NUM_CARDS; s++) {
        const idx = sorted[s];
        localCenters[idx] = cursor + widths[idx] / 2;
        cursor += widths[idx] + gap;
      }

      // Compute anchor translation so:
      // - If hovering card H, H's screen center stays anchored where hovered (pushing BOTH sides aside!)
      // - Otherwise, smoothly map the continuous conveyor rel=0 to the viewport's exact horizontal midpoint
      let shiftX = 0;
      if (sim.hoveredIdx !== null && sim.anchorCenterOverride) {
        const hIdx = sim.anchorCenterOverride.idx;
        shiftX = sim.anchorCenterOverride.centerX - localCenters[hIdx];
      } else {
        // Find card closest to center (rel closest to 0) to anchor continuous linear glide seamlessly
        // Linear anchor between the two middle cards straddling rel=0 eliminates any seam jump
        let leftCandidate = sorted[0];
        let minAbsRel = Infinity;
        for (let s = 0; s < NUM_CARDS; s++) {
          const idx = sorted[s];
          if (Math.abs(rels[idx]) < minAbsRel) {
            minAbsRel = Math.abs(rels[idx]);
            leftCandidate = idx;
          }
        }
        const desiredScreenCenter = vpW / 2 + rels[leftCandidate] * stepDist;
        shiftX = desiredScreenCenter - localCenters[leftCandidate];
      }

      // 4. Apply transforms, widths, z-index, and soft wrap edge fade directly to DOM nodes
      for (let i = 0; i < NUM_CARDS; i++) {
        const el = cardRefs.current[i];
        const cx = localCenters[i] + shiftX;
        sim.lastCenterPositions[i] = cx;
        if (!el) continue;

        const w = widths[i];
        const leftEdge = cx - w / 2;
        const rightEdge = cx + w / 2;

        // Soft fade ONLY when wrapping across the extreme edge lanes behind < / > arrows
        let edgeOpacity = 1;
        if (leftEdge < 0) {
          edgeOpacity = Math.max(0.18, 1 + leftEdge / (w * 0.75));
        } else if (rightEdge > vpW) {
          edgeOpacity = Math.max(0.18, 1 - (rightEdge - vpW) / (w * 0.75));
        }

        el.style.width = `${w.toFixed(1)}px`;
        el.style.transform = `translate3d(${leftEdge.toFixed(1)}px, 0, 0)`;
        el.style.opacity = edgeOpacity.toFixed(3);
        el.style.zIndex = sim.expandProg[i] > 0.35 ? '20' : '10';
      }

      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, []);

  const cards = useMemo(
    () => [
      {
        id: 'dsa-solved',
        title: 'DSA Problems Solved',
        shortTitle: 'DSA Solved',
        icon: Code2,
        to: '/dsa',
        cta: 'View DSA Tracker',
        shortCta: 'DSA Tracker',
        badge: `+${animDsaDelta} this week`,
        renderContent: (expanded: boolean) => (
          <div className="flex flex-col items-center justify-between flex-1 w-full gap-3 py-2 text-center">
            <div className="space-y-1">
              <div className="flex items-baseline justify-center gap-1.5">
                <span className="text-3xl font-extrabold text-main tabular-nums">
                  {animDsaSolved}
                </span>
                <span className="text-xs font-medium text-muted">
                  / {metrics.total_dsa_questions}
                </span>
              </div>
              <span
                className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[#3730A3]/12 dark:bg-[#818CF8]/15 text-[#3730A3] dark:text-[#A5B4FC] text-[10px] font-semibold transition-all duration-300 ${
                  expanded ? 'opacity-100 scale-100' : 'opacity-80 scale-95'
                }`}
              >
                <TrendingUp className="w-2.5 h-2.5" />+{animDsaDelta} this week
              </span>
            </div>

            <div className="w-full max-w-[260px] space-y-2">
              <div className="h-2 w-full rounded-full bg-[#3730A3]/15 overflow-hidden">
                <div
                  className="h-full rounded-full bg-[#3730A3] dark:bg-[#6366F1] transition-all duration-700 ease-out"
                  style={{ width: `${mounted ? dsaPct : 0}%` }}
                />
              </div>
              <div
                className={`overflow-hidden transition-all duration-500 ${
                  expanded ? 'max-h-12 opacity-100' : 'max-h-0 opacity-0'
                }`}
              >
                <p className="text-[11px] text-muted">
                  {dsaPct}% of {metrics.total_dsa_questions} tracked problems completed
                </p>
              </div>
            </div>

            <svg
              aria-hidden="true"
              viewBox="0 0 80 62"
              className={`shrink-0 opacity-90 transition-all duration-500 ${
                expanded ? 'w-20 h-16' : 'w-14 h-11'
              }`}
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
        ),
      },
      {
        id: 'study-hours',
        title: 'Total Study Hours',
        shortTitle: 'Study Hours',
        icon: Clock,
        to: '/analytics',
        cta: 'View Study Report',
        shortCta: 'Study Report',
        badge: `${animStudyDelta >= 0 ? `+${animStudyDelta}%` : `${animStudyDelta}%`}`,
        renderContent: (expanded: boolean) => (
          <div className="flex flex-col items-center justify-between flex-1 w-full gap-3 py-2 text-center">
            <div className="space-y-1">
              <p className="text-3xl font-extrabold text-main tabular-nums">
                {formatStudyDuration(animStudyMinutes)}
              </p>
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[#3730A3]/12 dark:bg-[#818CF8]/15 text-[#3730A3] dark:text-[#A5B4FC] text-[10px] font-semibold">
                <TrendingUp className="w-2.5 h-2.5" />
                {animStudyDelta >= 0 ? `+${animStudyDelta}%` : `${animStudyDelta}%`} weekly
              </span>
            </div>

            <div className="w-full max-w-[280px] flex-1 flex flex-col justify-end">
              <div className="grid grid-cols-7 gap-1.5 items-end h-20 pt-2">
                {weeklySeries.map((day, idx) => {
                  const barPct = Math.max(16, Math.round((day.study_hours / maxHours) * 100));
                  const mins = Math.round(day.study_hours * 60);
                  return (
                    <div
                      key={day.date}
                      onMouseEnter={() => setHoveredDayIdx(idx)}
                      onMouseLeave={() => setHoveredDayIdx(null)}
                      className="relative flex flex-col items-center gap-1 h-full justify-end"
                    >
                      {hoveredDayIdx === idx && (
                        <div className="absolute -top-6 left-1/2 -translate-x-1/2 z-30 px-1.5 py-0.5 rounded bg-slate-900 text-white text-[10px] font-medium whitespace-nowrap shadow">
                          {day.label}: {formatStudyDuration(mins)}
                        </div>
                      )}
                      <div className="w-full h-14 flex items-end justify-center">
                        <div
                          className={`w-full max-w-[16px] rounded-t transition-all duration-500 ${
                            day.study_hours > 0
                              ? 'bg-[#3730A3] dark:bg-[#6366F1]'
                              : 'bg-[#3730A3]/20 dark:bg-[#818CF8]/20'
                          }`}
                          style={{ height: `${mounted ? barPct : 16}%` }}
                        />
                      </div>
                      <span className="text-[9px] text-muted leading-none">
                        {expanded ? day.label : day.label.slice(0, 1)}
                      </span>
                    </div>
                  );
                })}
              </div>
              <div
                className={`overflow-hidden transition-all duration-500 ${
                  expanded ? 'max-h-10 opacity-100 mt-2' : 'max-h-0 opacity-0'
                }`}
              >
                <p className="text-[11px] text-muted">7-day focused study distribution</p>
              </div>
            </div>
          </div>
        ),
      },
      {
        id: 'dsa-streak',
        title: 'Current DSA Streak',
        shortTitle: 'DSA Streak',
        icon: Flame,
        to: '/calendar',
        cta: 'View Calendar',
        shortCta: 'Calendar',
        renderContent: (expanded: boolean) => (
          <div className="flex flex-col items-center justify-between flex-1 w-full gap-3 py-2 text-center">
            <div className="space-y-1">
              <p className="text-3xl font-extrabold text-main tabular-nums">
                {animStreak} {metrics.current_dsa_streak === 1 ? 'Day' : 'Days'}
              </p>
              <p className="text-xs text-muted flex items-center justify-center gap-1">
                <Award className="w-3.5 h-3.5 text-[#3730A3] dark:text-[#818CF8] shrink-0" />
                <span>Best: {animBestStreak} Days</span>
              </p>
            </div>

            <svg
              aria-hidden="true"
              viewBox="0 0 64 72"
              className={`shrink-0 animate-pulse transition-all duration-500 ${
                expanded ? 'w-16 h-18' : 'w-12 h-14'
              }`}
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

            <div className="space-y-1.5 w-full">
              <div className="flex items-center justify-center gap-1 flex-wrap">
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
              <div
                className={`overflow-hidden transition-all duration-500 ${
                  expanded ? 'max-h-10 opacity-100' : 'max-h-0 opacity-0'
                }`}
              >
                <p className="text-[11px] text-muted">Last 7 days consistency trail</p>
              </div>
            </div>
          </div>
        ),
      },
      {
        id: 'next-exam',
        title: 'Next Examination',
        shortTitle: 'Next Exam',
        icon: ClipboardCheck,
        to: '/exams',
        cta: 'View Exam Details',
        shortCta: 'Exam Details',
        renderContent: (expanded: boolean) => (
          <div className="flex flex-col items-center justify-between flex-1 w-full gap-3 py-2 text-center">
            <p className="text-sm sm:text-base font-bold text-main leading-snug px-1">
              {exam ? `PrepOS Exam #${String(exam.exam_number).padStart(2, '0')}` : 'No Exam Scheduled'}
            </p>

            <div className="flex items-center justify-center gap-1.5">
              {[
                { val: countdown.days, unit: 'Days' },
                { val: countdown.hours, unit: 'Hours' },
                { val: countdown.minutes, unit: 'Min' },
              ].map((tile) => (
                <div
                  key={tile.unit}
                  className={`rounded-lg bg-[#3730A3]/10 dark:bg-[#3730A3]/25 border border-[#3730A3]/20 text-center transition-all duration-300 ${
                    expanded ? 'px-3 py-1.5 min-w-[52px]' : 'px-1.5 py-1 min-w-[32px]'
                  }`}
                >
                  <p className="text-sm font-extrabold text-[#3730A3] dark:text-[#C7D2FE] tabular-nums leading-none">
                    {tile.val}
                  </p>
                  <p className="text-[8px] font-medium text-muted mt-0.5">{tile.unit}</p>
                </div>
              ))}
            </div>

            <svg
              aria-hidden="true"
              viewBox="0 0 72 72"
              className={`shrink-0 opacity-90 transition-all duration-500 ${
                expanded ? 'w-14 h-14' : 'w-11 h-11'
              }`}
              fill="none"
            >
              <rect x="14" y="54" width="44" height="9" rx="3" fill="#3730A3" fillOpacity="0.22" stroke="#3730A3" strokeOpacity="0.45" strokeWidth="1.2" />
              <path d="M24 14H48V28C48 35 42.5 41 36 41C29.5 41 24 35 24 28V14Z" fill="#3730A3" fillOpacity="0.85" />
              <path d="M24 18H17C17 25 20 29 24 30" stroke="#6366F1" strokeWidth="2.8" strokeLinecap="round" />
              <path d="M48 18H55C55 25 52 29 48 30" stroke="#6366F1" strokeWidth="2.8" strokeLinecap="round" />
              <rect x="33" y="40" width="6" height="8" fill="#4F46E5" />
              <rect x="27" y="47" width="18" height="5" rx="2" fill="#3730A3" />
            </svg>

            <div
              className={`overflow-hidden transition-all duration-500 ${
                expanded ? 'max-h-12 opacity-100' : 'max-h-0 opacity-0'
              }`}
            >
              <p className="text-[11px] text-muted">
                {exam
                  ? `${exam.question_count ?? 3} Questions · ${exam.duration_minutes} Min · ${examDistLabel}`
                  : '3-day cycle pending · 90 Minutes · E/M/H'}
              </p>
            </div>
          </div>
        ),
      },
      {
        id: 'weekly-completion',
        title: 'Weekly Completion',
        shortTitle: 'Weekly Tasks',
        icon: CheckCircle2,
        to: '/planner',
        cta: 'View Tasks',
        shortCta: 'View Tasks',
        renderContent: (expanded: boolean) => (
          <div className="flex flex-col items-center justify-between flex-1 w-full gap-3 py-2 text-center">
            <div className="space-y-1">
              <div className="flex items-center justify-center gap-2">
                <span className="text-3xl font-extrabold text-main tabular-nums">
                  {animWeeklyRate}%
                </span>
                <span className="inline-flex items-center gap-0.5 px-2 py-0.5 rounded-full bg-[#3730A3]/12 dark:bg-[#818CF8]/15 text-[#3730A3] dark:text-[#A5B4FC] text-[10px] font-semibold">
                  <TrendingUp className="w-2.5 h-2.5" />
                  {animWeeklyDelta >= 0 ? `+${animWeeklyDelta}%` : `${animWeeklyDelta}%`}
                </span>
              </div>
              <p className="text-[11px] text-muted tabular-nums">
                {animWeeklyCompleted} / {animWeeklyPlanned} Planned
              </p>
            </div>

            <div className="w-full max-w-[260px] space-y-2">
              <div className="h-2 w-full rounded-full bg-[#3730A3]/15 overflow-hidden">
                <div
                  className="h-full rounded-full bg-[#3730A3] dark:bg-[#6366F1] transition-all duration-700 ease-out"
                  style={{ width: `${mounted ? weeklyRate : 0}%` }}
                />
              </div>
              <div
                className={`overflow-hidden transition-all duration-500 ${
                  expanded ? 'max-h-10 opacity-100' : 'max-h-0 opacity-0'
                }`}
              >
                <p className="text-[11px] text-muted">
                  {animWeeklyCompleted} Completed / {animWeeklyPlanned} Planned this week
                </p>
              </div>
            </div>

            <svg
              aria-hidden="true"
              viewBox="0 0 68 68"
              className={`shrink-0 opacity-90 transition-all duration-500 ${
                expanded ? 'w-16 h-16' : 'w-12 h-12'
              }`}
              fill="none"
            >
              <circle cx="32" cy="36" r="24" fill="#3730A3" fillOpacity="0.12" stroke="#6366F1" strokeOpacity="0.4" strokeWidth="2" />
              <circle cx="32" cy="36" r="15" stroke="#4F46E5" strokeOpacity="0.55" strokeWidth="2" />
              <circle cx="32" cy="36" r="6" fill="#3730A3" />
              <path d="M32 36L54 14M54 14L47 13M54 14L55 21" stroke="#3730A3" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          </div>
        ),
      },
      {
        id: 'placement-readiness',
        title: 'Placement Readiness',
        shortTitle: 'Readiness',
        icon: Target,
        to: '/placement',
        cta: 'View Details',
        shortCta: 'Details',
        renderContent: (expanded: boolean) => (
          <div className="flex flex-col items-center justify-between flex-1 w-full gap-3 py-2 text-center">
            <span className="text-3xl font-extrabold text-main tabular-nums">
              {animReadiness}%
            </span>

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

            <div className="w-full max-w-[280px] space-y-1.5">
              <div
                className={`grid gap-1.5 transition-all duration-500 ${
                  expanded ? 'grid-cols-5 opacity-100' : 'grid-cols-5 opacity-85'
                }`}
              >
                {readinessComponents.map((comp) => (
                  <div key={comp.label} title={`${comp.label}: ${comp.value}%`} className="space-y-1">
                    <div className="h-1.5 w-full rounded-full bg-[#3730A3]/15 overflow-hidden">
                      <div
                        className="h-full rounded-full bg-[#3730A3] dark:bg-[#818CF8] transition-all duration-700"
                        style={{ width: `${mounted ? Math.max(8, Math.min(100, comp.value)) : 0}%` }}
                      />
                    </div>
                    <p className="text-[8.5px] text-muted truncate">
                      {expanded ? comp.label : comp.label.slice(0, 3)}
                    </p>
                  </div>
                ))}
              </div>
            </div>
          </div>
        ),
      },
    ],
    [
      animBestStreak,
      animDsaDelta,
      animDsaSolved,
      animReadiness,
      animStreak,
      animStudyDelta,
      animStudyMinutes,
      animWeeklyCompleted,
      animWeeklyDelta,
      animWeeklyPlanned,
      animWeeklyRate,
      countdown.days,
      countdown.hours,
      countdown.minutes,
      dsaPct,
      exam,
      examDistLabel,
      hoveredDayIdx,
      maxHours,
      metrics.current_dsa_streak,
      metrics.total_dsa_questions,
      mounted,
      readinessComponents,
      ringCirc,
      ringOffset,
      ringRadius,
      streakDots,
      weeklyRate,
      weeklySeries,
    ]
  );

  return (
    <div
      data-testid="metric-carousel-container"
      className="relative flex-1 min-h-[340px] w-full flex items-stretch overflow-hidden select-none"
    >
      {/* Extreme Left Arrow Button */}
      <button
        type="button"
        data-testid="metric-carousel-prev"
        aria-label="Previous metric card"
        onClick={() => handleStep(-1)}
        className="absolute left-0 top-1/2 -translate-y-1/2 z-30 w-9 h-16 flex items-center justify-center rounded-r-xl bg-surface/85 dark:bg-[#0B1120]/85 backdrop-blur-sm border border-l-0 border-subtle text-main hover:text-[#3730A3] dark:hover:text-white hover:bg-[#3730A3]/10 dark:hover:bg-[#3730A3]/35 transition-colors cursor-pointer shadow-sm"
      >
        <svg viewBox="0 0 24 40" className="w-4 h-7" fill="none" aria-hidden="true">
          <path
            d="M17 5L5 20L17 35"
            stroke="currentColor"
            strokeWidth="3.2"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      </button>

      {/* Carousel Track Viewport */}
      <div
        ref={viewportRef}
        className="relative w-full h-full min-h-[340px]"
      >
        {cards.map((card, idx) => {
          const Icon = card.icon;
          const isExpanded = expandedCardIdx === idx;
          const isCenter = centerCardIdx === idx;
          const isHovered = hoveredCardIdx === idx;

          return (
            <div
              key={card.id}
              ref={(el) => {
                cardRefs.current[idx] = el;
              }}
              data-testid={`metric-card-${card.id}`}
              data-expanded={isExpanded ? 'true' : 'false'}
              onMouseEnter={() => handleCardMouseEnter(idx)}
              onMouseLeave={handleCardMouseLeave}
              className={`group absolute top-0 bottom-0 left-0 rounded-2xl border p-4 flex flex-col justify-between overflow-hidden will-change-transform transition-colors duration-300 ${
                isExpanded || isHovered
                  ? 'bg-surface border-[#3730A3]/55 dark:border-[#818CF8]/55 shadow-xl shadow-[#3730A3]/10 dark:shadow-[#6366F1]/15'
                  : isCenter
                    ? 'bg-surface border-[#3730A3]/30 dark:border-[#818CF8]/30 shadow-md'
                    : 'bg-surface/95 border-subtle shadow-sm hover:border-[#3730A3]/45 dark:hover:border-[#818CF8]/45'
              }`}
              style={{
                backgroundColor: undefined,
              }}
            >
              <div aria-hidden="true" className="sparkle-card-sheen" />

              {/* Top: Icon + Title stacked cleanly vertically */}
              <div className="relative z-10 flex flex-col items-center text-center gap-2">
                <span
                  className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 transition-colors duration-300 ${
                    isExpanded
                      ? 'bg-[#3730A3] text-white'
                      : 'bg-[#3730A3]/15 text-[#3730A3] dark:text-[#818CF8]'
                  }`}
                >
                  <Icon className="w-4.5 h-4.5" />
                </span>
                <h3 className="text-xs sm:text-sm font-semibold text-main leading-tight">
                  {isExpanded ? card.title : card.shortTitle}
                </h3>
              </div>

              {/* Middle: Vertical rich metrics + expanded breakdown */}
              <div className="relative z-10 flex-1 flex flex-col justify-center w-full">
                {card.renderContent(isExpanded)}
              </div>

              {/* Bottom: CTA link */}
              <div className="relative z-10 flex justify-center pt-2 border-t border-subtle/60">
                <Link
                  to={card.to}
                  className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#3730A3] dark:text-[#818CF8] hover:underline"
                >
                  <span>{isExpanded ? card.cta : card.shortCta}</span>
                  <ArrowRight className="w-3 h-3 shrink-0" />
                </Link>
              </div>
            </div>
          );
        })}
      </div>

      {/* Extreme Right Arrow Button */}
      <button
        type="button"
        data-testid="metric-carousel-next"
        aria-label="Next metric card"
        onClick={() => handleStep(1)}
        className="absolute right-0 top-1/2 -translate-y-1/2 z-30 w-9 h-16 flex items-center justify-center rounded-l-xl bg-surface/85 dark:bg-[#0B1120]/85 backdrop-blur-sm border border-r-0 border-subtle text-main hover:text-[#3730A3] dark:hover:text-white hover:bg-[#3730A3]/10 dark:hover:bg-[#3730A3]/35 transition-colors cursor-pointer shadow-sm"
      >
        <svg viewBox="0 0 24 40" className="w-4 h-7" fill="none" aria-hidden="true">
          <path
            d="M7 5L19 20L7 35"
            stroke="currentColor"
            strokeWidth="3.2"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      </button>
    </div>
  );
}
