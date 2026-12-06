import { formatTND } from '@/lib/format';
import { TruckIcon } from '@/components/ui/icons';
import type { Cart } from '@/types';

export function FreeShippingProgress({ cart }: { cart: Cart }) {
  if (cart.freeShippingThreshold == null || cart.items.length === 0) return null;
  const remaining = cart.amountToFreeShipping ?? 0;
  const pct = Math.min(100, Math.round((cart.subtotal / cart.freeShippingThreshold) * 100));
  const done = remaining === 0;

  return (
    <div className="rounded-2xl border border-line bg-surface p-4">
      <p className="flex items-center gap-2 text-[14px]">
        <TruckIcon className={done ? 'size-5 text-success' : 'size-5 text-brand'} />
        {done ? (
          <span>
            <strong className="font-semibold text-success">Livraison standard offerte</strong> pour cette commande.
          </span>
        ) : (
          <span>
            Plus que <strong className="font-mono font-medium">{formatTND(remaining)}</strong> pour la livraison standard offerte.
          </span>
        )}
      </p>
      <div
        className="mt-3 h-2 overflow-hidden rounded-full bg-sand-200"
        role="progressbar"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={pct}
        aria-label="Progression vers la livraison offerte"
      >
        <div className={`h-full rounded-full transition-[width] duration-500 ${done ? 'bg-success' : 'bg-gold'}`} style={{ width: `${pct}%` }} />
      </div>
    </div>
  );
}
