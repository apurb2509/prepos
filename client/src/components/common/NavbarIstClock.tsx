import { useEffect, useState } from 'react';

interface IstSnapshot {
  hours: string;
  minutes: string;
  seconds: string;
  dateLabel: string;
}

const IST_TIME_FORMATTER = new Intl.DateTimeFormat('en-GB', {
  timeZone: 'Asia/Kolkata',
  hour: '2-digit',
  minute: '2-digit',
  second: '2-digit',
  hour12: false,
});

const IST_DATE_FORMATTER = new Intl.DateTimeFormat('en-GB', {
  timeZone: 'Asia/Kolkata',
  day: '2-digit',
  month: 'short',
  year: 'numeric',
  weekday: 'short',
});

function readIstSnapshot(): IstSnapshot {
  const now = new Date();
  const timeParts = IST_TIME_FORMATTER.formatToParts(now);
  const getTimePart = (type: string) => timeParts.find((p) => p.type === type)?.value ?? '00';

  const dateParts = IST_DATE_FORMATTER.formatToParts(now);
  const getDatePart = (type: string) => dateParts.find((p) => p.type === type)?.value ?? '';

  const day = getDatePart('day');
  const month = getDatePart('month');
  const year = getDatePart('year');
  const weekday = getDatePart('weekday');

  return {
    hours: getTimePart('hour'),
    minutes: getTimePart('minute'),
    seconds: getTimePart('second'),
    dateLabel: `${day} ${month} ${year} (${weekday})`,
  };
}

export function NavbarIstClock() {
  const [clock, setClock] = useState<IstSnapshot>(() => readIstSnapshot());

  useEffect(() => {
    const id = window.setInterval(() => {
      setClock(readIstSnapshot());
    }, 1000);
    return () => window.clearInterval(id);
  }, []);

  return (
    <div
      data-testid="navbar-ist-clock"
      title="Indian Standard Time (IST)"
      className="hidden md:flex flex-col items-end leading-none select-none shrink-0 pr-1"
    >
      <div className="flex items-center font-mono text-xs font-bold tracking-wide text-main tabular-nums">
        <span>{clock.hours}</span>
        <span className="opacity-60 px-[1px]">:</span>
        <span>{clock.minutes}</span>
        <span className="opacity-60 px-[1px]">:</span>
        <span className="relative inline-flex h-[1.15em] w-[2ch] overflow-hidden justify-center rounded bg-[#3730A3]/10 dark:bg-[#818CF8]/15 text-[#3730A3] dark:text-[#A5B4FC]">
          <span
            key={clock.seconds}
            data-testid="ist-clock-seconds"
            className="animate-digit-roll-up inline-block will-change-transform"
          >
            {clock.seconds}
          </span>
        </span>
      </div>
      <span className="mt-0.5 text-[10px] font-medium text-muted whitespace-nowrap">
        {clock.dateLabel}
      </span>
    </div>
  );
}

