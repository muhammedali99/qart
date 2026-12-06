import clsx from 'clsx';
import { useState } from 'react';
import { Link, useSearchParams } from 'react-router';
import { useCategories } from '@/hooks/queries';
import { dinarsToMillimes, formatTNDShort } from '@/lib/format';
import { updateParams } from '@/lib/catalogParams';
import { Checkbox } from '@/components/ui/Field';
import type { ProductList, ProductQuery } from '@/types';

const PRICE_RANGES: { label: string; min?: number; max?: number }[] = [
  { label: 'Moins de 200 DT', max: 200000 },
  { label: '200 à 1 000 DT', min: 200000, max: 1000000 },
  { label: '1 000 à 3 000 DT', min: 1000000, max: 3000000 },
  { label: 'Plus de 3 000 DT', min: 3000000 },
];

const priceInput =
  'h-11 w-full rounded-[10px] border border-line-strong/70 bg-surface px-3 font-mono text-[14px] outline-none focus:border-brand focus:ring-4 focus:ring-brand/10';

/** Local text state, re-initialised (via `key`) whenever the URL price filter changes. */
function PriceInputs({
  minPrice,
  maxPrice,
  facets,
  onApply,
}: {
  minPrice?: number;
  maxPrice?: number;
  facets?: ProductList['facets'];
  onApply: (lo?: number, hi?: number) => void;
}) {
  const [min, setMin] = useState(minPrice != null ? String(minPrice / 1000) : '');
  const [max, setMax] = useState(maxPrice != null ? String(maxPrice / 1000) : '');
  const apply = (e?: React.FormEvent) => {
    e?.preventDefault();
    const lo = dinarsToMillimes(min);
    const hi = dinarsToMillimes(max);
    if (lo !== minPrice || hi !== maxPrice) onApply(lo, hi);
  };
  return (
    <form onSubmit={apply} className="flex items-end gap-2">
      <label className="flex-1">
        <span className="mb-1 block text-[12px] text-muted">Min (DT)</span>
        <input
          inputMode="decimal"
          value={min}
          onChange={(e) => setMin(e.target.value)}
          onBlur={() => apply()}
          placeholder={facets ? String(Math.floor(facets.price.min / 1000)) : '0'}
          className={priceInput}
        />
      </label>
      <span className="pb-3 text-muted">–</span>
      <label className="flex-1">
        <span className="mb-1 block text-[12px] text-muted">Max (DT)</span>
        <input
          inputMode="decimal"
          value={max}
          onChange={(e) => setMax(e.target.value)}
          onBlur={() => apply()}
          placeholder={facets ? String(Math.ceil(facets.price.max / 1000)) : ''}
          className={priceInput}
        />
      </label>
      <button type="submit" className="sr-only">
        Appliquer le prix
      </button>
    </form>
  );
}

function Group({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="border-b border-line py-5 first:pt-0 last:border-0">
      <h3 className="label-mono mb-3 text-muted">{title}</h3>
      {children}
    </div>
  );
}

export function CatalogFilters({ query, facets }: { query: ProductQuery; facets?: ProductList['facets'] }) {
  const [params, setParams] = useSearchParams();
  const { data: categories } = useCategories();
  const set = (changes: Record<string, string | undefined>) => setParams(updateParams(params, changes));

  const toggleBrand = (brand: string) => {
    const current = new Set(query.brand);
    if (current.has(brand)) current.delete(brand);
    else current.add(brand);
    set({ brand: [...current].join(',') || undefined });
  };

  // Keep the text search when switching category; brand filters are category-specific.
  const categoryHref = (slug?: string) => {
    const keep = new URLSearchParams();
    if (query.q) keep.set('q', query.q);
    if (query.promo) keep.set('promo', 'true');
    const qs = keep.toString();
    return `${slug ? `/categorie/${slug}` : '/catalogue'}${qs ? `?${qs}` : ''}`;
  };

  const linkCls = (active: boolean) =>
    clsx(
      'flex min-h-10 items-center justify-between rounded-lg px-2.5 text-[15px] transition-colors',
      active ? 'bg-brand-50 font-semibold text-brand' : 'text-ink hover:bg-ink/5'
    );

  return (
    <div>
      <Group title="Catégorie">
        <ul className="-mx-2.5 space-y-0.5">
          <li>
            <Link to={categoryHref()} className={linkCls(!query.category)}>
              Tout le catalogue
            </Link>
          </li>
          {categories?.map((c) => (
            <li key={c.slug}>
              <Link to={categoryHref(c.slug)} className={linkCls(query.category === c.slug)}>
                {c.name}
                <span className="font-mono text-[12px] text-muted">{c.productCount}</span>
              </Link>
            </li>
          ))}
        </ul>
      </Group>

      {facets && facets.brands.length > 1 && (
        <Group title="Marque">
          {facets.brands.map((b) => (
            <Checkbox key={b.name} label={b.name} count={b.count} checked={query.brand?.includes(b.name) ?? false} onChange={() => toggleBrand(b.name)} />
          ))}
        </Group>
      )}

      <Group title="Prix">
        <PriceInputs
          key={`${query.minPrice ?? ''}-${query.maxPrice ?? ''}`}
          minPrice={query.minPrice}
          maxPrice={query.maxPrice}
          facets={facets}
          onApply={(lo, hi) => set({ minPrice: lo != null ? String(lo) : undefined, maxPrice: hi != null ? String(hi) : undefined })}
        />
        <div className="mt-3 flex flex-wrap gap-1.5">
          {PRICE_RANGES.map((r) => {
            const active = query.minPrice === r.min && query.maxPrice === r.max;
            return (
              <button
                key={r.label}
                type="button"
                aria-pressed={active}
                onClick={() =>
                  set(active ? { minPrice: undefined, maxPrice: undefined } : { minPrice: r.min != null ? String(r.min) : undefined, maxPrice: r.max != null ? String(r.max) : undefined })
                }
                className={clsx(
                  'min-h-9 rounded-full border px-3 text-[13px] transition-colors',
                  active ? 'border-brand bg-brand text-surface' : 'border-line-strong/70 bg-surface hover:border-brand'
                )}
              >
                {r.label}
              </button>
            );
          })}
        </div>
        {facets && facets.price.max > 0 && (
          <p className="mt-3 font-mono text-[12px] text-muted">
            De {formatTNDShort(facets.price.min)} à {formatTNDShort(facets.price.max)}
          </p>
        )}
      </Group>

      <Group title="Disponibilité">
        <Checkbox label="En stock uniquement" checked={query.inStock ?? false} onChange={(e) => set({ inStock: e.target.checked ? 'true' : undefined })} />
        <Checkbox label="En promotion" checked={query.promo ?? false} onChange={(e) => set({ promo: e.target.checked ? 'true' : undefined })} />
      </Group>
    </div>
  );
}
