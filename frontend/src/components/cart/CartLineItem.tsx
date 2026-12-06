import clsx from 'clsx';
import { Link } from 'react-router';
import { useCart } from '@/context/CartContext';
import { formatTND } from '@/lib/format';
import { Img, QuantityStepper } from '@/components/ui/misc';
import { TrashIcon } from '@/components/ui/icons';
import type { CartLine } from '@/types';

const issueText: Record<NonNullable<CartLine['issue']>, (l: CartLine) => string> = {
  out_of_stock: () => 'Rupture de stock : retirez cet article pour continuer.',
  insufficient_stock: (l) => `Plus que ${l.stock} en stock : réduisez la quantité.`,
  unavailable: () => "Cet article n'est plus disponible.",
};

export function CartLineItem({ line, compact = false, onNavigate }: { line: CartLine; compact?: boolean; onNavigate?: () => void }) {
  const { updateQuantity, removeItem, isPending } = useCart();
  const pending = isPending(line.variantSku);
  const showVariant = line.variantLabel && line.variantLabel !== 'Standard';
  const href = line.slug ? `/produit/${line.slug}?sku=${encodeURIComponent(line.variantSku)}` : undefined;
  const maxQty = Math.max(line.quantity, line.maxQuantity) || 1;

  return (
    <li className={clsx('flex gap-4', compact ? 'py-4' : 'py-5')}>
      <Link
        to={href ?? '#'}
        onClick={onNavigate}
        className={clsx('shrink-0 overflow-hidden rounded-2xl bg-sand-200', compact ? 'size-20' : 'size-24 sm:size-28')}
        tabIndex={-1}
        aria-hidden="true"
      >
        <Img src={line.image} alt="" className="size-full object-cover" />
      </Link>

      <div className="flex min-w-0 flex-1 flex-col">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            {line.brand && !compact && <p className="label-mono text-[11px] text-muted">{line.brand}</p>}
            {href ? (
              <Link to={href} onClick={onNavigate} className="line-clamp-2 text-[15px] leading-snug font-semibold hover:text-brand">
                {line.name}
              </Link>
            ) : (
              <p className="text-[15px] font-semibold">{line.name}</p>
            )}
            {showVariant && <p className="mt-0.5 font-mono text-[12.5px] text-muted">{line.variantLabel}</p>}
          </div>
          <p className={clsx('font-mono font-medium whitespace-nowrap', compact ? 'text-[14px]' : 'text-[16px]')}>{formatTND(line.lineTotal)}</p>
        </div>

        {line.issue && (
          <p role="alert" className="mt-2 rounded-lg bg-error-50 px-2.5 py-1.5 text-[13px] font-medium text-error">
            {issueText[line.issue](line)}
          </p>
        )}

        <div className="mt-auto flex items-center justify-between gap-3 pt-3">
          {line.issue === 'out_of_stock' || line.issue === 'unavailable' ? (
            <span />
          ) : (
            <QuantityStepper
              size="sm"
              value={line.quantity}
              max={maxQty}
              onChange={(q) => updateQuantity(line.variantSku, q)}
              disabled={pending}
              label={`Quantité pour ${line.name}`}
            />
          )}
          <div className="flex items-center gap-2">
            {!compact && line.quantity > 1 && <span className="hidden font-mono text-[12px] text-muted sm:inline">{formatTND(line.unitPrice)} / u.</span>}
            <button
              type="button"
              onClick={() => removeItem(line.variantSku)}
              className="inline-flex h-11 items-center gap-1.5 rounded-lg px-2.5 text-[14px] font-medium text-muted transition-colors hover:bg-error-50 hover:text-error"
              aria-label={`Retirer ${line.name} du panier`}
            >
              <TrashIcon className="size-[18px]" />
              {!compact && <span className="hidden sm:inline">Retirer</span>}
            </button>
          </div>
        </div>
      </div>
    </li>
  );
}
