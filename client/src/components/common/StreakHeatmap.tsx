import { useEffect, useState } from 'react';
import { ChevronLeft, ChevronRight, Flame, X } from 'lucide-react';
import { api } from '../../services/api';
import type { StreakDayCell, YearlyStreakResponse } from '../../types';

const MONTH_NAMES = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

export function getStreakIntensityClass(pct: number, total: number): string {
  if (total <= 0 || pct <= 0) {
    return 'bg-slate-200/80 dark:bg-slate-800/80 border border-slate-300/60 dark:border-slate-700/70';
  }
  if (pct <= 25) {
    return 'bg-emerald-200 dark:bg-emerald-950 border border-emerald-300 dark:border-emerald-800';
  }
  if (pct <= 50) {
    return 'bg-emerald-300 dark:bg-emerald-800 border border-emerald-400 dark:border-emerald-600';
  }
  if (pct <= 75) {
    return 'bg-emerald-500 dark:bg-emerald-600 border border-emerald-600 dark:border-emerald-500';
  }
  return 'bg-emerald-600 dark:bg-emerald-400 border border-emerald-700 dark:border-emerald-300';
}

function buildMonthWeekColumns(year: number, monthIndex0: number, byDate: Map<string, StreakDayCell>) {
  const firstDay = new Date(Date.UTC(year, monthIndex0, 1));
  const daysInMonth = new Date(Date.UTC(year, monthIndex0 + 1, 0)).getUTCDate();
  const startDow = firstDay.getUTCDay(); // 0 = Sun .. 6 = Sat

  const cells: Array<StreakDayCell | null> = Array(startDow).fill(null);
  for (let d = 1; d <= daysInMonth; d++) {
    const iso = `${year}-${String(monthIndex0 + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
    cells.push(byDate.get(iso) ?? { date: iso, completed: 0, total: 0, pct: 0 });
  }
  while (cells.length % 7 !== 0) {
    cells.push(null);
  }

  const columns: Array<Array<StreakDayCell | null>> = [];
  for (let i = 0; i < cells.length; i += 7) {
    columns.push(cells.slice(i, i + 7));
  }
  return columns;
}

interface MonthlyStreakGraphProps {
  year: number;
  month: number;
  monthLabel: string;
  days: StreakDayCell[];
  todayIso: string;
  onBanner?: boolean;
}

export function MonthlyStreakGraph({
  year,
  month,
  monthLabel,
  days,
  todayIso,
  onBanner = false,
}: MonthlyStreakGraphProps) {
  const byDate = new Map(days.map((d) => [d.date, d]));
  const columns = buildMonthWeekColumns(year, Math.max(0, month - 1), byDate);

  return (
    <div
      data-testid="current-month-streak-graph"
      className={`flex flex-col items-end gap-1.5 shrink-0 ${
        onBanner
          ? 'px-1 py-0.5'
          : 'px-3 py-2 rounded-2xl bg-app/75 border border-subtle'
      }`}
    >
      <div className="flex items-center justify-between w-full">
        <span className={`text-[11px] font-semibold ${onBanner ? 'text-white drop-shadow-sm' : 'text-main'}`}>
          {monthLabel}
        </span>
      </div>
      <div className="flex gap-1">
        {columns.map((col, colIdx) => (
          <div key={colIdx} className="flex flex-col gap-1">
            {col.map((cell, rowIdx) =>
              cell ? (
                <div
                  key={cell.date}
                  data-date={cell.date}
                  data-pct={cell.pct}
                  title={`${cell.date}: ${cell.completed}/${cell.total} tasks completed (${cell.pct}%)`}
                  className={`w-2.5 h-2.5 rounded-[3px] transition-colors ${
                    onBanner && (cell.total <= 0 || cell.pct <= 0)
                      ? 'bg-white/20 border border-white/30'
                      : getStreakIntensityClass(cell.pct, cell.total)
                  } ${
                    cell.date === todayIso
                      ? onBanner
                        ? 'ring-1 ring-white ring-offset-1 ring-offset-indigo-900'
                        : 'ring-1 ring-[#3730A3] ring-offset-1 ring-offset-app'
                      : ''
                  }`}
                />
              ) : (
                <div key={`pad-${colIdx}-${rowIdx}`} className="w-2.5 h-2.5" aria-hidden="true" />
              )
            )}
          </div>
        ))}
      </div>
    </div>
  );
}

interface YearlyStreakModalProps {
  initialYear?: number;
  onClose: () => void;
  modalRef?: React.RefObject<HTMLDivElement>;
}

export function YearlyStreakModal({
  initialYear = new Date().getFullYear(),
  onClose,
  modalRef,
}: YearlyStreakModalProps) {
  const [year, setYear] = useState(initialYear);
  const [loading, setLoading] = useState(true);
  const [data, setData] = useState<YearlyStreakResponse | null>(null);

  useEffect(() => {
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = prevOverflow;
    };
  }, []);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    api
      .get(`/dashboard/streak?year=${year}`)
      .then((res) => {
        if (!cancelled) {
          setData(res.data?.data as YearlyStreakResponse);
        }
      })
      .catch(() => {
        if (!cancelled) {
          setData({
            year,
            today: new Date().toISOString().slice(0, 10),
            streak: 0,
            summary: { active_days: 0, full_days: 0, avg_completion_pct: 0 },
            days: [],
          });
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [year]);

  const byDate = new Map((data?.days || []).map((d) => [d.date, d]));
  const maxYear = new Date().getFullYear() + 1;

  return (
    <div
      ref={modalRef}
      role="dialog"
      aria-modal="true"
      aria-label="Yearly streak graph"
      data-testid="yearly-streak-modal"
      className="fixed inset-0 z-[70] bg-[#0B1120]/70 backdrop-blur-md flex items-center justify-center p-4 sm:p-6 overflow-hidden"
    >
      <div className="relative w-full max-w-6xl max-h-[90dvh] overflow-y-auto rounded-3xl bg-app border border-subtle shadow-2xl p-6 space-y-5 animate-card-pop">
        {/* Background sketch-pen topographic pattern matching Light & Dark website theme */}
        <div aria-hidden="true" className="prepos-bg-pattern pointer-events-none absolute inset-0 z-0" />

        {/* Header with Year Navigation & Cross Close Button */}
        <div className="relative z-10 flex flex-wrap items-center justify-between gap-4 border-b border-subtle pb-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-[#3730A3] text-white flex items-center justify-center shadow-sm">
              <Flame className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-lg font-bold text-main">
                {year} Task Completion Streak Graph
              </h2>
              <p className="text-xs text-muted">
                Every square reflects the percentage of daily tasks you completed on that day.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2.5">
            {/* Year Switcher */}
            <div className="inline-flex items-center gap-1 rounded-xl bg-app border border-subtle p-1 text-xs font-semibold">
              <button
                type="button"
                aria-label="Previous year"
                onClick={() => setYear((y) => Math.max(2020, y - 1))}
                className="p-1.5 rounded-lg text-muted hover:text-main hover:bg-card"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <span className="px-2 font-mono text-main">{year}</span>
              <button
                type="button"
                aria-label="Next year"
                disabled={year >= maxYear}
                onClick={() => setYear((y) => Math.min(maxYear, y + 1))}
                className="p-1.5 rounded-lg text-muted hover:text-main hover:bg-card disabled:opacity-40"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>

            <button
              type="button"
              onClick={onClose}
              aria-label="Close streak graph"
              title="Close streak graph"
              className="p-2 rounded-xl bg-white/50 dark:bg-white/[0.06] border border-subtle text-muted hover:bg-rose-500/15 hover:text-rose-500 hover:border-rose-400/45 dark:hover:bg-rose-500/20 dark:hover:text-rose-300 transition-colors cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Summary Metrics & GitHub Intensity Legend */}
        <div className="relative z-10 flex flex-wrap items-center justify-between gap-3 text-xs">
          <div className="flex flex-wrap items-center gap-2.5">
            <span className="px-3 py-1.5 rounded-xl bg-app border border-subtle font-medium text-main">
              Current Streak: <strong className="text-[#3730A3] dark:text-[#818CF8]">{data?.streak ?? 0}d</strong>
            </span>
            <span className="px-3 py-1.5 rounded-xl bg-app border border-subtle font-medium text-main">
              Active Days: <strong>{data?.summary.active_days ?? 0}</strong>
            </span>
            <span className="px-3 py-1.5 rounded-xl bg-app border border-subtle font-medium text-main">
              100% Completed Days: <strong className="text-success">{data?.summary.full_days ?? 0}</strong>
            </span>
            <span className="px-3 py-1.5 rounded-xl bg-app border border-subtle font-medium text-main">
              Yearly Avg: <strong>{data?.summary.avg_completion_pct ?? 0}%</strong>
            </span>
          </div>

          <div className="flex items-center gap-1.5 text-[11px] text-muted">
            <span>0%</span>
            {[0, 20, 45, 70, 100].map((pct) => (
              <span
                key={pct}
                title={pct === 0 ? '0% completed' : `Up to ${pct}% completed`}
                className={`w-3 h-3 rounded-[3px] ${getStreakIntensityClass(pct, pct === 0 ? 0 : 1)}`}
              />
            ))}
            <span>100%</span>
          </div>
        </div>

        {/* All 12 Months GitHub-Style Grid */}
        {loading ? (
          <div className="relative z-10 grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-4">
            {MONTH_NAMES.map((m) => (
              <div key={m} className="h-32 rounded-2xl metric-glass-card animate-pulse" />
            ))}
          </div>
        ) : (
          <div className="relative z-10 grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-4">
            {MONTH_NAMES.map((monthName, monthIdx) => {
              const columns = buildMonthWeekColumns(year, monthIdx, byDate);
              return (
                <div
                  key={monthName}
                  data-testid={`streak-month-${monthIdx + 1}`}
                  className="relative overflow-hidden p-3 rounded-2xl metric-glass-card space-y-2"
                >
                  <div aria-hidden="true" className="metric-glass-grain" />
                  <p className="relative z-10 text-xs font-bold text-main">{monthName}</p>
                  <div className="flex gap-1">
                    {columns.map((col, colIdx) => (
                      <div key={colIdx} className="flex flex-col gap-1">
                        {col.map((cell, rowIdx) =>
                          cell ? (
                            <div
                              key={cell.date}
                              data-date={cell.date}
                              data-pct={cell.pct}
                              title={`${cell.date}: ${cell.completed}/${cell.total} tasks (${cell.pct}%)`}
                              className={`w-3 h-3 rounded-[3px] transition-transform hover:scale-125 ${getStreakIntensityClass(
                                cell.pct,
                                cell.total
                              )} ${
                                cell.date === data?.today
                                  ? 'ring-1 ring-[#3730A3] ring-offset-1 ring-offset-app'
                                  : ''
                              }`}
                            />
                          ) : (
                            <div
                              key={`pad-${monthIdx}-${colIdx}-${rowIdx}`}
                              className="w-3 h-3"
                              aria-hidden="true"
                            />
                          )
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}

