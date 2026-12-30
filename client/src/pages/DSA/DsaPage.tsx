import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowRight,
  BookOpen,
  Brain,
  CalendarDays,
  Check,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Code2,
  ExternalLink,
  Filter,
  Flame,
  Lock,
  Play,
  Search,
  Star,
  Upload,
  UserMinus,
  X,
} from 'lucide-react';
import { api, ensureCsrfToken } from '../../services/api';
import { useToastStore } from '../../store/toastStore';
import { useCoinStore } from '../../store/coinStore';
import { useNotificationStore } from '../../store/notificationStore';
import { QUESTION_STATUS_META, QUESTION_STATUS_OPTIONS } from '../../constants/dsaStatus';
import dsaBootcampHeroBg from '../../images/dsa-bootcamp-hero.jpg';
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
import { SmoothSelect } from '../../components/common/SmoothSelect';
import { Pagination } from '../../components/common/Pagination';
import {
  CodeWorkbench,
} from '../../components/dsa/CodeWorkbench';

type DsaTab = 'today' | 'roadmap' | 'library' | 'compiler' | 'resources';

const HOLD_REGISTER_MS = 1500;

const DIFF_META: Record<QuestionDifficulty, { label: string; badge: 'success' | 'warning' | 'error' }> = {
  easy: { label: 'Easy', badge: 'success' },
  moderate: { label: 'Medium', badge: 'warning' },
  hard: { label: 'Hard', badge: 'error' },
};

function formatPhaseTitle(rawTitle: string | undefined, phaseNum: number): string {
  if (!rawTitle) return `Phase-${phaseNum}`;
  return rawTitle.replace(/^Week[\s\-_]*(\d+)/i, 'Phase-$1');
}

function buildDayPages(current: number, maxDay: number): Array<number | 'ellipsis'> {
  if (maxDay <= 6) {
    return Array.from({ length: maxDay }, (_, i) => i + 1);
  }
  const pages = new Set<number>([1, 2, 3, current - 1, current, current + 1, maxDay]);
  const sorted = Array.from(pages)
    .filter((d) => d >= 1 && d <= maxDay)
    .sort((a, b) => a - b);
  const out: Array<number | 'ellipsis'> = [];
  let prev = 0;
  for (const d of sorted) {
    if (d - prev > 1) out.push('ellipsis');
    out.push(d);
    prev = d;
  }
  return out;
}

export function DsaPage() {
  const pushToast = useToastStore((s) => s.push);
  const [searchParams, setSearchParams] = useSearchParams();

  const initialTab = (searchParams.get('tab') as DsaTab) || 'today';
  const [tab, setTab] = useState<DsaTab>(
    ['today', 'roadmap', 'library', 'compiler', 'resources'].includes(initialTab) ? initialTab : 'today'
  );
  const [hoveredTab, setHoveredTab] = useState<DsaTab | null>(null);
  const tabBtnRefs = useRef<Partial<Record<DsaTab, HTMLButtonElement | null>>>({});
  const [activePillRect, setActivePillRect] = useState({
    left: 0,
    top: 0,
    width: 0,
    height: 0,
    visible: false,
  });
  const [hoverPillRect, setHoverPillRect] = useState({
    left: 0,
    top: 0,
    width: 0,
    height: 0,
    visible: false,
  });
  const [overview, setOverview] = useState<DsaCourseOverview | null>(null);
  const [loading, setLoading] = useState(true);
  const [starting, setStarting] = useState(false);
  const [deregistering, setDeregistering] = useState(false);
  const [deregisterModalOpen, setDeregisterModalOpen] = useState(false);

  const [registerHoldProgress, setRegisterHoldProgress] = useState(0);
  const [isHoldingRegister, setIsHoldingRegister] = useState(false);
  const registerHoldTimerRef = useRef<number | null>(null);

  const [deregisterHoldProgress, setDeregisterHoldProgress] = useState(0);
  const [isHoldingDeregister, setIsHoldingDeregister] = useState(false);
  const deregisterHoldTimerRef = useRef<number | null>(null);

  const [dayJumpInput, setDayJumpInput] = useState('1');

  // Registration checklist acknowledgements (all 3 required before Register unlocks)
  const [agreeTimerRule, setAgreeTimerRule] = useState(false);
  const [agreeCourseRules, setAgreeCourseRules] = useState(false);
  const [agreeTerms, setAgreeTerms] = useState(false);
  const [jitterTick, setJitterTick] = useState(0);
  const allAgreementsChecked = agreeTimerRule && agreeCourseRules && agreeTerms;

  const [selectedDay, setSelectedDay] = useState<number | null>(null);
  const [selectedPhase, setSelectedPhase] = useState<number | null>(null);
  const [editingNoteId, setEditingNoteId] = useState<number | null>(null);
  const [noteDraft, setNoteDraft] = useState('');
  const [updatingQuestionId, setUpdatingQuestionId] = useState<number | null>(null);

  // Question Library state (always populated, filters: name, topic, difficulty, phase, status, sort)
  const [libItems, setLibItems] = useState<LibraryQuestion[]>([]);
  const [libTopics, setLibTopics] = useState<string[]>([]);
  const [libLoading, setLibLoading] = useState(false);
  const [libPage, setLibPage] = useState(1);
  const [libTotalPages, setLibTotalPages] = useState(1);
  const [libTotal, setLibTotal] = useState(0);
  const [libSearch, setLibSearch] = useState(searchParams.get('search') || '');
  const [libDifficulty, setLibDifficulty] = useState(searchParams.get('difficulty') || '');
  const [libStatus, setLibStatus] = useState(searchParams.get('status') || '');
  const [libPhase, setLibPhase] = useState(searchParams.get('phase') || '');
  const [libTopic, setLibTopic] = useState(searchParams.get('topic') || '');
  const [libSort, setLibSort] = useState(searchParams.get('sort') || 'day_asc');

  const switchTab = (nextTab: DsaTab) => {
    setTab(nextTab);
    const nextParams = new URLSearchParams(searchParams);
    nextParams.set('tab', nextTab);
    setSearchParams(nextParams, { replace: true });
  };

  const openLibraryWithFilters = (opts?: { phase?: string; topic?: string }) => {
    if (opts?.phase !== undefined) setLibPhase(opts.phase);
    if (opts?.topic !== undefined) setLibTopic(opts.topic);
    const nextParams = new URLSearchParams();
    nextParams.set('tab', 'library');
    if (opts?.phase) nextParams.set('phase', opts.phase);
    if (opts?.topic) nextParams.set('topic', opts.topic);
    setSearchParams(nextParams, { replace: true });
    setTab('library');
  };

  const loadCourse = async (phaseParam?: number | null, dayParam?: number | null) => {
    setLoading(true);
    try {
      const params: Record<string, number> = {};
      if (phaseParam) params.week = phaseParam;
      if (dayParam) params.day = dayParam;
      const res = await api.get('/dsa/course', { params });
      const data = res.data?.data as DsaCourseOverview;
      setOverview(data);
      setSelectedDay(data.journey.active_day_number);
      setDayJumpInput(String(data.journey.active_day_number));
      setSelectedPhase(data.journey.active_week_number);
    } catch {
      pushToast({ variant: 'error', title: 'Could not load 12-Phase DSA course' });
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
          limit: 25,
          search: libSearch || undefined,
          difficulty: libDifficulty || undefined,
          status: libStatus || undefined,
          phase: libPhase || undefined,
          topic: libTopic || undefined,
          sort: libSort || undefined,
        },
      });
      const payload = res.data?.data;
      setLibItems(payload?.items ?? []);
      if (Array.isArray(payload?.meta?.topics)) {
        setLibTopics(payload.meta.topics);
      }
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
    return () => {
      if (registerHoldTimerRef.current !== null) {
        window.clearInterval(registerHoldTimerRef.current);
      }
      if (deregisterHoldTimerRef.current !== null) {
        window.clearInterval(deregisterHoldTimerRef.current);
      }
    };
  }, []);

  useEffect(() => {
    const qParam = searchParams.get('search');
    const tabParam = searchParams.get('tab') as DsaTab | null;
    if (qParam !== null) {
      setLibSearch(qParam);
    }
    if (tabParam && ['today', 'roadmap', 'library', 'compiler', 'resources'].includes(tabParam)) {
      setTab(tabParam);
    }
  }, [searchParams]);

  useEffect(() => {
    if (tab !== 'library') return;
    const timer = window.setTimeout(() => {
      void loadLibrary(1);
    }, 180);
    return () => window.clearTimeout(timer);
  }, [tab, libSearch, libDifficulty, libStatus, libPhase, libTopic, libSort]);

  useLayoutEffect(() => {
    const measureTabs = () => {
      const activeEl = tabBtnRefs.current[tab];
      if (activeEl && activeEl.offsetWidth > 0) {
        setActivePillRect({
          left: activeEl.offsetLeft,
          top: activeEl.offsetTop,
          width: activeEl.offsetWidth,
          height: activeEl.offsetHeight,
          visible: true,
        });
      }
      const hoverEl = hoveredTab ? tabBtnRefs.current[hoveredTab] : null;
      if (hoverEl && hoverEl.offsetWidth > 0) {
        setHoverPillRect({
          left: hoverEl.offsetLeft,
          top: hoverEl.offsetTop,
          width: hoverEl.offsetWidth,
          height: hoverEl.offsetHeight,
          visible: true,
        });
      } else {
        setHoverPillRect((prev) => ({ ...prev, visible: false }));
      }
    };
    measureTabs();
    window.addEventListener('resize', measureTabs);
    return () => window.removeEventListener('resize', measureTabs);
  }, [tab, hoveredTab, overview?.journey.active_day_number, overview?.track.total_weeks]);

  const syncNotifCount = (unread: unknown) => {
    if (typeof unread === 'number') {
      useNotificationStore.getState().setUnreadCount(unread);
    } else {
      void useNotificationStore.getState().fetchUnreadCount();
    }
  };

  const handleStartJourney = async () => {
    setStarting(true);
    try {
      await ensureCsrfToken();
      const res = await api.post('/dsa/course/start');
      const data = res.data?.data as DsaCourseOverview & { unread_notifications?: number };
      setOverview(data);
      setSelectedDay(data.journey.active_day_number);
      setDayJumpInput(String(data.journey.active_day_number));
      setSelectedPhase(data.journey.active_week_number);
      syncNotifCount(data?.unread_notifications);
      pushToast({
        variant: 'success',
        title: 'Registered for DSA Bootcamp Course!',
        description: 'Day 1 begins today! Good-luck confirmation email & notification sent.',
      });
    } catch {
      pushToast({ variant: 'error', title: 'Could not register for DSA Bootcamp Course' });
    } finally {
      setStarting(false);
    }
  };

  const handleDeregisterJourney = async () => {
    setDeregistering(true);
    try {
      await ensureCsrfToken();
      const res = await api.post('/dsa/course/deregister');
      const data = res.data?.data as DsaCourseOverview & { unread_notifications?: number };
      setOverview(data);
      setSelectedDay(1);
      setSelectedPhase(1);
      setTab('today');
      setAgreeTimerRule(false);
      setAgreeCourseRules(false);
      setAgreeTerms(false);
      setDeregisterModalOpen(false);
      syncNotifCount(data?.unread_notifications);
      pushToast({
        variant: 'warning',
        title: 'Deregistered from DSA Bootcamp Course',
        description: 'All course progress was reset. Re-registering will start again from Day 1.',
      });
    } catch {
      pushToast({ variant: 'error', title: 'Could not deregister from course' });
    } finally {
      setDeregistering(false);
    }
  };

  const cancelRegisterHold = () => {
    if (registerHoldTimerRef.current !== null) {
      window.clearInterval(registerHoldTimerRef.current);
      registerHoldTimerRef.current = null;
    }
    setIsHoldingRegister(false);
    setRegisterHoldProgress(0);
  };

  const startRegisterHold = () => {
    if (starting) return;
    if (!allAgreementsChecked) {
      setJitterTick((t) => t + 1);
      return;
    }
    if (registerHoldTimerRef.current !== null) {
      window.clearInterval(registerHoldTimerRef.current);
    }
    const startAt = Date.now();
    setIsHoldingRegister(true);
    setRegisterHoldProgress(5);

    registerHoldTimerRef.current = window.setInterval(() => {
      const elapsed = Date.now() - startAt;
      const pct = Math.min(100, Math.round((elapsed / HOLD_REGISTER_MS) * 100));
      setRegisterHoldProgress(pct);
      if (elapsed >= HOLD_REGISTER_MS) {
        if (registerHoldTimerRef.current !== null) {
          window.clearInterval(registerHoldTimerRef.current);
          registerHoldTimerRef.current = null;
        }
        setIsHoldingRegister(false);
        setRegisterHoldProgress(0);
        void handleStartJourney();
      }
    }, 30);
  };

  const cancelDeregisterHold = () => {
    if (deregisterHoldTimerRef.current !== null) {
      window.clearInterval(deregisterHoldTimerRef.current);
      deregisterHoldTimerRef.current = null;
    }
    setIsHoldingDeregister(false);
    setDeregisterHoldProgress(0);
  };

  const closeDeregisterModal = () => {
    if (deregistering) return;
    cancelDeregisterHold();
    setDeregisterModalOpen(false);
  };

  const startDeregisterHold = () => {
    if (deregistering) return;
    if (deregisterHoldTimerRef.current !== null) {
      window.clearInterval(deregisterHoldTimerRef.current);
    }
    const startAt = Date.now();
    setIsHoldingDeregister(true);
    setDeregisterHoldProgress(5);

    deregisterHoldTimerRef.current = window.setInterval(() => {
      const elapsed = Date.now() - startAt;
      const pct = Math.min(100, Math.round((elapsed / HOLD_REGISTER_MS) * 100));
      setDeregisterHoldProgress(pct);
      if (elapsed >= HOLD_REGISTER_MS) {
        if (deregisterHoldTimerRef.current !== null) {
          window.clearInterval(deregisterHoldTimerRef.current);
          deregisterHoldTimerRef.current = null;
        }
        setIsHoldingDeregister(false);
        setDeregisterHoldProgress(0);
        void handleDeregisterJourney();
      }
    }, 30);
  };

  const handleStatusChange = async (
    questionId: number | null,
    nextStatus: QuestionStatus,
    notesOverride?: string
  ) => {
    if (!questionId) {
      pushToast({
        variant: 'info',
        title: 'Loading question record',
        description: 'Please refresh once to sync your question profile.',
      });
      return;
    }

    setUpdatingQuestionId(questionId);
    try {
      await ensureCsrfToken();
      const res = await api.patch(`/dsa/questions/${questionId}`, {
        status: nextStatus,
        ...(notesOverride !== undefined ? { personal_notes: notesOverride } : {}),
      });
      useCoinStore.getState().syncFromPayload(res.data?.data?.pos_coins);
      syncNotifCount(res.data?.data?.unread_notifications);
      pushToast({
        variant: nextStatus === 'skipped' ? 'warning' : 'success',
        title:
          nextStatus === 'skipped'
            ? 'Exercise marked Skipped'
            : nextStatus === 'solved'
              ? 'Marked solved!'
              : 'Progress saved',
        description:
          nextStatus === 'skipped'
            ? 'A minimal POS Coin penalty applies for skipped daily exercises and has been logged in Notifications.'
            : undefined,
      });
      await loadCourse(selectedPhase, selectedDay);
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

  const clearLibraryFilters = () => {
    setLibSearch('');
    setLibDifficulty('');
    setLibStatus('');
    setLibPhase('');
    setLibTopic('');
    setLibSort('day_asc');
  };

  const hasActiveLibraryFilters = Boolean(
    libSearch || libDifficulty || libStatus || libPhase || libTopic || libSort !== 'day_asc'
  );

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
        description="Upload your phase-wise Excel planner in Question Planner to generate daily sets."
      />
    );
  }

  const { track, journey, active_day, weeks: phases, active_week_days } = overview;
  const maxUnlockedDay = Math.min(
    track.total_days,
    journey.max_unlocked_day ?? journey.current_day_number + 3
  );
  const unlockedDayPages = buildDayPages(active_day?.day_number ?? 1, maxUnlockedDay);

  const handleDayJumpSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const parsed = Number.parseInt(dayJumpInput.trim(), 10);
    if (Number.isNaN(parsed) || parsed < 1) {
      pushToast({
        variant: 'info',
        title: 'Enter a valid Day number',
        description: `Choose any Day between 1 and ${maxUnlockedDay}.`,
      });
      return;
    }
    if (parsed > maxUnlockedDay) {
      pushToast({
        variant: 'warning',
        title: 'Unlocks till next consecutive 3 days ahead',
        description: `You can review Days 1–${journey.current_day_number} freely and preview up to Day ${maxUnlockedDay}.`,
      });
      setDayJumpInput(String(active_day?.day_number ?? journey.current_day_number));
      return;
    }
    void loadCourse(null, parsed);
  };

  const displayCourseHeading = /12-(Week|Phase)/i.test(track.title)
    ? 'DSA Bootcamp Course'
    : track.title;
  const checkedAgreementsCount =
    Number(agreeTimerRule) + Number(agreeCourseRules) + Number(agreeTerms);

  return (
    <div className="space-y-6">
      {/* Top DSA Bootcamp Course Hero Banner with Custom Background Image & Interactive Enrollment Panel */}
      <div className="relative z-20 rounded-3xl overflow-hidden shadow-xl border border-[#3730A3]/30 dark:border-indigo-400/25 text-white p-5 sm:p-6 lg:p-7">
        {/* Background artwork + smooth contrast scrim + subtle glass grain */}
        <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden rounded-3xl">
          <img
            src={dsaBootcampHeroBg}
            alt=""
            className="w-full h-full object-cover object-center"
          />
          <div
            className="absolute inset-0"
            style={{
              background:
                'linear-gradient(118deg, rgba(15, 23, 42, 0.88) 0%, rgba(30, 27, 75, 0.76) 52%, rgba(49, 46, 129, 0.62) 100%)',
            }}
          />
          <div className="metric-glass-grain" />
        </div>

        <div className="relative z-10 grid grid-cols-1 lg:grid-cols-[1.15fr_1fr] gap-6 lg:gap-8 items-center">
          {/* Left Column: Course Badges, Title, Description & Interactive Feature Pills */}
          <div className="space-y-3.5">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center px-3 py-1 rounded-full text-xs font-semibold bg-white/15 backdrop-blur-sm border border-white/25 text-white">
                {track.total_weeks}-Phase Course
              </span>
              <span className="inline-flex items-center px-3 py-1 rounded-full text-xs font-semibold bg-white/15 backdrop-blur-sm border border-white/25 text-white">
                {track.total_days} Days · {track.total_questions} Questions
              </span>
              {journey.started && (
                <span className="inline-flex items-center gap-1 px-3 py-1 rounded-full text-xs font-semibold bg-emerald-500/25 backdrop-blur-sm border border-emerald-300/40 text-emerald-100">
                  <Flame className="w-3.5 h-3.5" />
                  Day {journey.current_day_number} Active
                </span>
              )}
            </div>

            <h1 className="text-2xl sm:text-3xl font-extrabold text-white tracking-tight">
              {displayCourseHeading}
            </h1>

            <p className="text-sm text-indigo-100/85 max-w-xl leading-relaxed">
              {journey.started
                ? `Started on ${journey.started_date}. Each day gives up to 3 topic-wise problems (1 Easy, 1 Medium, 1 Hard approximated per phase).`
                : 'Topic-wise 12-phase customized roadmap (5–10 days per phase). Start whenever ready & that day becomes Day 1.'}
            </p>

            {/* Quick interactive highlight chips */}
            <div className="flex flex-wrap items-center gap-2 pt-1">
              <button
                type="button"
                onClick={() => switchTab('today')}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white/10 hover:bg-white/20 border border-white/20 text-xs font-medium text-indigo-50 transition-colors cursor-pointer"
              >
                <Brain className="w-3.5 h-3.5 text-indigo-200" />
                Daily 3-Problem Engine
              </button>
              <button
                type="button"
                onClick={() => switchTab('compiler')}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white/10 hover:bg-white/20 border border-white/20 text-xs font-medium text-indigo-50 transition-colors cursor-pointer"
              >
                <Code2 className="w-3.5 h-3.5 text-indigo-200" />
                Code in POS (Py / Java / C++)
              </button>
              <button
                type="button"
                onClick={() => switchTab('roadmap')}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white/10 hover:bg-white/20 border border-white/20 text-xs font-medium text-indigo-50 transition-colors cursor-pointer"
              >
                <CalendarDays className="w-3.5 h-3.5 text-indigo-200" />
                30+ Test Cases &amp; Timer
              </button>
            </div>
          </div>

          {/* Right Column: Interactive Frosted Glass Registration / Progress Card */}
          <div className="rounded-2xl bg-white/12 dark:bg-black/25 backdrop-blur-md border border-white/22 p-4 sm:p-5 shadow-lg">
            {!journey.started ? (
              <div className="space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[11px] font-bold uppercase tracking-wider text-indigo-100/90">
                    Enrollment Checklist
                  </span>
                  <span
                    className={`px-2.5 py-0.5 rounded-full text-[11px] font-semibold border transition-colors ${allAgreementsChecked
                      ? 'bg-emerald-500/25 border-emerald-300/45 text-emerald-100'
                      : 'bg-white/10 border-white/20 text-indigo-100/85'
                      }`}
                  >
                    {checkedAgreementsCount}/3 Confirmed
                  </span>
                </div>

                {/* 3-segment live confirmation bar */}
                <div className="grid grid-cols-3 gap-1.5" aria-hidden="true">
                  {[agreeTimerRule, agreeCourseRules, agreeTerms].map((checked, idx) => (
                    <div
                      key={idx}
                      className="h-1 rounded-full bg-white/15 overflow-hidden"
                    >
                      <div
                        className={`h-full rounded-full transition-all duration-300 ${checked ? 'w-full bg-emerald-400' : 'w-0 bg-indigo-300'
                          }`}
                      />
                    </div>
                  ))}
                </div>

                {/* 3 Vertical Acknowledgement Circular Radio-to-Tick Controls (small font) */}
                <div className="flex flex-col gap-1.5 text-[11px] leading-snug text-indigo-50/90">
                  <label
                    className={`group/opt flex items-start gap-2.5 rounded-xl px-2.5 py-2 border cursor-pointer select-none transition-colors ${agreeTimerRule
                      ? 'bg-emerald-400/15 border-emerald-300/40 text-white'
                      : 'bg-white/5 border-white/10 hover:bg-white/10'
                      }`}
                  >
                    <input
                      type="checkbox"
                      checked={agreeTimerRule}
                      onChange={(e) => setAgreeTimerRule(e.target.checked)}
                      className="sr-only"
                    />
                    <span
                      aria-hidden="true"
                      className={`mt-0.5 w-[18px] h-[18px] rounded-full border-2 flex items-center justify-center shrink-0 transition-all duration-300 ease-out ${agreeTimerRule
                        ? 'bg-emerald-500 border-emerald-400 shadow-[0_0_12px_rgba(16,185,129,0.5)]'
                        : 'bg-white/5 border-white/55 group-hover/opt:border-white/90'
                        }`}
                    >
                      <Check
                        className={`w-3 h-3 text-white stroke-[3] transition-all duration-200 ease-out ${agreeTimerRule ? 'scale-100 opacity-100' : 'scale-0 opacity-0'
                          }`}
                      />
                    </span>
                    <span>
                      After registering, the {track.total_days}-day timer starts automatically and can&apos;t be paused. If you decide to deregister, you need to start all over again.
                    </span>
                  </label>

                  <label
                    className={`group/opt flex items-start gap-2.5 rounded-xl px-2.5 py-2 border cursor-pointer select-none transition-colors ${agreeCourseRules
                      ? 'bg-emerald-400/15 border-emerald-300/40 text-white'
                      : 'bg-white/5 border-white/10 hover:bg-white/10'
                      }`}
                  >
                    <input
                      type="checkbox"
                      checked={agreeCourseRules}
                      onChange={(e) => setAgreeCourseRules(e.target.checked)}
                      className="sr-only"
                    />
                    <span
                      aria-hidden="true"
                      className={`mt-0.5 w-[18px] h-[18px] rounded-full border-2 flex items-center justify-center shrink-0 transition-all duration-300 ease-out ${agreeCourseRules
                        ? 'bg-emerald-500 border-emerald-400 shadow-[0_0_12px_rgba(16,185,129,0.5)]'
                        : 'bg-white/5 border-white/55 group-hover/opt:border-white/90'
                        }`}
                    >
                      <Check
                        className={`w-3 h-3 text-white stroke-[3] transition-all duration-200 ease-out ${agreeCourseRules ? 'scale-100 opacity-100' : 'scale-0 opacity-0'
                          }`}
                      />
                    </span>
                    <span>
                      I have understood the{' '}
                      <a
                        href="/dsabootcampcourse/rules"
                        target="_blank"
                        rel="noopener noreferrer"
                        onClick={(e) => e.stopPropagation()}
                        className="underline decoration-indigo-200 underline-offset-2 font-semibold text-white hover:text-indigo-200"
                      >
                        Rules
                      </a>{' '}
                      of this DSA Bootcamp Course.
                    </span>
                  </label>

                  <label
                    className={`group/opt flex items-start gap-2.5 rounded-xl px-2.5 py-2 border cursor-pointer select-none transition-colors ${agreeTerms
                      ? 'bg-emerald-400/15 border-emerald-300/40 text-white'
                      : 'bg-white/5 border-white/10 hover:bg-white/10'
                      }`}
                  >
                    <input
                      type="checkbox"
                      checked={agreeTerms}
                      onChange={(e) => setAgreeTerms(e.target.checked)}
                      className="sr-only"
                    />
                    <span
                      aria-hidden="true"
                      className={`mt-0.5 w-[18px] h-[18px] rounded-full border-2 flex items-center justify-center shrink-0 transition-all duration-300 ease-out ${agreeTerms
                        ? 'bg-emerald-500 border-emerald-400 shadow-[0_0_12px_rgba(16,185,129,0.5)]'
                        : 'bg-white/5 border-white/55 group-hover/opt:border-white/90'
                        }`}
                    >
                      <Check
                        className={`w-3 h-3 text-white stroke-[3] transition-all duration-200 ease-out ${agreeTerms ? 'scale-100 opacity-100' : 'scale-0 opacity-0'
                          }`}
                      />
                    </span>
                    <span>
                      I abide to the{' '}
                      <a
                        href="/terms-and-conditions"
                        target="_blank"
                        rel="noopener noreferrer"
                        onClick={(e) => e.stopPropagation()}
                        className="underline decoration-indigo-200 underline-offset-2 font-semibold text-white hover:text-indigo-200"
                      >
                        Terms and Conditions
                      </a>{' '}
                      of PrepOS.
                    </span>
                  </label>
                </div>

                <div className="flex items-center justify-end gap-2.5 pt-2 border-t border-white/15">
                  <a
                    href="/dsabootcampcourse/rules"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 h-10 px-3.5 rounded-xl bg-white/12 hover:bg-white/22 border border-white/25 text-xs font-semibold text-white transition-colors"
                  >
                    <BookOpen className="w-3.5 h-3.5" />
                    Rules
                  </a>

                  <div className="relative group/reg inline-flex">
                    <span
                      role="tooltip"
                      className="pointer-events-none absolute -top-9 right-0 whitespace-nowrap px-2.5 py-1 rounded-lg bg-[#0F172A] text-white dark:bg-white dark:text-[#0F172A] text-[11px] font-semibold shadow-lg opacity-0 translate-y-1 group-hover/reg:opacity-100 group-hover/reg:translate-y-0 transition-all duration-200 z-30"
                    >
                      {allAgreementsChecked
                        ? 'Hold to Register'
                        : 'Tick all the options to continue registering'}
                    </span>
                    <button
                      key={jitterTick}
                      type="button"
                      data-locked={!allAgreementsChecked ? 'true' : 'false'}
                      title={
                        allAgreementsChecked
                          ? 'Hold to Register'
                          : 'Tick all the options to continue registering'
                      }
                      aria-label="Register for DSA Bootcamp Course"
                      aria-disabled={!allAgreementsChecked}
                      disabled={starting}
                      onPointerDown={startRegisterHold}
                      onPointerUp={cancelRegisterHold}
                      onPointerLeave={cancelRegisterHold}
                      onPointerCancel={cancelRegisterHold}
                      className={`relative min-w-[152px] h-10 px-5 overflow-hidden rounded-xl bg-[#3730A3] text-white text-sm font-semibold shadow-md border border-white/25 inline-flex items-center justify-center gap-2 select-none transition-all ${allAgreementsChecked
                        ? 'hover:bg-[#312E81] active:bg-[#1E1B4B] cursor-pointer'
                        : `opacity-75 cursor-not-allowed register-locked-jitter ${jitterTick > 0 ? 'animate-register-jitter' : ''
                        }`
                        } disabled:opacity-65`}
                    >
                      <span
                        aria-hidden="true"
                        className="absolute inset-y-0 left-0 bg-white/25 transition-all duration-75"
                        style={{ width: `${registerHoldProgress}%` }}
                      />
                      <Play className="relative z-10 w-4 h-4 shrink-0" />
                      <span className="relative z-10">
                        {starting
                          ? 'Registering...'
                          : isHoldingRegister
                            ? `Hold... ${registerHoldProgress}%`
                            : 'Register'}
                      </span>
                    </button>
                  </div>
                </div>
              </div>
            ) : (
              <div className="space-y-4">
                <div className="flex items-center justify-between gap-4">
                  <div>
                    <p className="text-[11px] font-bold uppercase tracking-wider text-indigo-100/80">
                      Course Completion
                    </p>
                    <p className="text-2xl font-extrabold text-white tabular-nums mt-0.5">
                      {journey.counts.solved}/{journey.counts.total}{' '}
                      <span className="text-sm font-semibold text-indigo-200">
                        ({journey.progress_pct}%)
                      </span>
                    </p>
                  </div>
                  <span className="px-3 py-1 rounded-full bg-white/15 border border-white/25 text-xs font-semibold text-white">
                    Phase {journey.active_week_number}
                  </span>
                </div>

                <div className="h-2 w-full rounded-full bg-white/20 overflow-hidden">
                  <div
                    className="h-full bg-white rounded-full transition-all duration-500"
                    style={{ width: `${Math.max(2, journey.progress_pct)}%` }}
                  />
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <Button
                      variant="secondary"
                      size="sm"
                      onClick={() => openLibraryWithFilters()}
                      className="!bg-white/15 !text-white !border-white/25 hover:!bg-white/25"
                    >
                      All {track.total_questions} Questions
                      <ArrowRight className="w-3.5 h-3.5 ml-1" />
                    </Button>

                    <Link to="/planner">
                      <Button
                        variant="ghost"
                        size="sm"
                        className="!text-indigo-100 hover:!bg-white/15 hover:!text-white border border-white/15"
                      >
                        <Upload className="w-4 h-4 mr-1.5" />
                        Upload / Add
                      </Button>
                    </Link>
                  </div>

                  <button
                    type="button"
                    onClick={() => setDeregisterModalOpen(true)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-rose-300/45 bg-rose-500/25 text-rose-100 hover:bg-rose-500/40 text-xs font-semibold transition-colors cursor-pointer"
                  >
                    <UserMinus className="w-3.5 h-3.5" />
                    Deregister
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Smooth Buttery Tab Pill Guide Switcher */}
      <div
        role="tablist"
        aria-label="DSA Bootcamp sections"
        onMouseLeave={() => setHoveredTab(null)}
        className="relative flex flex-wrap items-center gap-1 p-1.5 rounded-2xl metric-glass-card w-full overflow-x-auto"
      >
        <div
          aria-hidden="true"
          className="pointer-events-none absolute top-0 left-0 rounded-xl bg-[#3730A3]/10 dark:bg-white/10 will-change-transform transition-all duration-300 ease-[cubic-bezier(0.22,1,0.36,1)]"
          style={{
            width: `${hoverPillRect.width}px`,
            height: `${hoverPillRect.height}px`,
            transform: `translate3d(${hoverPillRect.left}px, ${hoverPillRect.top}px, 0)`,
            opacity: hoverPillRect.visible && hoveredTab !== tab ? 1 : 0,
          }}
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute top-0 left-0 rounded-xl bg-[#3730A3] shadow-md will-change-transform transition-all duration-300 ease-[cubic-bezier(0.22,1,0.36,1)]"
          style={{
            width: `${activePillRect.width}px`,
            height: `${activePillRect.height}px`,
            transform: `translate3d(${activePillRect.left}px, ${activePillRect.top}px, 0)`,
            opacity: activePillRect.visible ? 1 : 0,
          }}
        />

        {[
          { id: 'today' as const, label: `Daily Engine (Day ${journey.active_day_number})`, icon: Brain },
          { id: 'roadmap' as const, label: `${track.total_weeks}-Phase Topic Roadmap`, icon: CalendarDays },
          { id: 'library' as const, label: 'DSA Question Library', icon: Filter },
          { id: 'compiler' as const, label: 'Offline Compiler (Java / C++ / Python)', icon: Code2 },
          { id: 'resources' as const, label: 'Pre-Requisites & Videos', icon: BookOpen },
        ].map(({ id, label, icon: Icon }) => {
          const isActive = tab === id;
          return (
            <button
              key={id}
              ref={(el) => {
                tabBtnRefs.current[id] = el;
              }}
              type="button"
              role="tab"
              aria-selected={isActive}
              onMouseEnter={() => setHoveredTab(id)}
              onFocus={() => setHoveredTab(id)}
              onClick={() => switchTab(id)}
              className={`relative z-10 inline-flex items-center gap-2 px-3.5 py-2 rounded-xl text-sm font-medium whitespace-nowrap transition-colors duration-200 cursor-pointer ${isActive
                ? activePillRect.visible
                  ? 'text-white'
                  : 'bg-[#3730A3] text-white shadow-sm'
                : 'text-muted hover:text-main'
                }`}
            >
              <Icon className="w-4 h-4 shrink-0" />
              {label}
            </button>
          );
        })}
      </div>

      {/* LOCKABLE BOOTCAMP BODY ACROSS ALL 5 SUB-TABS */}
      <div
        className={`relative rounded-2xl ${!journey.started ? 'min-h-[430px] overflow-hidden' : ''
          }`}
      >
        <div
          aria-hidden={!journey.started}
          className={
            !journey.started
              ? 'pointer-events-none select-none blur-[7px] opacity-40 transition-all duration-300'
              : 'transition-all duration-300'
          }
        >

          {/* TAB 1: DAILY 3-QUESTION ENGINE */}
          {tab === 'today' && active_day && (
            <div className="space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <p className="text-xs font-semibold uppercase tracking-wider text-primary">
                    {formatPhaseTitle(active_day.week_title, active_day.week_number)}
                  </p>
                  <h2 className="text-xl font-bold text-main">
                    Day {active_day.day_number} · {active_day.topic_focus}
                  </h2>
                  <p className="text-[11px] text-muted mt-0.5">
                    Unlocked Days: 1–{maxUnlockedDay} (past days unrestricted + next consecutive 3 days ahead)
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  {journey.started && active_day.day_number !== journey.current_day_number && (
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => void loadCourse(null, journey.current_day_number)}
                    >
                      Jump to Today (Day {journey.current_day_number})
                    </Button>
                  )}

                  <nav aria-label="Daily engine day pagination" className="flex items-center gap-1">
                    <button
                      type="button"
                      aria-label="Previous Day"
                      title="Previous Day"
                      disabled={active_day.day_number <= 1 || loading}
                      onClick={() => void loadCourse(null, active_day.day_number - 1)}
                      className="inline-flex items-center justify-center w-8 h-8 rounded-lg metric-glass-card text-main hover:border-[#3730A3]/60 disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
                    >
                      <ChevronLeft className="w-4 h-4" />
                    </button>

                    {unlockedDayPages.map((entry, idx) =>
                      entry === 'ellipsis' ? (
                        <span key={`el-${idx}`} className="px-1.5 text-xs text-muted select-none">
                          …
                        </span>
                      ) : (
                        <button
                          key={entry}
                          type="button"
                          aria-label={`Go to Day ${entry}`}
                          aria-current={entry === active_day.day_number ? 'page' : undefined}
                          disabled={loading}
                          onClick={() => void loadCourse(null, entry)}
                          className={`min-w-[32px] h-8 px-2 rounded-lg text-xs font-semibold border transition-colors ${entry === active_day.day_number
                            ? 'bg-[#3730A3] text-white border-[#3730A3] shadow-sm'
                            : 'metric-glass-card text-main border-transparent hover:border-[#3730A3]/60'
                            }`}
                        >
                          {entry}
                        </button>
                      )
                    )}

                    <button
                      type="button"
                      aria-label="Next Day"
                      title={
                        active_day.day_number >= maxUnlockedDay
                          ? 'Unlocks till next consecutive 3 days ahead'
                          : 'Next Day'
                      }
                      disabled={active_day.day_number >= maxUnlockedDay || loading}
                      onClick={() => void loadCourse(null, active_day.day_number + 1)}
                      className="inline-flex items-center justify-center w-8 h-8 rounded-lg metric-glass-card text-main hover:border-[#3730A3]/60 disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
                    >
                      <ChevronRight className="w-4 h-4" />
                    </button>
                  </nav>

                  <form onSubmit={handleDayJumpSubmit} className="inline-flex items-center gap-1.5">
                    <input
                      type="number"
                      min={1}
                      max={track.total_days}
                      value={dayJumpInput}
                      onChange={(e) => setDayJumpInput(e.target.value)}
                      aria-label="Enter day number"
                      placeholder="Day #"
                      className="w-16 h-8 px-2 text-xs text-center rounded-lg bg-white/55 dark:bg-white/[0.06] border border-subtle text-main focus:outline-none focus:border-primary"
                    />
                    <Button type="submit" size="sm" variant="secondary" disabled={loading}>
                      Go
                    </Button>
                  </form>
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
                <Card glass>
                  <h3 className="relative z-10 text-sm font-semibold text-main mb-3 flex items-center gap-2">
                    <BookOpen className="w-4 h-4 text-primary" />
                    Phase-{active_day.week_number} Study Playlists & Guidance
                  </h3>
                  <div className="relative z-10 grid grid-cols-1 md:grid-cols-2 gap-2.5">
                    {active_day.study_resources.map((res, idx) => (
                      <div
                        key={idx}
                        className="p-3 rounded-xl bg-white/40 dark:bg-white/[0.04] border border-white/60 dark:border-white/10 flex items-start justify-between gap-3"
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

          {/* TAB 2: 12-PHASE TOPIC ROADMAP */}
          {tab === 'roadmap' && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex flex-wrap gap-2">
                  {phases.map((p) => {
                    const active = p.week_number === selectedPhase;
                    const phaseDaysCount = Math.max(1, p.end_day_number - p.start_day_number + 1);
                    return (
                      <button
                        key={p.id}
                        type="button"
                        onClick={() => void loadCourse(p.week_number, selectedDay)}
                        className={`px-3 py-2 rounded-xl text-left border transition-colors ${active
                          ? 'bg-[#3730A3] hover:bg-[#312E81] active:bg-[#1E1B4B] text-white border-[#3730A3]'
                          : 'metric-glass-card text-main border-transparent hover:border-[#3730A3]/60'
                          }`}
                      >
                        <p className="text-xs font-bold">
                          Phase-{p.week_number} ({p.solved_count}/{p.question_count}) · {phaseDaysCount}d
                        </p>
                        <p className={`text-[11px] truncate max-w-[165px] ${active ? 'text-white/85' : 'text-muted'}`}>
                          {p.topic_label}
                        </p>
                      </button>
                    );
                  })}
                </div>

                {selectedPhase && (
                  <Button
                    size="sm"
                    variant="secondary"
                    onClick={() => openLibraryWithFilters({ phase: String(selectedPhase) })}
                  >
                    View Phase-{selectedPhase} in Library
                    <ArrowRight className="w-3.5 h-3.5 ml-1" />
                  </Button>
                )}
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {active_week_days.map((day) => {
                  const isDayLocked = Boolean(day.is_locked) || day.day_number > maxUnlockedDay;
                  return (
                    <Card glass key={day.id} className="space-y-3 overflow-hidden">
                      <div className="relative z-10 flex items-center justify-between gap-2">
                        <div>
                          <h3 className="text-sm font-bold text-main">
                            Day {day.day_number} · {isDayLocked ? 'Future Schedule' : day.topic_focus}
                          </h3>
                          <p className="text-xs text-muted">
                            Phase-{day.week_number}, Day {day.day_in_week}
                          </p>
                        </div>
                        {isDayLocked ? (
                          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white/45 dark:bg-white/[0.06] border border-subtle text-[11px] font-semibold text-muted cursor-not-allowed">
                            <Lock className="w-3 h-3" />
                            Locked
                          </span>
                        ) : (
                          <Button
                            size="sm"
                            variant="ghost"
                            onClick={() => {
                              switchTab('today');
                              void loadCourse(day.week_number, day.day_number);
                            }}
                          >
                            Open Day
                          </Button>
                        )}
                      </div>

                      <div className="relative z-10">
                        <div
                          aria-hidden={isDayLocked}
                          className={`space-y-2 ${isDayLocked ? 'blur-[6px] opacity-30 pointer-events-none select-none' : ''}`}
                        >
                          {day.items.map((item) => {
                            const meta = DIFF_META[item.normalized_difficulty] ?? DIFF_META.moderate;
                            const solved = item.status === 'solved';
                            return (
                              <div
                                key={item.id}
                                className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl bg-white/40 dark:bg-white/[0.04] border border-white/60 dark:border-white/10"
                              >
                                <div className="flex items-center gap-2 min-w-0">
                                  <button
                                    type="button"
                                    disabled={isDayLocked}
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
                                    href={isDayLocked ? undefined : item.external_url}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className={`text-xs font-medium truncate hover:underline ${solved ? 'line-through text-muted' : 'text-main'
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

                        {isDayLocked && (
                          <div
                            data-testid={`roadmap-day-lock-${day.day_number}`}
                            className="absolute inset-0 z-10 flex flex-col items-center justify-center p-3 rounded-xl bg-white/30 dark:bg-[#0B1120]/45 backdrop-blur-sm border border-white/50 dark:border-white/10 text-center"
                          >
                            <div className="metric-glass-card w-9 h-9 rounded-xl flex items-center justify-center shadow-sm mb-1.5">
                              <Lock className="w-4 h-4 text-[#3730A3] dark:text-[#818CF8]" />
                            </div>
                            <p className="text-xs font-semibold text-main">
                              Unlocks till next consecutive 3 days ahead
                            </p>
                            <p className="text-[11px] text-muted mt-0.5">
                              Preview open up to Day {maxUnlockedDay}
                            </p>
                          </div>
                        )}
                      </div>
                    </Card>
                  );
                })}
              </div>
            </div>
          )}

          {/* TAB 3: DSA QUESTION LIBRARY (ALWAYS POPULATED + NAME, TOPIC, DIFFICULTY, PHASE, STATUS FILTERS + DIRECT LINKS) */}
          {tab === 'library' && (
            <Card glass className="space-y-4">
              <div className="relative z-10 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <h2 className="text-lg font-bold text-main">DSA Question Library</h2>
                  <p className="text-xs text-muted">
                    {libTotal} problem(s) in storehouse. Click any question title or &quot;Open&quot; to jump directly to the problem.
                  </p>
                </div>
                {hasActiveLibraryFilters && (
                  <Button size="sm" variant="ghost" onClick={clearLibraryFilters}>
                    Clear Filters
                  </Button>
                )}
              </div>

              {/* Multi-filter grid: Name Search, Topic, Difficulty, Phase, Status, Sort */}
              <div className="relative z-20 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-2.5">
                <div className="relative lg:col-span-2">
                  <Search className="w-3.5 h-3.5 text-muted absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    aria-label="Search by question name"
                    value={libSearch}
                    onChange={(e) => setLibSearch(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') void loadLibrary(1);
                    }}
                    placeholder="Search any word (name, topic, leetcode, phase-3)..."
                    className="w-full pl-8 pr-3 py-2 text-xs rounded-xl bg-white/55 dark:bg-white/[0.06] border border-subtle text-main focus:outline-none focus:border-primary"
                  />
                </div>

                <SmoothSelect
                  ariaLabel="Filter by topic"
                  value={libTopic}
                  onChange={(val) => setLibTopic(val)}
                  buttonClassName="!py-2 !px-2.5 !text-xs"
                  options={[
                    { value: '', label: 'All Topics' },
                    ...libTopics.map((topicName) => ({ value: topicName, label: topicName })),
                  ]}
                />

                <SmoothSelect
                  ariaLabel="Filter by difficulty"
                  value={libDifficulty}
                  onChange={(val) => setLibDifficulty(val)}
                  buttonClassName="!py-2 !px-2.5 !text-xs"
                  options={[
                    { value: '', label: 'All Difficulties' },
                    { value: 'easy', label: 'Easy' },
                    { value: 'moderate', label: 'Medium' },
                    { value: 'hard', label: 'Hard' },
                  ]}
                />

                <SmoothSelect
                  ariaLabel="Filter by phase"
                  value={libPhase}
                  onChange={(val) => setLibPhase(val)}
                  buttonClassName="!py-2 !px-2.5 !text-xs"
                  options={[
                    { value: '', label: 'All Phases' },
                    ...phases.map((p) => ({
                      value: String(p.week_number),
                      label: `Phase-${p.week_number}: ${p.topic_label}`,
                    })),
                  ]}
                />

                <div className="grid grid-cols-2 gap-2">
                  <SmoothSelect
                    ariaLabel="Filter by status"
                    value={libStatus}
                    onChange={(val) => setLibStatus(val)}
                    buttonClassName="!py-2 !px-2 !text-xs"
                    options={[
                      { value: '', label: 'All Status' },
                      ...QUESTION_STATUS_OPTIONS.filter((opt) =>
                        ['not_started', 'attempted', 'solved', 'needs_revision'].includes(opt.value)
                      ),
                    ]}
                  />

                  <SmoothSelect
                    ariaLabel="Sort questions"
                    value={libSort}
                    onChange={(val) => setLibSort(val)}
                    buttonClassName="!py-2 !px-2 !text-xs"
                    options={[
                      { value: 'day_asc', label: 'Sort' },
                      { value: 'name_asc', label: 'Name (A-Z)' },
                      { value: 'name_desc', label: 'Name (Z-A)' },
                      { value: 'difficulty_asc', label: 'Difficulty' },
                    ]}
                  />
                </div>
              </div>

              {libLoading ? (
                <Skeleton className="h-64 w-full" />
              ) : libItems.length === 0 ? (
                <EmptyState
                  icon={<Search className="w-8 h-8" />}
                  title="No matching questions found"
                  description="Try clearing or adjusting your topic, difficulty, phase, or name filters."
                />
              ) : (
                <div className="relative z-10 space-y-4">
                  <div className="overflow-x-auto lg:overflow-visible">
                    <table className="w-full text-left border-collapse text-xs">
                      <thead>
                        <tr className="border-b border-subtle text-muted">
                          <th className="py-2.5 px-2">Sl. No.</th>
                          <th className="py-2.5 px-2">Question Name</th>
                          <th className="py-2.5 px-2">Topic</th>
                          <th className="py-2.5 px-2">Difficulty</th>
                          <th className="py-2.5 px-2">Status</th>
                          <th className="py-2.5 px-2 text-right">Compiler &amp; Redirects</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-subtle">
                        {libItems.map((q, idx) => {
                          const meta = DIFF_META[q.difficulty] ?? DIFF_META.moderate;
                          const statusMeta = QUESTION_STATUS_META[q.status];
                          const serialNo = (libPage - 1) * 25 + idx + 1;
                          return (
                            <tr key={q.id} className="hover:bg-white/35 dark:hover:bg-white/[0.04] transition-colors">
                              <td className="py-2.5 px-2 whitespace-nowrap font-mono tabular-nums text-muted">
                                {serialNo}
                              </td>
                              <td className="py-2.5 px-2">
                                {q.external_url ? (
                                  <a
                                    href={q.external_url}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="font-semibold text-main hover:text-primary hover:underline"
                                  >
                                    {q.title}
                                  </a>
                                ) : (
                                  <span className="font-semibold text-main">{q.title}</span>
                                )}
                                <span className="ml-2 text-[11px] text-muted">{q.source_platform}</span>
                              </td>
                              <td className="py-2.5 px-2">
                                <button
                                  type="button"
                                  onClick={() => setLibTopic(q.topic_name || '')}
                                  className="text-muted hover:text-primary hover:underline text-left"
                                >
                                  {q.topic_name || 'General'}
                                </button>
                              </td>
                              <td className="py-2.5 px-2">
                                <Badge variant={meta.badge}>{meta.label}</Badge>
                              </td>
                              <td className="py-2.5 px-2">
                                <SmoothSelect
                                  placement="top"
                                  ariaLabel={`Library status for ${q.title}`}
                                  value={q.status}
                                  disabled={updatingQuestionId === q.id}
                                  onChange={(val) =>
                                    void handleStatusChange(q.id, val as QuestionStatus)
                                  }
                                  buttonClassName={`!py-1 !px-2 !text-xs !rounded-lg min-w-[140px] font-semibold ${statusMeta?.buttonClass || ''
                                    }`}
                                  options={QUESTION_STATUS_OPTIONS}
                                />
                              </td>
                              <td className="py-2.5 px-2 text-right whitespace-nowrap">
                                <div className="inline-flex items-center justify-end gap-1.5">
                                  <Link
                                    to={`/dsa/solve/${q.id}`}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#3730A3] hover:bg-[#312E81] active:bg-[#1E1B4B] text-white font-semibold transition-colors"
                                  >
                                    <Code2 className="w-3 h-3" />
                                    Code in POS
                                  </Link>
                                  {q.external_url && (
                                    <a
                                      href={q.external_url}
                                      target="_blank"
                                      rel="noopener noreferrer"
                                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#3730A3] hover:bg-[#312E81] active:bg-[#1E1B4B] text-white font-semibold transition-colors"
                                    >
                                      Open
                                      <ExternalLink className="w-3 h-3" />
                                    </a>
                                  )}
                                </div>
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>

                  <Pagination
                    page={libPage}
                    totalPages={libTotalPages}
                    totalItems={libTotal}
                    itemLabel="questions"
                    onPageChange={(nextPage) => void loadLibrary(nextPage)}
                  />
                </div>
              )}
            </Card>
          )}

          {/* TAB 4: STANDALONE OFFLINE COMPILER PLAYGROUND */}
          {tab === 'compiler' && <CodeWorkbench embedded />}

          {/* TAB 5: PRE-REQUISITES & FREE LANGUAGE PLAYLISTS */}
          {tab === 'resources' && (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              <Card glass className="space-y-3">
                <h2 className="relative z-10 text-base font-bold text-main">Language & Data Structure Pre-Requisites</h2>
                <div className="relative z-10 space-y-2 max-h-[420px] overflow-y-auto pr-1">
                  {track.prerequisites.map((p, idx) => (
                    <div
                      key={idx}
                      className="p-2.5 rounded-xl bg-white/40 dark:bg-white/[0.04] border border-white/60 dark:border-white/10 flex items-center justify-between gap-2 text-xs"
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

              <Card glass className="space-y-4">
                <h2 className="relative z-10 text-base font-bold text-main">Free Study Playlists (C++, Java, Python, JS)</h2>
                <div className="relative z-10 space-y-4 max-h-[420px] overflow-y-auto pr-1">
                  {Object.entries(track.resources).map(([lang, items]) => (
                    <div key={lang} className="space-y-1.5">
                      <h3 className="text-xs font-bold uppercase tracking-wider text-primary">{lang}</h3>
                      {items.map((r, i) => (
                        <a
                          key={i}
                          href={r.url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="block p-2.5 rounded-xl bg-white/40 dark:bg-white/[0.04] border border-white/60 dark:border-white/10 hover:border-primary/40 text-xs"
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

        {!journey.started && (
          <div
            data-testid="dsa-bootcamp-lock-overlay"
            aria-label="Register for DSA Bootcamp Course to unlock"
            className="absolute inset-0 z-20 flex flex-col items-center justify-center p-6 rounded-2xl bg-white/25 dark:bg-[#0B1120]/35 backdrop-blur-md border border-white/60 dark:border-white/15 cursor-not-allowed text-center"
          >
            <div className="metric-glass-card w-16 h-16 rounded-2xl flex items-center justify-center shadow-lg">
              <Lock className="w-7 h-7 text-[#3730A3] dark:text-[#818CF8]" />
            </div>
            <p className="mt-3 px-4 py-1.5 rounded-full bg-white/85 dark:bg-[#0F172A]/90 border border-[#3730A3]/25 dark:border-[#818CF8]/30 text-xs font-semibold text-[#3730A3] dark:text-[#C7D2FE] shadow-md">
              Register for DSA Bootcamp Course to unlock
            </p>
          </div>
        )}
      </div>

      {/* Deregistration Warning Confirmation Modal */}
      {deregisterModalOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Confirm DSA Bootcamp Deregistration"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 backdrop-blur-sm p-4"
          onClick={closeDeregisterModal}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="metric-glass-card relative w-full max-w-md rounded-3xl p-6 shadow-2xl space-y-4 bg-card/95 dark:bg-[#0F172A]/95"
          >
            <button
              type="button"
              disabled={deregistering}
              onClick={closeDeregisterModal}
              aria-label="Close deregistration warning"
              className="absolute top-4 right-4 p-1.5 rounded-xl text-muted hover:text-main hover:bg-app"
            >
              <X className="w-4 h-4" />
            </button>

            <div className="flex items-start gap-3 pr-6">
              <div className="w-10 h-10 rounded-xl bg-error/15 text-error flex items-center justify-center shrink-0">
                <AlertTriangle className="w-5 h-5" />
              </div>
              <div className="space-y-1.5">
                <h2 className="text-base font-bold text-main">
                  Deregister from DSA Bootcamp Course?
                </h2>
                <p className="text-xs text-muted leading-relaxed">
                  Warning: Deregistering from this course will reset all your solved questions, personal notes, and daily streak progress back to <strong>0/{track.total_questions}</strong>. If you register again later, you will have to start all over again from <strong>Day 1</strong>.
                </p>
              </div>
            </div>

            <div className="flex items-center justify-end gap-2.5 pt-2">
              <Button
                size="sm"
                variant="secondary"
                disabled={deregistering}
                onClick={closeDeregisterModal}
              >
                Cancel
              </Button>
              <button
                type="button"
                disabled={deregistering}
                title="Hold 1.5s to Deregister & Reset"
                aria-label="Yes, Deregister & Reset"
                onPointerDown={startDeregisterHold}
                onPointerUp={cancelDeregisterHold}
                onPointerLeave={cancelDeregisterHold}
                onPointerCancel={cancelDeregisterHold}
                className="relative overflow-hidden inline-flex items-center justify-center gap-1.5 min-w-[186px] px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold select-none transition-colors disabled:opacity-60 cursor-pointer"
              >
                <span
                  aria-hidden="true"
                  className="absolute inset-y-0 left-0 bg-white/25 transition-all duration-75"
                  style={{ width: `${deregisterHoldProgress}%` }}
                />
                <span className="relative z-10">
                  {deregistering
                    ? 'Deregistering...'
                    : isHoldingDeregister
                      ? `Hold... ${deregisterHoldProgress}%`
                      : 'Yes, Deregister & Reset'}
                </span>
              </button>
            </div>
          </div>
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
  const statusMeta = QUESTION_STATUS_META[item.status];
  const isSolved = item.status === 'solved';

  return (
    <Card glass className={`flex flex-col justify-between gap-4 ${isSolved ? '!border-emerald-500/45' : ''}`}>
      <div className="relative z-10 space-y-3">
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
            <p className="text-xs text-muted mt-1.5 bg-white/40 dark:bg-white/[0.04] px-2.5 py-1.5 rounded-lg border border-white/60 dark:border-white/10">
              Tip: {item.mentor_notes}
            </p>
          )}
        </div>
      </div>

      <div className="relative z-20 space-y-3 pt-2 border-t border-subtle">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            {item.question_id ? (
              <Link
                to={`/dsa/solve/${item.question_id}`}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#3730A3] hover:bg-[#312E81] active:bg-[#1E1B4B] text-white text-xs font-semibold shadow-sm transition-colors"
              >
                <Code2 className="w-3.5 h-3.5" />
                Code in POS
              </Link>
            ) : null}
            <a
              href={item.external_url}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 text-xs font-bold text-primary hover:underline"
            >
              Solve on {item.source_platform}
              <ExternalLink className="w-3.5 h-3.5" />
            </a>
          </div>

          <SmoothSelect
            placement="top"
            ariaLabel={`Status for ${item.title}`}
            value={item.status}
            disabled={busy}
            onChange={(val) => onStatusChange(val as QuestionStatus)}
            buttonClassName={`!py-1 !px-2.5 !text-xs font-semibold min-w-[140px] ${statusMeta?.buttonClass || ''
              }`}
            options={QUESTION_STATUS_OPTIONS}
          />
        </div>

        {editingNotes ? (
          <div className="space-y-2">
            <textarea
              rows={2}
              value={noteDraft}
              onChange={(e) => onChangeNoteDraft(e.target.value)}
              placeholder="Write your approach, edge cases, or time complexity..."
              className="w-full px-2.5 py-1.5 text-xs rounded-xl bg-white/55 dark:bg-white/[0.06] border border-subtle text-main focus:outline-none focus:border-primary"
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
