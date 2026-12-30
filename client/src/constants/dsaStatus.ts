import type { SmoothSelectOption } from '../components/common/SmoothSelect';
import type { QuestionStatus } from '../types';

export interface QuestionStatusStyle {
  label: string;
  dotClass: string;
  tagClass: string;
  buttonClass: string;
}

export const QUESTION_STATUS_META: Record<QuestionStatus, QuestionStatusStyle> = {
  not_started: {
    label: 'Not Started',
    dotClass: 'bg-slate-400 dark:bg-slate-400',
    tagClass:
      'bg-slate-500/12 text-slate-700 dark:text-slate-200 border border-slate-400/35',
    buttonClass:
      '!bg-slate-500/10 !text-slate-700 dark:!text-slate-200 !border-slate-400/35',
  },
  attempted: {
    label: 'Attempted',
    dotClass: 'bg-sky-500',
    tagClass:
      'bg-sky-500/15 text-sky-700 dark:text-sky-300 border border-sky-500/35',
    buttonClass:
      '!bg-sky-500/12 !text-sky-700 dark:!text-sky-300 !border-sky-500/35',
  },
  solved: {
    label: 'Solved',
    dotClass: 'bg-emerald-500',
    tagClass:
      'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border border-emerald-500/35',
    buttonClass:
      '!bg-emerald-500/15 !text-emerald-700 dark:!text-emerald-300 !border-emerald-500/40',
  },
  needs_revision: {
    label: 'Needs Revision',
    dotClass: 'bg-amber-500',
    tagClass:
      'bg-amber-500/15 text-amber-700 dark:text-amber-300 border border-amber-500/35',
    buttonClass:
      '!bg-amber-500/12 !text-amber-700 dark:!text-amber-300 !border-amber-500/35',
  },
  failed: {
    label: 'Needs Retry',
    dotClass: 'bg-rose-500',
    tagClass:
      'bg-rose-500/15 text-rose-700 dark:text-rose-300 border border-rose-500/35',
    buttonClass:
      '!bg-rose-500/12 !text-rose-700 dark:!text-rose-300 !border-rose-500/35',
  },
  skipped: {
    label: 'Skipped',
    dotClass: 'bg-zinc-500 dark:bg-zinc-400',
    tagClass:
      'bg-zinc-500/15 text-zinc-700 dark:text-zinc-300 border border-zinc-500/30',
    buttonClass:
      '!bg-zinc-500/12 !text-zinc-700 dark:!text-zinc-300 !border-zinc-500/30',
  },
};

export const QUESTION_STATUS_OPTIONS: SmoothSelectOption[] = (
  Object.entries(QUESTION_STATUS_META) as Array<[QuestionStatus, QuestionStatusStyle]>
).map(([value, meta]) => ({
  value,
  label: meta.label,
  dotClass: meta.dotClass,
  tagClass: meta.tagClass,
}));

