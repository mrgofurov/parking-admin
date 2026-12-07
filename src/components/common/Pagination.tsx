import React from 'react';
import { ChevronLeft, ChevronRight, ChevronsLeft, ChevronsRight } from 'lucide-react';

interface PaginationProps {
  page: number;
  limit: number;
  total: number;
  onPageChange: (page: number) => void;
  onLimitChange?: (limit: number) => void;
  limitOptions?: number[];
}

/** Page numbers to show: always the first and last, the current one with a
 *  neighbour on each side, and '…' for the gaps. */
const pageItems = (page: number, pages: number): (number | '…')[] => {
  if (pages <= 7) return Array.from({ length: pages }, (_, i) => i + 1);
  const items: (number | '…')[] = [1];
  const from = Math.max(2, Math.min(page - 1, pages - 4));
  const to = Math.min(pages - 1, Math.max(page + 1, 5));
  if (from > 2) items.push('…');
  for (let p = from; p <= to; p++) items.push(p);
  if (to < pages - 1) items.push('…');
  items.push(pages);
  return items;
};

export const Pagination: React.FC<PaginationProps> = ({
  page,
  limit,
  total,
  onPageChange,
  onLimitChange,
  limitOptions = [15, 30, 50, 100],
}) => {
  const pages = Math.max(1, Math.ceil(total / limit));
  const first = total === 0 ? 0 : (page - 1) * limit + 1;
  const last = Math.min(page * limit, total);
  const go = (p: number) => onPageChange(Math.min(pages, Math.max(1, p)));

  const navBtn = 'mg-btn mg-btn-secondary !h-8 !w-8 !p-0 disabled:opacity-40 disabled:cursor-not-allowed';

  return (
    <div className="px-4 py-3 border-t border-[var(--mg-border)] flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs text-[var(--mg-text-secondary)] bg-[var(--mg-surface)]">
      <div className="flex items-center gap-3 flex-wrap">
        <span>
          <span className="font-semibold text-[var(--mg-text-primary)]">
            {first.toLocaleString()}–{last.toLocaleString()}
          </span>{' '}
          / {total.toLocaleString()} ta yozuv
        </span>
        {onLimitChange && (
          <label className="flex items-center gap-1.5">
            <span>Sahifada:</span>
            <select
              value={limit}
              onChange={(e) => onLimitChange(Number(e.target.value))}
              className="h-8 px-2 rounded-lg border border-[var(--mg-border)] bg-[var(--mg-surface)] text-[var(--mg-text-primary)] outline-none cursor-pointer"
            >
              {limitOptions.map((n) => (
                <option key={n} value={n}>
                  {n}
                </option>
              ))}
            </select>
          </label>
        )}
      </div>

      <div className="flex items-center gap-1 self-end sm:self-auto">
        <button onClick={() => go(1)} disabled={page <= 1} className={navBtn} title="Birinchi sahifa">
          <ChevronsLeft className="w-4 h-4" />
        </button>
        <button onClick={() => go(page - 1)} disabled={page <= 1} className={navBtn} title="Oldingi sahifa">
          <ChevronLeft className="w-4 h-4" />
        </button>

        {pageItems(page, pages).map((p, i) =>
          p === '…' ? (
            <span key={`gap-${i}`} className="w-8 text-center text-[var(--mg-text-muted)] select-none">
              …
            </span>
          ) : (
            <button
              key={p}
              onClick={() => go(p)}
              className={`mg-btn !h-8 !min-w-8 !px-2 !text-xs tabular-nums ${
                p === page ? 'mg-btn-primary' : 'mg-btn-ghost'
              }`}
              aria-current={p === page ? 'page' : undefined}
            >
              {p}
            </button>
          ),
        )}

        <button onClick={() => go(page + 1)} disabled={page >= pages} className={navBtn} title="Keyingi sahifa">
          <ChevronRight className="w-4 h-4" />
        </button>
        <button onClick={() => go(pages)} disabled={page >= pages} className={navBtn} title="Oxirgi sahifa">
          <ChevronsRight className="w-4 h-4" />
        </button>
      </div>
    </div>
  );
};
