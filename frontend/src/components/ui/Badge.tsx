import clsx from 'clsx';
import type { ReactNode } from 'react';

type Tone = 'gold' | 'brand' | 'success' | 'error' | 'neutral';

const tones: Record<Tone, string> = {
  gold: 'bg-gold text-ink',
  brand: 'bg-brand text-surface',
  success: 'bg-success-50 text-success',
  error: 'bg-error-50 text-error',
  neutral: 'bg-ink/[0.06] text-ink',
};

export function Badge({ tone = 'gold', children, className }: { tone?: Tone; children: ReactNode; className?: string }) {
  return (
    <span
      className={clsx(
        'inline-flex h-6 items-center whitespace-nowrap rounded-full px-2.5 font-mono text-[11px] font-medium tracking-[0.1em] uppercase',
        tones[tone],
        className
      )}
    >
      {children}
    </span>
  );
}

/** Stock message per brief: 0 → "Rupture de stock", ≤ 3 → "Plus que N en stock". */
export function StockIndicator({ stock, className }: { stock: number; className?: string }) {
  if (stock <= 0) {
    return (
      <span className={clsx('inline-flex items-center gap-2 text-[14px] font-medium text-error', className)}>
        <span className="size-2 rounded-full bg-error" aria-hidden="true" />
        Rupture de stock
      </span>
    );
  }
  if (stock <= 3) {
    return (
      <span className={clsx('inline-flex items-center gap-2 text-[14px] font-medium text-[#8a5a10]', className)}>
        <span className="size-2 rounded-full bg-gold" aria-hidden="true" />
        Plus que {stock} en stock
      </span>
    );
  }
  return (
    <span className={clsx('inline-flex items-center gap-2 text-[14px] font-medium text-success', className)}>
      <span className="size-2 rounded-full bg-success" aria-hidden="true" />
      En stock
    </span>
  );
}
