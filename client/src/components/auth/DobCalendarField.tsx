import { useEffect, useRef, useState } from 'react';
import { Calendar, ChevronLeft, ChevronRight } from 'lucide-react';
import { ErrorBubble } from '../common/ErrorBubble';

interface DobCalendarFieldProps {
  value: string; // YYYY-MM-DD or ''
  onChange: (isoDate: string) => void;
  error?: string;
  tabIndex?: number;
  jitter?: boolean;
}

const MONTHS = [
  'Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun',
  'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec',
];
const WEEKDAYS = ['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'];

export function formatIsoToDdMmYyyy(iso: string): string {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(iso)) return '';
  const [y, m, d] = iso.split('-');
  return `${d}/${m}/${y}`;
}

export function DobCalendarField({
  value,
  onChange,
  error,
  tabIndex = 0,
  jitter = false,
}: DobCalendarFieldProps) {
  const today = new Date();
  const currentYear = today.getFullYear();
  const todayIso = `${currentYear}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(
    today.getDate()
  ).padStart(2, '0')}`;

  const parsedInitial = /^\d{4}-\d{2}-\d{2}$/.test(value)
    ? { year: Number(value.slice(0, 4)), month: Number(value.slice(5, 7)) - 1 }
    : { year: 2004, month: 0 };

  const [open, setOpen] = useState(false);
  const [viewYear, setViewYear] = useState(parsedInitial.year);
  const [viewMonth, setViewMonth] = useState(parsedInitial.month);
  const wrapperRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!open) return;
    const handleOutside = (e: MouseEvent) => {
      if (wrapperRef.current && !wrapperRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', handleOutside);
    document.addEventListener('keydown', handleEsc);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      document.removeEventListener('keydown', handleEsc);
    };
  }, [open]);

  const firstDayOffset = new Date(viewYear, viewMonth, 1).getDay();
  const daysInMonth = new Date(viewYear, viewMonth + 1, 0).getDate();
  const years = Array.from({ length: currentYear - 1959 }, (_, i) => currentYear - i);

  const stepMonth = (delta: number) => {
    let nextMonth = viewMonth + delta;
    let nextYear = viewYear;
    if (nextMonth < 0) {
      nextMonth = 11;
      nextYear--;
    } else if (nextMonth > 11) {
      nextMonth = 0;
      nextYear++;
    }
    if (nextYear >= 1960 && nextYear <= currentYear) {
      setViewMonth(nextMonth);
      setViewYear(nextYear);
    }
  };

  const formattedDisplay = formatIsoToDdMmYyyy(value);

  return (
    <div ref={wrapperRef} className="space-y-1 relative group">
      <label htmlFor="reg-dob-btn" className="block text-[11px] font-semibold text-[#1E293B]">
        Date of Birth
      </label>

      <div
        className="relative"
        style={jitter && error ? { animation: 'fieldJitter 360ms ease-in-out' } : undefined}
      >
        <ErrorBubble message={error} />
        <button
          id="reg-dob-btn"
          type="button"
          tabIndex={tabIndex}
          onClick={() => setOpen((prev) => !prev)}
          aria-expanded={open}
          aria-label="Date of Birth"
          className={`w-full flex items-center justify-between px-2.5 py-1.5 text-xs rounded-xl border backdrop-blur-md text-left focus:outline-none focus:ring-2 ${
            error
              ? '!border-[#DC2626] focus:!border-[#DC2626] !bg-red-50/75 focus:!ring-[#DC2626]/25'
              : 'bg-white/65 border-white/85 focus:border-[#12165c] focus:ring-[#12165c]/20'
          }`}
        >
          <span className={formattedDisplay ? 'text-[#0F172A] font-medium' : 'text-[#64748B]'}>
            {formattedDisplay || 'DD/MM/YYYY'}
          </span>
          <Calendar className="w-3.5 h-3.5 text-[#475569] shrink-0" />
        </button>

        {open && (
          <div
            role="dialog"
            aria-label="Choose date of birth"
            className="absolute right-0 bottom-full mb-1.5 z-50 w-60 rounded-2xl bg-white border border-slate-200 shadow-2xl p-3 text-[#12165c]"
          >
            <div className="flex items-center justify-between gap-1 mb-2">
              <button
                type="button"
                onClick={() => stepMonth(-1)}
                aria-label="Previous month"
                className="p-1 rounded-lg hover:bg-slate-100 text-[#12165c]"
              >
                <ChevronLeft className="w-3.5 h-3.5" />
              </button>

              <div className="flex items-center gap-1">
                <select
                  aria-label="Birth month"
                  value={viewMonth}
                  onChange={(e) => setViewMonth(Number(e.target.value))}
                  className="text-xs font-semibold bg-slate-50 border border-slate-200 rounded-lg px-1.5 py-1 text-[#12165c] focus:outline-none"
                >
                  {MONTHS.map((m, idx) => (
                    <option key={m} value={idx}>
                      {m}
                    </option>
                  ))}
                </select>
                <select
                  aria-label="Birth year"
                  value={viewYear}
                  onChange={(e) => setViewYear(Number(e.target.value))}
                  className="text-xs font-semibold bg-slate-50 border border-slate-200 rounded-lg px-1.5 py-1 text-[#12165c] focus:outline-none"
                >
                  {years.map((y) => (
                    <option key={y} value={y}>
                      {y}
                    </option>
                  ))}
                </select>
              </div>

              <button
                type="button"
                onClick={() => stepMonth(1)}
                aria-label="Next month"
                className="p-1 rounded-lg hover:bg-slate-100 text-[#12165c]"
              >
                <ChevronRight className="w-3.5 h-3.5" />
              </button>
            </div>

            <div className="grid grid-cols-7 gap-0.5 text-center mb-1">
              {WEEKDAYS.map((wd) => (
                <span key={wd} className="text-[10px] font-semibold text-slate-400">
                  {wd}
                </span>
              ))}
            </div>

            <div className="grid grid-cols-7 gap-0.5 text-center">
              {Array.from({ length: firstDayOffset }).map((_, i) => (
                <span key={`pad-${i}`} />
              ))}
              {Array.from({ length: daysInMonth }, (_, i) => {
                const day = i + 1;
                const iso = `${viewYear}-${String(viewMonth + 1).padStart(2, '0')}-${String(
                  day
                ).padStart(2, '0')}`;
                const disabled = iso > todayIso;
                const selected = iso === value;

                return (
                  <button
                    key={iso}
                    type="button"
                    disabled={disabled}
                    onClick={() => {
                      onChange(iso);
                      setOpen(false);
                    }}
                    className={`h-7 w-7 mx-auto rounded-lg text-[11px] font-medium transition-colors ${
                      selected
                        ? 'bg-[#3730A3] hover:bg-[#312E81] active:bg-[#1E1B4B] text-white font-bold'
                        : disabled
                          ? 'text-slate-300 cursor-not-allowed'
                          : 'text-[#172033] hover:bg-[#3730A3]/10'
                    }`}
                  >
                    {day}
                  </button>
                );
              })}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

