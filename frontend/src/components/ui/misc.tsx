import clsx from 'clsx';
import { useState, type ReactNode } from 'react';
import { Link } from 'react-router';
import { AlertIcon, ChevronRightIcon, ErrorIcon, InfoIcon, MinusIcon, PlusIcon, SuccessIcon } from './icons';

/* ---------- Image with placeholder fallback (brief: /images/placeholder.webp onError) ---------- */
export function Img({ src, alt, className, eager, sizes }: { src?: string; alt: string; className?: string; eager?: boolean; sizes?: string }) {
  const [failed, setFailed] = useState(false);
  return (
    <img
      src={!src || failed ? '/images/placeholder.webp' : src}
      alt={alt}
      loading={eager ? 'eager' : 'lazy'}
      decoding="async"
      sizes={sizes}
      onError={() => setFailed(true)}
      className={className}
    />
  );
}

/* ---------- Skeleton ---------- */
export function Skeleton({ className }: { className?: string }) {
  return <div aria-hidden="true" className={clsx('animate-pulse rounded-xl bg-ink/[0.07]', className)} />;
}

/* ---------- Alert (charte "Messages") ---------- */
type AlertTone = 'success' | 'error' | 'info' | 'warning';
const alertTones: Record<AlertTone, { box: string; Icon: typeof InfoIcon }> = {
  success: { box: 'bg-success-50 text-success', Icon: SuccessIcon },
  error: { box: 'bg-error-50 text-error', Icon: ErrorIcon },
  warning: { box: 'bg-gold-100 text-[#6e4a0e]', Icon: AlertIcon },
  info: { box: 'bg-brand-50 text-brand', Icon: InfoIcon },
};

export function Alert({ tone = 'info', title, children, className, action }: { tone?: AlertTone; title?: ReactNode; children?: ReactNode; className?: string; action?: ReactNode }) {
  const { box, Icon } = alertTones[tone];
  return (
    <div role={tone === 'error' ? 'alert' : 'status'} className={clsx('flex gap-3 rounded-[var(--radius-ui)] px-4 py-3.5 text-[15px]', box, className)}>
      <Icon className="mt-0.5 size-5 shrink-0" />
      <div className="min-w-0 flex-1">
        {title && <p className="font-semibold">{title}</p>}
        {children && <div className={clsx(title && 'mt-0.5', 'text-ink/80')}>{children}</div>}
      </div>
      {action}
    </div>
  );
}

/* ---------- Quantity stepper ---------- */
export function QuantityStepper({
  value,
  min = 1,
  max,
  onChange,
  disabled,
  size = 'md',
  label = 'Quantité',
}: {
  value: number;
  min?: number;
  max: number;
  onChange: (v: number) => void;
  disabled?: boolean;
  size?: 'sm' | 'md';
  label?: string;
}) {
  const h = size === 'sm' ? 'h-11' : 'h-12';
  return (
    <div
      role="group"
      aria-label={label}
      className={clsx('inline-flex items-center rounded-[var(--radius-ui)] border border-line-strong/70 bg-surface', h, disabled && 'opacity-60')}
    >
      <button
        type="button"
        className="flex h-full w-11 items-center justify-center rounded-l-[var(--radius-ui)] text-ink transition-colors hover:bg-ink/5 disabled:opacity-30"
        onClick={() => onChange(Math.max(min, value - 1))}
        disabled={disabled || value <= min}
        aria-label="Diminuer la quantité"
      >
        <MinusIcon className="size-4" />
      </button>
      <output aria-live="polite" className="w-8 text-center font-mono text-[16px] font-medium tabular-nums">
        {value}
      </output>
      <button
        type="button"
        className="flex h-full w-11 items-center justify-center rounded-r-[var(--radius-ui)] text-ink transition-colors hover:bg-ink/5 disabled:opacity-30"
        onClick={() => onChange(Math.min(max, value + 1))}
        disabled={disabled || value >= max}
        aria-label="Augmenter la quantité"
      >
        <PlusIcon className="size-4" />
      </button>
    </div>
  );
}

/* ---------- Section heading (mono label + Syne title) ---------- */
export function SectionHeading({ label, title, action, className }: { label?: string; title: ReactNode; action?: ReactNode; className?: string }) {
  return (
    <div className={clsx('flex items-end justify-between gap-4', className)}>
      <div>
        {label && <p className="label-mono mb-2 text-muted">{label}</p>}
        <h2 className="text-[24px] leading-[1.1] font-extrabold sm:text-[28px]">{title}</h2>
      </div>
      {action}
    </div>
  );
}

/* ---------- Breadcrumbs ---------- */
export function Breadcrumbs({ items }: { items: { label: string; to?: string }[] }) {
  return (
    <nav aria-label="Fil d'Ariane" className="scrollbar-none overflow-x-auto">
      <ol className="flex items-center gap-1.5 text-[13px] whitespace-nowrap text-muted">
        {items.map((item, i) => (
          <li key={i} className="flex items-center gap-1.5">
            {i > 0 && <ChevronRightIcon className="size-3.5 opacity-60" />}
            {item.to ? (
              <Link to={item.to} className="hover:text-brand hover:underline">
                {item.label}
              </Link>
            ) : (
              <span aria-current="page" className="font-medium text-ink">
                {item.label}
              </span>
            )}
          </li>
        ))}
      </ol>
    </nav>
  );
}

/* ---------- Empty state ---------- */
export function EmptyState({ title, children, action, icon }: { title: string; children?: ReactNode; action?: ReactNode; icon?: ReactNode }) {
  return (
    <div className="card flex flex-col items-center px-6 py-14 text-center">
      <div className="mb-5 flex size-20 items-center justify-center rounded-full bg-sand text-brand">{icon ?? <CothonMark className="size-12" />}</div>
      <h2 className="text-[22px] font-extrabold">{title}</h2>
      {children && <div className="mt-2 max-w-md text-[15px] text-muted">{children}</div>}
      {action && <div className="mt-6">{action}</div>}
    </div>
  );
}

/* ---------- Simplified Cothon symbol (charte: "sous 40 px : sans les cales") ---------- */
export function CothonMark({ className }: { className?: string }) {
  return (
    <svg viewBox="8 8 98 98" className={className} aria-hidden="true">
      <circle cx="56" cy="56" r="40" fill="none" stroke="var(--color-brand)" strokeWidth="13" />
      <circle cx="56" cy="56" r="11" fill="var(--color-gold)" />
      <path d="M80 80 L101 101" stroke="var(--color-gold)" strokeWidth="13" strokeLinecap="butt" />
    </svg>
  );
}
