import clsx from 'clsx';

/**
 * "Couronne des cales" — the 26 slipways of the Cothon symbol, used as the loading indicator
 * (charte: "pour les visuels de lancement et les chargements").
 */
const STROKES = Array.from({ length: 26 }, (_, i) => {
  const a = (i / 26) * Math.PI * 2;
  const r1 = 24;
  const r2 = 30;
  return {
    x1: 56 + Math.cos(a) * r1,
    y1: 56 + Math.sin(a) * r1,
    x2: 56 + Math.cos(a) * r2,
    y2: 56 + Math.sin(a) * r2,
    o: 0.25 + (i / 26) * 0.75,
  };
});

interface SpinnerProps {
  size?: number;
  className?: string;
  label?: string;
  tone?: 'brand' | 'gold' | 'current';
}

export function Spinner({ size = 32, className, label = 'Chargement…', tone = 'brand' }: SpinnerProps) {
  const color = tone === 'brand' ? 'var(--color-brand)' : tone === 'gold' ? 'var(--color-gold)' : 'currentColor';
  return (
    <span role="status" aria-live="polite" className={clsx('inline-flex items-center justify-center', className)}>
      <svg width={size} height={size} viewBox="22 22 68 68" className="animate-spin-slow" aria-hidden="true">
        {STROKES.map((s, i) => (
          <line
            key={i}
            x1={s.x1}
            y1={s.y1}
            x2={s.x2}
            y2={s.y2}
            stroke={color}
            strokeOpacity={s.o}
            strokeWidth={3.2}
            strokeLinecap="round"
          />
        ))}
        <circle cx="56" cy="56" r="9" fill="var(--color-gold)" />
      </svg>
      <span className="sr-only">{label}</span>
    </span>
  );
}

export function PageLoader({ label = 'Chargement…' }: { label?: string }) {
  return (
    <div className="flex min-h-[50vh] flex-col items-center justify-center gap-4 text-muted">
      <Spinner size={56} label={label} />
      <p className="label-mono">{label}</p>
    </div>
  );
}
