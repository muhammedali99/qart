import clsx from 'clsx';
import { formatTND } from '@/lib/format';
import { StoreIcon, TruckIcon, ClockIcon } from '@/components/ui/icons';
import { Skeleton } from '@/components/ui/misc';
import type { ShippingMethodOption } from '@/types';

const ICONS: Record<string, typeof TruckIcon> = { standard: TruckIcon, express: ClockIcon, pickup: StoreIcon };

function priceLabel(m: ShippingMethodOption) {
  if (m.price === 0 && m.basePrice > 0) return <span className="font-semibold text-success">Offerte</span>;
  if (m.price === 0) return <span className="font-semibold text-success">Gratuit</span>;
  return <span className="font-mono">{formatTND(m.price)}</span>;
}

interface Props {
  methods?: ShippingMethodOption[];
  value: string;
  onChange: (code: string) => void;
  governorate?: string;
  error?: string;
}

export function ShippingMethodPicker({ methods, value, onChange, governorate, error }: Props) {
  if (!methods) {
    return (
      <div className="space-y-3">
        {[0, 1, 2].map((i) => (
          <Skeleton key={i} className="h-[76px]" />
        ))}
      </div>
    );
  }
  return (
    <fieldset>
      <legend className="sr-only">Mode de livraison</legend>
      <div className="space-y-3" role="radiogroup">
        {methods.map((m) => {
          const Icon = ICONS[m.code] ?? TruckIcon;
          const checked = value === m.code;
          const restricted = Array.isArray(m.governorates) ? m.governorates.join(', ').replace(/, ([^,]*)$/, ' et $1') : null;
          return (
            <label
              key={m.code}
              className={clsx(
                'flex cursor-pointer items-center gap-4 rounded-2xl border-[1.5px] bg-surface p-4 transition-[border-color,background-color]',
                checked ? 'border-brand bg-brand-50/60' : 'border-line hover:border-line-strong',
                !m.available && 'cursor-not-allowed opacity-55 hover:border-line'
              )}
            >
              <input
                type="radio"
                name="shippingMethod"
                value={m.code}
                checked={checked}
                disabled={!m.available}
                onChange={() => onChange(m.code)}
                className="size-5 shrink-0 accent-[var(--color-brand)]"
              />
              <Icon className={clsx('size-6 shrink-0', checked ? 'text-brand' : 'text-muted')} />
              <span className="min-w-0 flex-1">
                <span className="block text-[15px] font-semibold">{m.label}</span>
                <span className="block text-[13px] text-muted">
                  {!m.available
                    ? `Uniquement pour ${restricted}${governorate ? '' : ' — choisissez votre gouvernorat'}`
                    : m.code === 'standard' && m.freeFrom && m.price > 0
                      ? `Offerte dès ${formatTND(m.freeFrom)} d'achat`
                      : m.code === 'pickup'
                        ? 'Récupérez votre commande en boutique'
                        : m.code === 'express'
                          ? 'Livraison le lendemain'
                          : 'Partout en Tunisie'}
                </span>
              </span>
              <span className="text-[15px] whitespace-nowrap">{priceLabel(m)}</span>
            </label>
          );
        })}
      </div>
      {error && (
        <p role="alert" className="mt-2 text-[13px] font-medium text-error">
          {error}
        </p>
      )}
    </fieldset>
  );
}
