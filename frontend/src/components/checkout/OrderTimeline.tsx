import clsx from 'clsx';
import { CheckIcon } from '@/components/ui/icons';
import type { OrderStatus } from '@/types';

const FLOW: { code: OrderStatus; label: string }[] = [
  { code: 'pending', label: 'Commande reçue' },
  { code: 'paid', label: 'Paiement confirmé' },
  { code: 'shipped', label: 'Expédiée' },
  { code: 'delivered', label: 'Livrée' },
];

export function OrderTimeline({ status }: { status: OrderStatus }) {
  if (status === 'failed' || status === 'cancelled') return null;
  const current = FLOW.findIndex((s) => s.code === status);
  return (
    <ol className="grid grid-cols-4 gap-2" aria-label="Suivi de la commande">
      {FLOW.map((s, i) => {
        const done = i <= current;
        return (
          <li key={s.code} className="flex flex-col gap-2" aria-current={i === current ? 'step' : undefined}>
            <span className="flex items-center">
              <span
                className={clsx(
                  'flex size-8 shrink-0 items-center justify-center rounded-full border-2',
                  done ? 'border-brand bg-brand text-surface' : 'border-line-strong bg-surface text-muted'
                )}
              >
                {done ? <CheckIcon className="size-4" /> : <span className="font-mono text-[12px]">{i + 1}</span>}
              </span>
              {i < FLOW.length - 1 && <span className={clsx('ml-2 h-0.5 flex-1 rounded', i < current ? 'bg-brand' : 'bg-line-strong')} />}
            </span>
            <span className={clsx('text-[13px] leading-tight', done ? 'font-semibold text-ink' : 'text-muted')}>{s.label}</span>
          </li>
        );
      })}
    </ol>
  );
}
