'use client';
import { ChevronLeft, ChevronRight } from 'lucide-react';

/** Page numbers to show: first, last and the two either side of the current one, with null for each gap. */
function pages(page: number, count: number): (number | null)[] {
  const keep = [...new Set([1, count, ...[-2, -1, 0, 1, 2].map((d) => page + d)])].filter((p) => p >= 1 && p <= count).sort((a, b) => a - b);
  return keep.flatMap((p, i) => (i && p - keep[i - 1] > 1 ? [null, p] : [p]));
}

const btn = 'inline-flex h-9 min-w-9 items-center justify-center rounded-lg border bg-card px-2 text-sm font-medium outline-none hover:bg-muted focus-visible:ring-3 focus-visible:ring-ring/50 disabled:pointer-events-none disabled:opacity-50';

/** Numbered pages with Trước/Sau. Renders nothing when there is a single page. */
export function Pager({ page, count, onPage, disabled, always }: { page: number; count: number; onPage: (p: number) => void; disabled?: boolean; always?: boolean }) {
  if (count <= 1 && !always) return null;
  return (
    <nav aria-label="Phân trang" className="flex flex-wrap items-center justify-center gap-1">
      <button className={btn} aria-label="Trang trước" disabled={disabled || page <= 1} onClick={() => onPage(page - 1)}>
        <ChevronLeft className="size-4" />
      </button>
      {pages(page, count).map((p, i) =>
        p === null ? (
          <span key={`gap${i}`} className="px-1 text-muted-foreground">…</span>
        ) : (
          <button key={p} className={`${btn} ${p === page ? 'border-primary bg-primary text-primary-foreground hover:bg-primary' : ''}`} aria-current={p === page ? 'page' : undefined} disabled={disabled} onClick={() => onPage(p)}>
            {p}
          </button>
        ),
      )}
      <button className={btn} aria-label="Trang sau" disabled={disabled || page >= count} onClick={() => onPage(page + 1)}>
        <ChevronRight className="size-4" />
      </button>
    </nav>
  );
}
