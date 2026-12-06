import clsx from 'clsx';
import { CheckIcon } from '@/components/ui/icons';

const STEPS = ['Panier', 'Livraison', 'Paiement', 'Confirmation'];

export function StepIndicator({ current }: { current: number }) {
  return (
    <ol className="flex items-center gap-2 sm:gap-3" aria-label="Étapes de la commande">
      {STEPS.map((label, i) => {
        const done = i < current;
        const active = i === current;
        return (
          <li key={label} className="flex items-center gap-2 sm:gap-3" aria-current={active ? 'step' : undefined}>
            {i > 0 && <span className={clsx('h-px w-4 sm:w-10', done || active ? 'bg-brand' : 'bg-line-strong')} aria-hidden="true" />}
            <span className="flex items-center gap-2">
              <span
                className={clsx(
                  'flex size-7 items-center justify-center rounded-full font-mono text-[12px] font-medium',
                  done && 'bg-brand text-surface',
                  active && 'bg-gold text-ink',
                  !done && !active && 'border border-line-strong text-muted'
                )}
              >
                {done ? <CheckIcon className="size-4" /> : i + 1}
              </span>
              <span className={clsx('text-[14px]', active ? 'font-semibold' : 'hidden text-muted sm:inline')}>{label}</span>
            </span>
          </li>
        );
      })}
    </ol>
  );
}
