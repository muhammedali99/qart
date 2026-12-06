import clsx from 'clsx';
import { formatTND } from '@/lib/format';
import type { Millimes } from '@/types';

interface PriceProps {
  amount: Millimes;
  compareAt?: Millimes | null;
  from?: boolean;
  size?: 'sm' | 'md' | 'lg' | 'xl';
  className?: string;
}

const sizes = {
  sm: 'text-[15px]',
  md: 'text-[17px]',
  lg: 'text-[22px]',
  xl: 'text-[30px] leading-none',
};

/** Prices are set in IBM Plex Mono (charte). Old price struck through when on promotion. */
export function Price({ amount, compareAt, from, size = 'md', className }: PriceProps) {
  const promo = compareAt != null && compareAt > amount;
  return (
    <span className={clsx('inline-flex flex-wrap items-baseline gap-x-2 gap-y-0.5', className)}>
      {from && <span className="text-[13px] font-medium text-muted">À partir de</span>}
      <span className={clsx('font-mono font-medium tracking-tight', sizes[size], promo ? 'text-brand' : 'text-ink')}>
        {formatTND(amount)}
      </span>
      {promo && (
        <span className="font-mono text-[13px] text-muted line-through decoration-muted/70">
          <span className="sr-only">Prix habituel : </span>
          {formatTND(compareAt!)}
        </span>
      )}
    </span>
  );
}
