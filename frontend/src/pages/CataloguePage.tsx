import clsx from 'clsx';
import { useMemo, useRef, useState } from 'react';
import { useParams, useSearchParams } from 'react-router';
import { useProducts } from '@/hooks/queries';
import { useTitle } from '@/components/layout/Layout';
import { CatalogFilters } from '@/components/product/CatalogFilters';
import { ProductGrid } from '@/components/product/ProductCard';
import { Pagination } from '@/components/ui/Pagination';
import { Drawer } from '@/components/ui/Drawer';
import { Button } from '@/components/ui/Button';
import { Alert, Breadcrumbs, EmptyState } from '@/components/ui/misc';
import { CloseIcon, FiltersIcon, SearchIcon } from '@/components/ui/icons';
import { countActiveFilters, parseCatalogParams, SORT_LABELS, updateParams } from '@/lib/catalogParams';
import { formatTNDShort, plural } from '@/lib/format';
import type { SortKey } from '@/types';

export default function CataloguePage() {
  const { slug } = useParams();
  const [params, setParams] = useSearchParams();
  const query = useMemo(() => parseCatalogParams(params, slug), [params, slug]);
  const { data, isLoading, isFetching, isError, error, refetch } = useProducts(query);
  const [filtersOpen, setFiltersOpen] = useState(false);
  const topRef = useRef<HTMLDivElement>(null);

  const title = data?.category?.name ?? (query.promo && !query.q ? 'Bonnes affaires' : query.q ? `Résultats pour « ${query.q} »` : 'Tout le catalogue');
  useTitle(title);

  const set = (changes: Record<string, string | undefined>) => setParams(updateParams(params, changes));
  const activeCount = countActiveFilters(query);

  const chips: { key: string; label: string; clear: () => void }[] = [
    ...(query.q ? [{ key: 'q', label: `« ${query.q} »`, clear: () => set({ q: undefined }) }] : []),
    ...(query.brand ?? []).map((b) => ({
      key: `b-${b}`,
      label: b,
      clear: () => set({ brand: query.brand!.filter((x) => x !== b).join(',') || undefined }),
    })),
    ...(query.minPrice != null || query.maxPrice != null
      ? [
          {
            key: 'price',
            label:
              query.minPrice != null && query.maxPrice != null
                ? `${formatTNDShort(query.minPrice)} – ${formatTNDShort(query.maxPrice)}`
                : query.minPrice != null
                  ? `Dès ${formatTNDShort(query.minPrice)}`
                  : `Jusqu'à ${formatTNDShort(query.maxPrice!)}`,
            clear: () => set({ minPrice: undefined, maxPrice: undefined }),
          },
        ]
      : []),
    ...(query.inStock ? [{ key: 'stock', label: 'En stock', clear: () => set({ inStock: undefined }) }] : []),
    ...(query.promo ? [{ key: 'promo', label: 'En promotion', clear: () => set({ promo: undefined }) }] : []),
  ];

  const resetAll = () => setParams(new URLSearchParams());

  const onPage = (p: number) => {
    setParams(updateParams(params, { page: p > 1 ? String(p) : undefined }, false));
    topRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  return (
    <div className="container-qart pt-6 pb-4">
      <Breadcrumbs items={[{ label: 'Accueil', to: '/' }, ...(data?.category ? [{ label: 'Catalogue', to: '/catalogue' }] : []), { label: title }]} />

      <header className="mt-5 mb-8 flex flex-col gap-2">
        <h1 className="text-[30px] leading-[1.05] font-extrabold sm:text-[40px]">{title}</h1>
        {data?.category?.description && <p className="max-w-2xl text-[16px] text-muted">{data.category.description}</p>}
      </header>

      <div className="grid gap-8 lg:grid-cols-[260px_1fr]">
        <aside className="hidden lg:block" aria-label="Filtres">
          <div className="sticky top-[140px] max-h-[calc(100dvh-160px)] overflow-y-auto pr-2">
            <CatalogFilters query={query} facets={data?.facets} />
          </div>
        </aside>

        <section aria-labelledby="results-count" ref={topRef} className="scroll-mt-[140px]">
          <div className="mb-5 flex flex-wrap items-center gap-3">
            <Button variant="outline" size="sm" className="lg:hidden" icon={<FiltersIcon className="size-[18px]" />} onClick={() => setFiltersOpen(true)}>
              Filtres{activeCount > 0 && <span className="rounded-full bg-brand px-1.5 font-mono text-[12px] text-surface">{activeCount}</span>}
            </Button>
            <p id="results-count" className="text-[15px] text-muted" aria-live="polite">
              {data ? plural(data.total, 'produit') : ' '}
            </p>
            <label className="ml-auto flex items-center gap-2 text-[14px]">
              <span className="hidden text-muted sm:inline">Trier par</span>
              <select
                value={query.sort}
                onChange={(e) => set({ sort: e.target.value === 'relevance' ? undefined : (e.target.value as SortKey) })}
                className="h-11 rounded-[var(--radius-ui)] border border-line-strong/70 bg-surface pr-9 pl-3 text-[15px] font-medium outline-none focus:border-brand"
                aria-label="Trier les produits"
              >
                {Object.entries(SORT_LABELS).map(([k, label]) => (
                  <option key={k} value={k}>
                    {label}
                  </option>
                ))}
              </select>
            </label>
          </div>

          {chips.length > 0 && (
            <div className="mb-5 flex flex-wrap items-center gap-2">
              {chips.map((c) => (
                <button
                  key={c.key}
                  type="button"
                  onClick={c.clear}
                  className="inline-flex h-9 items-center gap-1.5 rounded-full border border-brand/25 bg-brand-50 pr-2.5 pl-3.5 text-[14px] font-medium text-brand transition-colors hover:border-brand"
                  aria-label={`Retirer le filtre ${c.label}`}
                >
                  {c.label}
                  <CloseIcon className="size-4" />
                </button>
              ))}
              <button type="button" onClick={resetAll} className="h-9 px-2 text-[14px] font-medium text-muted underline-offset-4 hover:text-ink hover:underline">
                Tout effacer
              </button>
            </div>
          )}

          {isError ? (
            <Alert
              tone="error"
              title="Impossible de charger les produits"
              action={
                <Button size="sm" variant="outline" onClick={() => refetch()}>
                  Réessayer
                </Button>
              }
            >
              {(error as Error)?.message}
            </Alert>
          ) : data && data.items.length === 0 ? (
            <EmptyState
              title="Aucun produit trouvé"
              icon={<SearchIcon className="size-9" />}
              action={
                <Button variant="gold" onClick={resetAll}>
                  Effacer les filtres
                </Button>
              }
            >
              Essayez un autre mot-clé ou retirez quelques filtres.
            </EmptyState>
          ) : (
            <div className={clsx('transition-opacity', isFetching && !isLoading && 'opacity-60')}>
              <ProductGrid products={data?.items} loading={isLoading} skeletons={9} className="md:grid-cols-3 xl:grid-cols-3" />
            </div>
          )}

          {data && <Pagination page={data.page} pages={data.pages} onChange={onPage} />}
        </section>
      </div>

      <Drawer
        open={filtersOpen}
        onClose={() => setFiltersOpen(false)}
        side="bottom"
        title="Filtres"
        footer={
          <div className="grid grid-cols-2 gap-3">
            <Button variant="outline" onClick={resetAll} disabled={activeCount === 0}>
              Effacer
            </Button>
            <Button onClick={() => setFiltersOpen(false)}>Voir {data ? plural(data.total, 'produit') : 'les produits'}</Button>
          </div>
        }
      >
        <div className="px-5 py-5">
          <CatalogFilters query={query} facets={data?.facets} />
        </div>
      </Drawer>
    </div>
  );
}
