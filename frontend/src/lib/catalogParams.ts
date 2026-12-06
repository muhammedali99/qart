import type { ProductQuery, SortKey } from '@/types';

const SORTS: SortKey[] = ['relevance', 'price_asc', 'price_desc', 'newest', 'name'];

export const SORT_LABELS: Record<SortKey, string> = {
  relevance: 'Pertinence',
  price_asc: 'Prix croissant',
  price_desc: 'Prix décroissant',
  newest: 'Nouveautés',
  name: 'Nom (A → Z)',
};

export const PAGE_SIZE = 12;

const int = (v: string | null) => {
  if (v == null || v === '') return undefined;
  const n = Number(v);
  return Number.isInteger(n) && n >= 0 ? n : undefined;
};

/** URL search params -> API query. The URL is the single source of truth for filters. */
export function parseCatalogParams(params: URLSearchParams, category?: string): ProductQuery {
  const sort = params.get('sort') as SortKey | null;
  return {
    category,
    q: params.get('q')?.trim() || undefined,
    brand: params.get('brand')?.split(',').filter(Boolean) ?? [],
    minPrice: int(params.get('minPrice')),
    maxPrice: int(params.get('maxPrice')),
    inStock: params.get('inStock') === 'true',
    promo: params.get('promo') === 'true',
    sort: sort && SORTS.includes(sort) ? sort : 'relevance',
    page: Math.max(1, int(params.get('page')) ?? 1),
    limit: PAGE_SIZE,
  };
}

/** Returns new params with `changes` applied; any filter change resets the page. */
export function updateParams(params: URLSearchParams, changes: Record<string, string | undefined | null>, resetPage = true) {
  const next = new URLSearchParams(params);
  for (const [k, v] of Object.entries(changes)) {
    if (v == null || v === '' || v === 'false') next.delete(k);
    else next.set(k, v);
  }
  if (resetPage && !('page' in changes)) next.delete('page');
  return next;
}

export function countActiveFilters(q: ProductQuery) {
  return (q.brand?.length ?? 0) + (q.minPrice != null || q.maxPrice != null ? 1 : 0) + (q.inStock ? 1 : 0) + (q.promo ? 1 : 0);
}
