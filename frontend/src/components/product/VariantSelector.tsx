import clsx from 'clsx';
import { findVariant, selectOption, valueState, type Selection } from '@/lib/variants';
import { formatTNDShort } from '@/lib/format';
import type { ProductDetail, Variant } from '@/types';

/** Approximate swatches for colour options found in the catalogue. */
const SWATCHES: Record<string, string> = {
  Argent: '#C9CDD3',
  'Bleu nuit': '#1F3550',
  Noir: '#1C1320',
  Blanc: '#F7F5F0',
  Sable: '#DCC9A6',
  Pourpre: '#4A1942',
  Gris: '#8E8E93',
  Graphite: '#3B3B3F',
};

interface Props {
  product: ProductDetail;
  selection: Selection;
  current?: Variant;
  onChange: (next: Selection) => void;
}

/**
 * Option selectors built from `product.options`. Each value shows whether the combination exists
 * and is in stock; choosing an impossible combination switches to the closest existing variant.
 */
export function VariantSelector({ product, selection, current, onChange }: Props) {
  const fixed = product.options.filter((o) => o.values.length === 1);
  const selectable = product.options.filter((o) => o.values.length > 1);

  if (!product.options.length) return null;

  return (
    <div className="space-y-5">
      {selectable.map((option) => {
        const isColor = option.name === 'Couleur';
        return (
          <fieldset key={option.name}>
            <legend className="mb-2.5 text-[14px]">
              <span className="font-semibold">{option.name}</span>
              <span className="text-muted"> : {selection[option.name]}</span>
            </legend>
            <div className="flex flex-wrap gap-2" role="radiogroup" aria-label={option.name}>
              {option.values.map((value) => {
                const state = valueState(product, selection, option.name, value);
                const selected = selection[option.name] === value;
                const target = findVariant(product, selectOption(product, selection, option.name, value));
                const showPrice = !isColor && target && current && target.price !== current.price;
                return (
                  <button
                    key={value}
                    type="button"
                    role="radio"
                    aria-checked={selected}
                    onClick={() => onChange(selectOption(product, selection, option.name, value))}
                    title={state === 'out_of_stock' ? 'Rupture de stock' : state === 'unavailable' ? 'Non disponible avec la sélection actuelle' : undefined}
                    className={clsx(
                      'relative inline-flex min-h-12 items-center gap-2.5 rounded-[var(--radius-ui)] border-[1.5px] px-4 text-left text-[14.5px] transition-[border-color,background-color,color]',
                      selected ? 'border-brand bg-brand-50 font-semibold text-brand' : 'border-line-strong/70 bg-surface hover:border-brand/60',
                      state === 'unavailable' && !selected && 'border-dashed text-muted',
                      state === 'out_of_stock' && !selected && 'text-muted'
                    )}
                  >
                    {isColor && (
                      <span
                        className="size-5 shrink-0 rounded-full border border-ink/15 shadow-[inset_0_1px_2px_rgb(0_0_0/0.15)]"
                        style={{ background: SWATCHES[value] ?? '#ccc' }}
                        aria-hidden="true"
                      />
                    )}
                    <span className="flex flex-col py-1.5 leading-tight">
                      <span className={clsx(state === 'out_of_stock' && 'line-through decoration-1')}>{value}</span>
                      {showPrice && <span className="mt-0.5 font-mono text-[11.5px] font-normal text-muted">{formatTNDShort(target.price)}</span>}
                    </span>
                    {state === 'out_of_stock' && <span className="sr-only">(rupture de stock)</span>}
                    {state === 'unavailable' && <span className="sr-only">(combinaison indisponible)</span>}
                  </button>
                );
              })}
            </div>
          </fieldset>
        );
      })}

      {fixed.length > 0 && (
        <dl className="grid gap-1 text-[14px]">
          {fixed.map((o) => (
            <div key={o.name} className="flex gap-1.5">
              <dt className="font-semibold">{o.name} :</dt>
              <dd className="text-muted">{o.values[0]}</dd>
            </div>
          ))}
        </dl>
      )}
    </div>
  );
}
