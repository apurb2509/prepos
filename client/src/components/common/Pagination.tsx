import { ChevronLeft, ChevronRight } from 'lucide-react';

interface PaginationProps {
  page: number;
  totalPages: number;
  totalItems: number;
  itemLabel?: string;
  onPageChange: (page: number) => void;
}

function buildPageNumbers(current: number, total: number): Array<number | 'ellipsis-l' | 'ellipsis-r'> {
  if (total <= 7) {
    return Array.from({ length: total }, (_, i) => i + 1);
  }

  const pages: Array<number | 'ellipsis-l' | 'ellipsis-r'> = [1];
  const start = Math.max(2, current - 1);
  const end = Math.min(total - 1, current + 1);

  if (start > 2) {
    pages.push('ellipsis-l');
  }

  for (let p = start; p <= end; p++) {
    pages.push(p);
  }

  if (end < total - 1) {
    pages.push('ellipsis-r');
  }

  pages.push(total);
  return pages;
}

export function Pagination({
  page,
  totalPages,
  totalItems,
  itemLabel = 'items',
  onPageChange,
}: PaginationProps) {
  const safeTotal = Math.max(1, totalPages);
  const safePage = Math.max(1, Math.min(safeTotal, page));
  const pages = buildPageNumbers(safePage, safeTotal);

  return (
    <div
      data-testid="pagination-controls"
      className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-2 text-xs text-muted"
    >
      <span>
        Page <strong className="text-main">{safePage}</strong> of{' '}
        <strong className="text-main">{safeTotal}</strong> ({totalItems} {itemLabel})
      </span>

      <nav className="flex flex-wrap items-center gap-1.5" aria-label="Pagination">
        <button
          type="button"
          disabled={safePage <= 1}
          onClick={() => onPageChange(safePage - 1)}
          aria-label="Previous page"
          className="inline-flex items-center gap-1 h-8 px-2.5 rounded-lg border border-subtle bg-card text-xs font-medium text-main transition-transform duration-150 hover:border-[#3730A3]/60 active:scale-95 disabled:opacity-40 disabled:pointer-events-none"
        >
          <ChevronLeft className="w-3.5 h-3.5" />
          <span>Prev</span>
        </button>

        {pages.map((entry) =>
          typeof entry === 'number' ? (
            <button
              key={entry}
              type="button"
              aria-current={entry === safePage ? 'page' : undefined}
              onClick={() => onPageChange(entry)}
              className={`min-w-8 h-8 px-2 rounded-lg text-xs font-semibold tabular-nums transition-transform duration-150 active:scale-95 ${
                entry === safePage
                  ? 'bg-[#3730A3] text-white shadow-sm'
                  : 'border border-subtle bg-card text-main/85 hover:text-[#3730A3] dark:hover:text-white hover:border-[#3730A3]/50'
              }`}
            >
              {entry}
            </button>
          ) : (
            <span key={entry} className="px-1 text-muted select-none">
              …
            </span>
          )
        )}

        <button
          type="button"
          disabled={safePage >= safeTotal}
          onClick={() => onPageChange(safePage + 1)}
          aria-label="Next page"
          className="inline-flex items-center gap-1 h-8 px-2.5 rounded-lg border border-subtle bg-card text-xs font-medium text-main transition-transform duration-150 hover:border-[#3730A3]/60 active:scale-95 disabled:opacity-40 disabled:pointer-events-none"
        >
          <span>Next</span>
          <ChevronRight className="w-3.5 h-3.5" />
        </button>
      </nav>
    </div>
  );
}

