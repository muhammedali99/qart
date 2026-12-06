import clsx from 'clsx';
import { ChevronLeftIcon, ChevronRightIcon } from './icons';

function pagesToShow(page: number, pages: number): (number | '…')[] {
  if (pages <= 7) return Array.from({ length: pages }, (_, i) => i + 1);
  const set = new Set([1, pages, page - 1, page, page + 1].filter((p) => p >= 1 && p <= pages));
  const sorted = [...set].sort((a, b) => a - b);
  const out: (number | '…')[] = [];
  sorted.forEach((p, i) => {
    if (i > 0 && p - sorted[i - 1] > 1) out.push('…');
    out.push(p);
  });
  return out;
}

export function Pagination({ page, pages, onChange }: { page: number; pages: number; onChange: (p: number) => void }) {
  if (pages <= 1) return null;
  const btn = 'inline-flex h-11 min-w-11 items-center justify-center rounded-[var(--radius-ui)] px-3 font-mono text-[14px] transition-colors';
  return (
    <nav aria-label="Pagination" className="mt-10 flex items-center justify-center gap-1.5">
      <button type="button" className={clsx(btn, 'hover:bg-ink/5 disabled:opacity-30')} onClick={() => onChange(page - 1)} disabled={page <= 1} aria-label="Page précédente">
        <ChevronLeftIcon className="size-5" />
      </button>
      {pagesToShow(page, pages).map((p, i) =>
        p === '…' ? (
          <span key={`e${i}`} className="px-1 text-muted">
            …
          </span>
        ) : (
          <button
            key={p}
            type="button"
            onClick={() => onChange(p)}
            aria-current={p === page ? 'page' : undefined}
            className={clsx(btn, p === page ? 'bg-brand text-surface' : 'hover:bg-ink/5')}
          >
            {p}
          </button>
        )
      )}
      <button type="button" className={clsx(btn, 'hover:bg-ink/5 disabled:opacity-30')} onClick={() => onChange(page + 1)} disabled={page >= pages} aria-label="Page suivante">
        <ChevronRightIcon className="size-5" />
      </button>
    </nav>
  );
}
