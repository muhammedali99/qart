import type { ReactNode } from 'react';
import { formatTND } from '@/lib/format';
import type { Millimes } from '@/types';

export function SummaryRow({ label, value, muted, strong }: { label: ReactNode; value: ReactNode; muted?: boolean; strong?: boolean }) {
  return (
    <div className={`flex items-baseline justify-between gap-4 ${muted ? 'text-[13px] text-muted' : 'text-[15px]'}`}>
      <dt className={strong ? 'text-[16px] font-semibold' : undefined}>{label}</dt>
      <dd className={`font-mono ${strong ? 'text-[22px] font-medium' : ''}`}>{value}</dd>
    </div>
  );
}

/** Totals block: subtotal, shipping, total and the "dont TVA" line required on cart/checkout. */
export function Totals({
  subtotal,
  shipping,
  shippingLabel = 'Livraison',
  total,
  vat,
}: {
  subtotal: Millimes;
  shipping: Millimes | null;
  shippingLabel?: ReactNode;
  total: Millimes;
  vat: Millimes;
}) {
  return (
    <dl className="space-y-2.5">
      <SummaryRow label="Sous-total" value={formatTND(subtotal)} />
      <SummaryRow
        label={shippingLabel}
        value={shipping == null ? <span className="font-sans text-[14px] text-muted">À l'étape suivante</span> : shipping === 0 ? <span className="font-sans font-semibold text-success">Offerte</span> : formatTND(shipping)}
      />
      <div className="my-1 border-t border-line" />
      <SummaryRow label="Total TTC" value={formatTND(total)} strong />
      <SummaryRow label="dont TVA (19 %)" value={formatTND(vat)} muted />
    </dl>
  );
}
