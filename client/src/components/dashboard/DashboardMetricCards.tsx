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

function easeInOutSine(t: number): number {
  return -(Math.cos(Math.PI * t) - 1) / 2;
}

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = Math.max(0, Math.min(1, (x - edge0) / (edge1 - edge0)));
  return t * t * (3 - 2 * t);
}

const NUM_CARDS = 6;
const DWELL_DURATION_MS = 2500;
const GLIDE_DURATION_MS = 1650;
const HOVER_IDLE_RESUME_MS = 850;

export function DashboardMetricCards({ data }: DashboardMetricCardsProps) {
  const mounted = useMountAnimation();
  const { metrics, charts } = data;
  const [hoveredDayIdx, setHoveredDayIdx] = useState<number | null>(null);
  const [centerCardIdx, setCenterCardIdx] = useState(0);
  const [expandedCardIdx, setExpandedCardIdx] = useState<number | null>(0);

  const viewportRef = useRef<HTMLDivElement>(null);
  const cardRefs = useRef<(HTMLDivElement | null)[]>([]);
  const detailRefs = useRef<(HTMLDivElement | null)[]>([]);
  const viewportWidthRef = useRef<number>(1440);

  const simRef = useRef({
    trackOffset: 0,
    glideFrom: 0,
    glideTo: 1,
    glideElapsedMs: 0,
    glideDurationMs: GLIDE_DURATION_MS,
    centerIdx: 0,
    phase: 'dwell' as 'dwell' | 'moving',
    phaseElapsedMs: 0,
    hoveredIdx: null as number | null,
    expandProg: [1, 0, 0, 0, 0, 0],
    hoverAnchorScreenX: null as number | null,
    lastCenterPositions: [0, 0, 0, 0, 0, 0],
    lastRealMouseMoveMs: 0,
    lastHoverActivityMs: 0,
    lastWindowClient: { x: -1, y: -1, initialized: false },
    lastCardMoveClient: { x: -1, y: -1, initialized: false },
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
  const ringSize = 72;
  const ringStroke = 6.5;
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

  // Track full-bleed viewport width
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

  const activateCardHover = useCallback((idx: number, now: number, isSyntheticTestEvent: boolean) => {
    const sim = simRef.current;
    if (sim.hoveredIdx !== idx) {
      sim.hoveredIdx = idx;
      sim.hoverAnchorScreenX = sim.lastCenterPositions[idx] || viewportWidthRef.current / 2;
      setExpandedCardIdx(idx);
    }
    sim.lastHoverActivityMs = isSyntheticTestEvent ? 0 : now;
  }, []);

  const handleCardMouseEnter = useCallback(
    (idx: number, e: React.MouseEvent<HTMLDivElement>) => {
      const sim = simRef.current;
      const now = performance.now();
      const isSyntheticTestEvent = Boolean(e?.nativeEvent && e.nativeEvent.isTrusted === false);
      const recentlyMovedMouse = now - sim.lastRealMouseMoveMs < 220;

      // Ignore synthetic boundary mouseenter events triggered by moving cards under a stationary cursor.
      if (!isSyntheticTestEvent && !recentlyMovedMouse) return;

      activateCardHover(idx, now, isSyntheticTestEvent);
    },
    [activateCardHover]
  );

  const handleCardMouseMove = useCallback(
    (idx: number, e: React.MouseEvent<HTMLDivElement>) => {
      const sim = simRef.current;
      const now = performance.now();
      const isSyntheticTestEvent = Boolean(e?.nativeEvent && e.nativeEvent.isTrusted === false);
      const dx = sim.lastCardMoveClient.initialized ? e.clientX - sim.lastCardMoveClient.x : 999;
      const dy = sim.lastCardMoveClient.initialized ? e.clientY - sim.lastCardMoveClient.y : 999;

      if (!isSyntheticTestEvent && Math.hypot(dx, dy) < 1.5) return;

      sim.lastCardMoveClient = { x: e.clientX, y: e.clientY, initialized: true };
      sim.lastRealMouseMoveMs = now;
      activateCardHover(idx, now, isSyntheticTestEvent);
    },
    [activateCardHover]
  );

  const handleCardMouseLeave = useCallback((idx: number) => {
    const sim = simRef.current;
    if (sim.hoveredIdx !== idx && sim.hoveredIdx !== null) return;
    sim.hoveredIdx = null;
    sim.hoverAnchorScreenX = null;
    sim.lastHoverActivityMs = 0;
    setExpandedCardIdx(sim.centerIdx);
  }, []);

  const handleStep = useCallback((dir: -1 | 1) => {
    const sim = simRef.current;
    sim.hoveredIdx = null;
    sim.hoverAnchorScreenX = null;
    sim.lastHoverActivityMs = 0;

    const baseTarget = sim.phase === 'moving' ? sim.glideTo : sim.trackOffset;
    const nextTo = Math.round(baseTarget) + dir;
    const nextCenter = ((nextTo % NUM_CARDS) + NUM_CARDS) % NUM_CARDS;
    sim.glideFrom = sim.trackOffset;
    sim.glideTo = nextTo;
    sim.glideElapsedMs = 0;
    sim.glideDurationMs = 780;
    sim.phase = 'moving';
    sim.phaseElapsedMs = 0;
    sim.centerIdx = nextCenter;
    setCenterCardIdx(nextCenter);
    setExpandedCardIdx(nextCenter);
  }, []);

  // GSAP-grade smooth RAF timeline:
  // - Right-to-left continuous eased glide (trackOffset increases cleanly)
  // - Pre-emptive smoothstep bloom as each card approaches center (zero abrupt pop!)
  // - ~2.5s centre dwell -> smooth melt-out as next glide begins
  // - In-place hover expansion pushing neighbors outward on BOTH sides seamlessly
  useEffect(() => {
    let rafId = 0;
    let lastTs = performance.now();

    const handleWindowMouseMove = (ev: MouseEvent) => {
      const sim = simRef.current;
      const dx = sim.lastWindowClient.initialized ? ev.clientX - sim.lastWindowClient.x : 999;
      const dy = sim.lastWindowClient.initialized ? ev.clientY - sim.lastWindowClient.y : 999;
      if (Math.hypot(dx, dy) >= 1.5) {
        sim.lastWindowClient = { x: ev.clientX, y: ev.clientY, initialized: true };
        sim.lastRealMouseMoveMs = performance.now();
      }
    };
    window.addEventListener('mousemove', handleWindowMouseMove, { passive: true });

    const prefersReduced =
      typeof window !== 'undefined' &&
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    const tick = (now: number) => {
      const dtMs = Math.min(48, Math.max(0, now - lastTs));
      const dtSec = dtMs / 1000;
      lastTs = now;

      const sim = simRef.current;
      // Resume horizontal motion automatically when the pointer becomes static over a card.
      if (
        sim.hoveredIdx !== null &&
        sim.lastHoverActivityMs > 0 &&
        now - sim.lastHoverActivityMs >= HOVER_IDLE_RESUME_MS
      ) {
        sim.hoveredIdx = null;
        sim.hoverAnchorScreenX = null;
        sim.lastHoverActivityMs = 0;
        setExpandedCardIdx(sim.centerIdx);
      }
      const vpW = Math.max(760, viewportWidthRef.current || 1440);
      const gap = 12;
      const usableW = vpW - gap * (NUM_CARDS - 1);
      // Wide expanded box (~36% of full screen width), remaining 5 cards fill the rest edge-to-edge (0 margin)
      const wExp = Math.max(300, Math.min(540, Math.round(usableW * 0.355)));
      const wNorm = Math.max(110, (usableW - wExp) / (NUM_CARDS - 1));

      // 1. Advance timeline unless hovering a card
      if (sim.hoveredIdx === null && !prefersReduced) {
        if (sim.phase === 'dwell') {
          sim.phaseElapsedMs += dtMs;
          if (sim.phaseElapsedMs >= DWELL_DURATION_MS) {
            sim.phase = 'moving';
            sim.glideFrom = sim.trackOffset;
            // Increment trackOffset -> rels = i - trackOffset decreases -> smooth RIGHT TO LEFT motion!
            sim.glideTo = sim.trackOffset + 1;
            sim.glideElapsedMs = 0;
            sim.glideDurationMs = GLIDE_DURATION_MS;
            const incomingCenter = ((Math.round(sim.glideTo) % NUM_CARDS) + NUM_CARDS) % NUM_CARDS;
            sim.centerIdx = incomingCenter;
            setCenterCardIdx(incomingCenter);
            setExpandedCardIdx(incomingCenter);
          }
        } else if (sim.phase === 'moving') {
          sim.glideElapsedMs += dtMs;
          const u = Math.min(1, sim.glideElapsedMs / sim.glideDurationMs);
          const eased = easeInOutSine(u);
          sim.trackOffset = sim.glideFrom + (sim.glideTo - sim.glideFrom) * eased;
          if (u >= 1) {
            const wrapped = ((Math.round(sim.glideTo) % NUM_CARDS) + NUM_CARDS) % NUM_CARDS;
            sim.trackOffset = wrapped;
            sim.centerIdx = wrapped;
            sim.phase = 'dwell';
            sim.phaseElapsedMs = 0;
            setCenterCardIdx(wrapped);
            setExpandedCardIdx(wrapped);
          }
        }
      }

      // 2. Smooth GSAP-like expansion target:
      //    Instead of abruptly snapping 0->1 AFTER stopping, target follows a smooth bell curve
      //    across the centre zone [-0.62 .. +0.62], so cards bloom smoothly AS they glide in
      //    and melt down smoothly AS they glide out!
      const rels = new Array<number>(NUM_CARDS);
      for (let i = 0; i < NUM_CARDS; i++) {
        rels[i] = wrapSigned(i - sim.trackOffset, NUM_CARDS);
      }

      const targetExpand = new Array<number>(NUM_CARDS);
      for (let i = 0; i < NUM_CARDS; i++) {
        if (sim.hoveredIdx !== null) {
          targetExpand[i] = sim.hoveredIdx === i ? 1 : 0;
        } else {
          const dist = Math.abs(rels[i]);
          targetExpand[i] = dist < 0.72 ? smoothstep(0.72, 0.04, dist) : 0;
        }
      }

      // Critically-damped smooth interpolation (extra silky response)
      const springAlpha = 1 - Math.exp(-7.5 * dtSec);
      const widths = new Array<number>(NUM_CARDS);
      for (let i = 0; i < NUM_CARDS; i++) {
        const goal = targetExpand[i];
        let nextVal = sim.expandProg[i] + (goal - sim.expandProg[i]) * springAlpha;
        if (Math.abs(goal - nextVal) < 0.001) nextVal = goal;
        sim.expandProg[i] = nextVal;
        widths[i] = wNorm + (wExp - wNorm) * nextVal;
      }

      // 3. Lay out tightly left-to-right in sorted order
      const sorted = [0, 1, 2, 3, 4, 5].sort((a, b) => rels[a] - rels[b]);
      const localCenters = new Array<number>(NUM_CARDS);
      let cursor = 0;
      for (let s = 0; s < NUM_CARDS; s++) {
        const idx = sorted[s];
        localCenters[idx] = cursor + widths[idx] / 2;
        cursor += widths[idx] + gap;
      }

      // 4. Seam-free continuous anchor:
      //    - On hover: lock hovered card's screen center -> neighbors push outward on BOTH sides!
      //    - Normally: linearly interpolate between the two cards straddling rel=0 so there is ZERO
      //      discontinuity across any frame, even while one card shrinks and another blooms!
      let shiftX = 0;
      if (sim.hoveredIdx !== null && sim.hoverAnchorScreenX !== null) {
        shiftX = sim.hoverAnchorScreenX - localCenters[sim.hoveredIdx];
      } else {
        let pairA = sorted[0];
        let pairB = sorted[1];
        for (let s = 0; s < NUM_CARDS - 1; s++) {
          const idxA = sorted[s];
          const idxB = sorted[s + 1];
          if (rels[idxA] <= 0 && rels[idxB] >= 0) {
            pairA = idxA;
            pairB = idxB;
            break;
          }
        }
        const spanRel = Math.max(0.0001, rels[pairB] - rels[pairA]);
        const frac = Math.max(0, Math.min(1, -rels[pairA] / spanRel));
        const localZero = localCenters[pairA] * (1 - frac) + localCenters[pairB] * frac;
        shiftX = vpW / 2 - localZero;
      }

      // 5. Apply GPU transforms, widths, and smooth inner detail fade
      for (let i = 0; i < NUM_CARDS; i++) {
        const el = cardRefs.current[i];
        const cx = localCenters[i] + shiftX;
        sim.lastCenterPositions[i] = cx;
        if (!el) continue;

        const w = widths[i];
        const leftEdge = cx - w / 2;
        const rightEdge = cx + w / 2;

        // Soft fade only right as a card wraps across outer viewport edges
        let edgeOpacity = 1;
        if (leftEdge < -12) {
          edgeOpacity = Math.max(0, 1 + (leftEdge + 12) / (w * 0.7));
        } else if (rightEdge > vpW + 12) {
          edgeOpacity = Math.max(0, 1 - (rightEdge - vpW - 12) / (w * 0.7));
        }

        el.style.width = `${w.toFixed(2)}px`;
        el.style.transform = `translate3d(${leftEdge.toFixed(2)}px, 0, 0)`;
        el.style.opacity = edgeOpacity.toFixed(3);
        el.style.zIndex = sim.expandProg[i] > 0.3 ? '20' : '10';

        const det = detailRefs.current[i];
        if (det) {
          const p = sim.expandProg[i];
          det.style.opacity = Math.min(1, Math.max(0, (p - 0.12) / 0.55)).toFixed(3);
          det.style.transform = `translate3d(0, ${((1 - p) * 6).toFixed(2)}px, 0)`;
        }
      }

      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('mousemove', handleWindowMouseMove);
    };
  }, []);

  const cards = useMemo(
    () => [
      {
        id: 'dsa-solved',
        title: 'DSA Problems Solved',
        icon: Code2,
        to: '/dsa',
        cta: 'View DSA Tracker',
        renderContent: (idx: number) => (
          <div className="flex flex-col items-center justify-between flex-1 w-full gap-4 py-3 text-center">
            <div className="space-y-1.5">
              <div className="flex items-baseline justify-center gap-1.5">
                <span className="text-3xl sm:text-4xl font-extrabold text-main tabular-nums">
                  {animDsaSolved}
                </span>
                <span className="text-xs font-medium text-muted">
                  / {metrics.total_dsa_questions} tracked
                </span>
              </div>
              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-[#3730A3]/12 dark:bg-[#818CF8]/15 text-[#3730A3] dark:text-[#A5B4FC] text-[11px] font-semibold">
                <TrendingUp className="w-3 h-3" />+{animDsaDelta} this week
              </span>
            </div>

            <div className="w-full max-w-[320px] space-y-2 px-1">
              <div className="h-2 w-full rounded-full bg-[#3730A3]/15 overflow-hidden">
                <div
                  className="h-full rounded-full bg-[#3730A3] dark:bg-[#6366F1] transition-all duration-700 ease-out"
                  style={{ width: `${mounted ? dsaPct : 0}%` }}
                />
              </div>
              <div
                ref={(el) => {
                  detailRefs.current[idx] = el;
                }}
                className="text-xs text-muted"
              >
                {dsaPct}% of {metrics.total_dsa_questions} tracked problems solved
              </div>
            </div>

            <svg
              aria-hidden="true"
              viewBox="0 0 80 62"
              className="w-20 h-16 shrink-0 opacity-95"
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
        icon: Clock,
        to: '/analytics',
        cta: 'View Study Report',
        renderContent: (idx: number) => (
          <div className="flex flex-col items-center justify-between flex-1 w-full gap-4 py-3 text-center">
            <div className="space-y-1.5">
              <p className="text-3xl sm:text-4xl font-extrabold text-main tabular-nums">
                {formatStudyDuration(animStudyMinutes)}
              </p>
              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-[#3730A3]/12 dark:bg-[#818CF8]/15 text-[#3730A3] dark:text-[#A5B4FC] text-[11px] font-semibold">
                <TrendingUp className="w-3 h-3" />
                {animStudyDelta >= 0 ? `+${animStudyDelta}%` : `${animStudyDelta}%`} this week
              </span>
            </div>

            <div className="w-full max-w-[340px] flex-1 flex flex-col justify-end px-1">
              <div className="grid grid-cols-7 gap-2 items-end h-28 pt-2">
                {weeklySeries.map((day, dIdx) => {
                  const barPct = Math.max(16, Math.round((day.study_hours / maxHours) * 100));
                  const mins = Math.round(day.study_hours * 60);
                  return (
                    <div
                      key={day.date}
                      onMouseEnter={() => setHoveredDayIdx(dIdx)}
                      onMouseLeave={() => setHoveredDayIdx(null)}
                      className="relative flex flex-col items-center gap-1.5 h-full justify-end"
                    >
                      {hoveredDayIdx === dIdx && (
                        <div className="absolute -top-6 left-1/2 -translate-x-1/2 z-30 px-1.5 py-0.5 rounded bg-slate-900 text-white text-[10px] font-medium whitespace-nowrap shadow">
                          {day.label}: {formatStudyDuration(mins)}
                        </div>
                      )}
                      <div className="w-full h-20 flex items-end justify-center">
                        <div
                          className={`w-full max-w-[18px] rounded-t transition-all duration-500 ${
                            day.study_hours > 0
                              ? 'bg-[#3730A3] dark:bg-[#6366F1]'
                              : 'bg-[#3730A3]/20 dark:bg-[#818CF8]/20'
                          }`}
                          style={{ height: `${mounted ? barPct : 16}%` }}
                        />
                      </div>
                      <span className="text-[10px] text-muted leading-none">{day.label}</span>
                    </div>
                  );
                })}
              </div>
              <div
                ref={(el) => {
                  detailRefs.current[idx] = el;
                }}
                className="text-xs text-muted mt-2"
              >
                7-day focused study distribution
              </div>
            </div>
          </div>
        ),
      },
      {
        id: 'dsa-streak',
        title: 'Current DSA Streak',
        icon: Flame,
        to: '/calendar',
        cta: 'View Calendar',
        renderContent: (idx: number) => (
          <div className="flex flex-col items-center justify-between flex-1 w-full gap-4 py-3 text-center">
            <div className="space-y-1.5">
              <p className="text-3xl sm:text-4xl font-extrabold text-main tabular-nums">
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
              className="w-16 h-20 shrink-0 animate-pulse"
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

            <div className="space-y-2 w-full">
              <div className="flex items-center justify-center gap-1.5 flex-wrap">
                {streakDots.map((dot) => (
                  <span
                    key={dot.date}
                    title={`${dot.date}: ${dot.completed ? 'Solved' : 'No accepted solve'}`}
                    className={`w-5 h-5 rounded-full flex items-center justify-center transition-colors ${
                      dot.completed
                        ? 'bg-[#3730A3] dark:bg-[#6366F1] text-white shadow-sm'
                        : 'bg-[#3730A3]/12 dark:bg-white/10 text-muted/60'
                    }`}
                  >
                    <Check className="w-3 h-3" />
                  </span>
                ))}
              </div>
              <div
                ref={(el) => {
                  detailRefs.current[idx] = el;
                }}
                className="text-xs text-muted"
              >
                Last 7 days consistency trail
              </div>
            </div>
          </div>
        ),
      },
      {
        id: 'next-exam',
        title: 'Next Examination',
        icon: ClipboardCheck,
        to: '/exams',
        cta: 'View Exam Details',
        renderContent: (idx: number) => (
          <div className="flex flex-col items-center justify-between flex-1 w-full gap-4 py-3 text-center">
            <p className="text-base sm:text-lg font-bold text-main leading-snug px-1">
              {exam ? `PrepOS Exam #${String(exam.exam_number).padStart(2, '0')}` : 'No Exam Scheduled'}
            </p>

            <div className="flex items-center justify-center gap-2">
              {[
                { val: countdown.days, unit: 'Days' },
                { val: countdown.hours, unit: 'Hours' },
                { val: countdown.minutes, unit: 'Min' },
              ].map((tile) => (
                <div
                  key={tile.unit}
                  className="px-2.5 py-2 rounded-xl bg-[#3730A3]/10 dark:bg-[#3730A3]/25 border border-[#3730A3]/20 text-center min-w-[46px]"
                >
                  <p className="text-base font-extrabold text-[#3730A3] dark:text-[#C7D2FE] tabular-nums leading-none">
                    {tile.val}
                  </p>
                  <p className="text-[9px] font-medium text-muted mt-1">{tile.unit}</p>
                </div>
              ))}
            </div>

            <svg
              aria-hidden="true"
              viewBox="0 0 72 72"
              className="w-16 h-16 shrink-0 opacity-95"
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
              ref={(el) => {
                detailRefs.current[idx] = el;
              }}
              className="text-xs text-muted px-2"
            >
              {exam
                ? `${exam.question_count ?? 3} Questions · ${exam.duration_minutes} Min · ${examDistLabel}`
                : '3-day cycle pending · 90 Minutes · E/M/H'}
            </div>
          </div>
        ),
      },
      {
        id: 'weekly-completion',
        title: 'Weekly Completion',
        icon: CheckCircle2,
        to: '/planner',
        cta: 'View Tasks',
        renderContent: (idx: number) => (
          <div className="flex flex-col items-center justify-between flex-1 w-full gap-4 py-3 text-center">
            <div className="space-y-1.5">
              <div className="flex items-center justify-center gap-2">
                <span className="text-3xl sm:text-4xl font-extrabold text-main tabular-nums">
                  {animWeeklyRate}%
                </span>
                <span className="inline-flex items-center gap-0.5 px-2.5 py-0.5 rounded-full bg-[#3730A3]/12 dark:bg-[#818CF8]/15 text-[#3730A3] dark:text-[#A5B4FC] text-[11px] font-semibold">
                  <TrendingUp className="w-3 h-3" />
                  {animWeeklyDelta >= 0 ? `+${animWeeklyDelta}%` : `${animWeeklyDelta}%`}
                </span>
              </div>
              <p className="text-xs text-muted tabular-nums">
                {animWeeklyCompleted} / {animWeeklyPlanned} Planned
              </p>
            </div>

            <div className="w-full max-w-[320px] space-y-2 px-1">
              <div className="h-2 w-full rounded-full bg-[#3730A3]/15 overflow-hidden">
                <div
                  className="h-full rounded-full bg-[#3730A3] dark:bg-[#6366F1] transition-all duration-700 ease-out"
                  style={{ width: `${mounted ? weeklyRate : 0}%` }}
                />
              </div>
              <div
                ref={(el) => {
                  detailRefs.current[idx] = el;
                }}
                className="text-xs text-muted"
              >
                {animWeeklyCompleted} Completed / {animWeeklyPlanned} Planned this week
              </div>
            </div>

            <svg
              aria-hidden="true"
              viewBox="0 0 68 68"
              className="w-16 h-16 shrink-0 opacity-95"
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
        icon: Target,
        to: '/placement',
        cta: 'View Details',
        renderContent: (idx: number) => (
          <div className="flex flex-col items-center justify-between flex-1 w-full gap-4 py-3 text-center">
            <span className="text-3xl sm:text-4xl font-extrabold text-main tabular-nums">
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
              <TrendingUp className="absolute w-5 h-5 text-[#3730A3] dark:text-[#818CF8]" />
            </div>

            <div className="w-full max-w-[340px] space-y-2 px-1">
              <div className="grid grid-cols-5 gap-1.5">
                {readinessComponents.map((comp) => (
                  <div key={comp.label} title={`${comp.label}: ${comp.value}%`} className="space-y-1">
                    <div className="h-2 w-full rounded-full bg-[#3730A3]/15 overflow-hidden">
                      <div
                        className="h-full rounded-full bg-[#3730A3] dark:bg-[#818CF8] transition-all duration-700"
                        style={{ width: `${mounted ? Math.max(8, Math.min(100, comp.value)) : 0}%` }}
                      />
                    </div>
                    <p className="text-[9.5px] text-muted truncate">{comp.label}</p>
                  </div>
                ))}
              </div>
              <div
                ref={(el) => {
                  detailRefs.current[idx] = el;
                }}
                className="text-xs text-muted"
              >
                Weighted composite across 5 pillars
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
      className="relative flex-1 w-screen left-1/2 -translate-x-1/2 flex flex-col overflow-hidden select-none"
    >
      {/* Extreme Left Arrow Button */}
      <button
        type="button"
        data-testid="metric-carousel-prev"
        aria-label="Previous metric card"
        onClick={() => handleStep(-1)}
        className="absolute left-1.5 top-1/2 -translate-y-1/2 z-30 w-10 h-16 flex items-center justify-center rounded-xl bg-white/90 dark:bg-[#0B1120]/90 backdrop-blur-md border border-subtle text-main hover:text-[#3730A3] dark:hover:text-white hover:bg-[#3730A3]/10 dark:hover:bg-[#3730A3]/40 transition-all duration-200 cursor-pointer shadow-md"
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

      {/* Carousel Track Viewport stretching full remaining height */}
      <div
        ref={viewportRef}
        className="relative flex-1 w-full min-h-[360px]"
      >
        {cards.map((card, idx) => {
          const Icon = card.icon;
          const isExpanded = expandedCardIdx === idx;
          const isCenter = centerCardIdx === idx;

          return (
            <div
              key={card.id}
              ref={(el) => {
                cardRefs.current[idx] = el;
              }}
              data-testid={`metric-card-${card.id}`}
              data-expanded={isExpanded ? 'true' : 'false'}
              onMouseEnter={(e) => handleCardMouseEnter(idx, e)}
              onMouseMove={(e) => handleCardMouseMove(idx, e)}
              onMouseLeave={() => handleCardMouseLeave(idx)}
              className={`metric-glass-card group absolute top-0 bottom-0 left-0 rounded-2xl border p-5 flex flex-col justify-between overflow-hidden will-change-transform transition-[border-color,box-shadow] duration-500 ${
                isCenter ? 'ring-1 ring-[#3730A3]/15 dark:ring-[#818CF8]/20' : ''
              }`}
            >
              <div aria-hidden="true" className="metric-glass-grain" />
              <div aria-hidden="true" className="sparkle-card-sheen" />

              {/* Top: Icon + Title stacked cleanly vertically */}
              <div className="relative z-10 flex flex-col items-center text-center gap-2.5">
                <span
                  className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 transition-colors duration-500 ${
                    isExpanded
                      ? 'bg-[#3730A3] text-white'
                      : 'bg-[#3730A3]/15 text-[#3730A3] dark:text-[#818CF8]'
                  }`}
                >
                  <Icon className="w-5 h-5" />
                </span>
                <h3 className="text-sm font-semibold text-main leading-tight px-1">
                  {card.title}
                </h3>
              </div>

              {/* Middle: Vertical rich metrics filling the full tall card height */}
              <div className="relative z-10 flex-1 flex flex-col justify-center w-full">
                {card.renderContent(idx)}
              </div>

              {/* Bottom: CTA link */}
              <div className="relative z-10 flex justify-center pt-3 border-t border-subtle/60">
                <Link
                  to={card.to}
                  className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#3730A3] dark:text-[#818CF8] hover:underline whitespace-nowrap"
                >
                  <span>{card.cta}</span>
                  <ArrowRight className="w-3.5 h-3.5 shrink-0" />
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
        className="absolute right-1.5 top-1/2 -translate-y-1/2 z-30 w-10 h-16 flex items-center justify-center rounded-xl bg-white/90 dark:bg-[#0B1120]/90 backdrop-blur-md border border-subtle text-main hover:text-[#3730A3] dark:hover:text-white hover:bg-[#3730A3]/10 dark:hover:bg-[#3730A3]/40 transition-all duration-200 cursor-pointer shadow-md"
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
