import clsx from 'clsx';
import { useState } from 'react';
import { Link, Navigate } from 'react-router';
import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { orderApi } from '@/api';
import { toApiError } from '@/api/client';
import { queryKeys } from '@/hooks/queries';
import { useDebounced } from '@/hooks/useDebounced';
import { useAuth } from '@/context/AuthContext';
import { useToast } from '@/context/ToastContext';
import { useTitle } from '@/components/layout/Layout';
import { OrderThumbs, STATUS_TONE, itemCount } from '@/components/checkout/OrderList';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Alert, EmptyState, Skeleton } from '@/components/ui/misc';
import { PageLoader } from '@/components/ui/Spinner';
import { AlertIcon, CloseIcon, SearchIcon } from '@/components/ui/icons';
import { formatTND, plural } from '@/lib/format';
import type { AdminStats, Order, OrderStatus } from '@/types';

const FILTERS: { value?: OrderStatus; label: string }[] = [
  { label: 'Toutes' },
  { value: 'paid', label: 'À expédier' },
  { value: 'shipped', label: 'Expédiées' },
  { value: 'delivered', label: 'Livrées' },
  { value: 'pending', label: 'En attente' },
  { value: 'failed', label: 'Échouées' },
];

const NEXT: Partial<Record<OrderStatus, { to: OrderStatus; label: string }>> = {
  paid: { to: 'shipped', label: 'Marquer expédiée' },
  shipped: { to: 'delivered', label: 'Marquer livrée' },
};

const shortDate = (iso: string) =>
  new Intl.DateTimeFormat('fr-FR', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }).format(new Date(iso));

/** "Livraison standard (2 à 4 jours ouvrés)" → "Livraison standard": the delay is noise in a table. */
const methodName = (label: string) => label.replace(/\s*\(.*\)\s*$/, '');

function countFor(stats: AdminStats | undefined, status?: OrderStatus) {
  if (!stats) return undefined;
  if (status) return stats.counts[status] ?? 0;
  return Object.entries(stats.counts).reduce((a, [s, n]) => (s === 'cancelled' ? a : a + (n ?? 0)), 0);
}

function Kpi({ label, value, hint, accent }: { label: string; value?: string; hint?: string; accent?: boolean }) {
  return (
    <div className={clsx('rounded-[var(--radius-card)] border px-5 py-4', accent ? 'border-gold bg-gold-100' : 'border-line bg-surface')}>
      <p className="label-mono text-[11px] text-muted">{label}</p>
      {value === undefined ? <Skeleton className="mt-2 h-7 w-24" /> : <p className="mt-1.5 font-mono text-[18px] font-medium tracking-tight sm:text-[22px]">{value}</p>}
      {hint && <p className="mt-0.5 text-[13px] text-muted">{hint}</p>}
    </div>
  );
}

function Customer({ o }: { o: Order }) {
  return (
    <>
      <p className="font-medium">
        {o.shippingAddress.firstName} {o.shippingAddress.lastName}
      </p>
      <p className="truncate text-[12.5px] text-muted">{o.email}</p>
    </>
  );
}

function Issues({ o }: { o: Order }) {
  if (!o.fulfillmentIssues?.length) return null;
  return (
    <p className="mt-1.5 flex max-w-[260px] gap-1.5 text-[12px] text-error">
      <AlertIcon className="mt-px size-3.5 shrink-0" /> {o.fulfillmentIssues[0]}
    </p>
  );
}

/** Back-office (bonus): KPIs, search, status filters and shipping status updates. */
export default function AdminOrdersPage() {
  useTitle('Back-office');
  const { user, ready } = useAuth();
  const [status, setStatus] = useState<OrderStatus | undefined>();
  const [search, setSearch] = useState('');
  const q = useDebounced(search.trim(), 300);
  const qc = useQueryClient();
  const toast = useToast();
  const isAdmin = user?.role === 'admin';

  const { data: stats } = useQuery({ queryKey: queryKeys.adminStats, queryFn: orderApi.adminStats, enabled: isAdmin });
  const { data: orders, isLoading, isFetching, error } = useQuery({
    queryKey: queryKeys.adminOrders(status, q),
    queryFn: () => orderApi.adminList(status, q || undefined),
    enabled: isAdmin,
    placeholderData: keepPreviousData,
  });

  const mutation = useMutation({
    mutationFn: ({ id, to }: { id: string; to: OrderStatus }) => orderApi.adminUpdateStatus(id, to),
    onSuccess: (o) => {
      toast.success(`Commande ${o.number}`, `Statut : ${o.statusLabel.toLowerCase()}.`);
      void qc.invalidateQueries({ queryKey: ['orders', 'admin'] });
    },
    onError: (err) => toast.error('Mise à jour impossible', toApiError(err).message),
  });

  if (!ready) return <PageLoader />;
  if (!user) return <Navigate to="/connexion?redirect=/admin" replace />;
  if (!isAdmin) return <Navigate to="/compte" replace />;

  const action = (o: Order, block = false) => {
    const next = NEXT[o.status];
    if (!next) return null;
    return (
      <Button
        size="sm"
        variant={o.status === 'paid' ? 'primary' : 'outline'}
        block={block}
        loading={mutation.isPending && mutation.variables?.id === o.id}
        onClick={() => mutation.mutate({ id: o.id, to: next.to })}
        aria-label={`${next.label} : ${o.number}`}
      >
        {next.label}
      </Button>
    );
  };

  const toShip = stats?.counts.paid ?? 0;

  return (
    <div className="container-qart py-10">
      <p className="label-mono text-muted">Back-office</p>
      <h1 className="mt-2 text-[32px] font-extrabold sm:text-[40px]">Commandes</h1>

      <div className="mt-6 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Kpi label="À expédier" value={stats && String(toShip)} hint={toShip ? 'Payées, en attente d’envoi' : 'Rien en attente'} accent={toShip > 0} />
        <Kpi label="En livraison" value={stats && String(stats.counts.shipped ?? 0)} hint="Expédiées" />
        <Kpi label="Chiffre d’affaires" value={stats && formatTND(stats.revenue)} hint={stats && plural(stats.paidCount, 'commande payée', 'commandes payées')} />
        <Kpi label="Panier moyen" value={stats && formatTND(stats.averageBasket)} hint="TTC, livraison comprise" />
      </div>

      <div className="mt-8 flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
        <div className="scrollbar-none -mx-4 flex gap-2 overflow-x-auto px-4 lg:mx-0 lg:px-0" role="group" aria-label="Filtrer par statut">
          {FILTERS.map((f) => {
            const n = countFor(stats, f.value);
            const active = status === f.value;
            return (
              <button
                key={f.label}
                type="button"
                onClick={() => setStatus(f.value)}
                aria-pressed={active}
                className={clsx(
                  'inline-flex h-11 shrink-0 items-center gap-2 rounded-full border px-4 text-[14px] font-medium transition-colors',
                  active ? 'border-brand bg-brand text-surface' : 'border-line-strong/70 bg-surface hover:border-brand'
                )}
              >
                {f.label}
                {n !== undefined && (
                  <span className={clsx('min-w-6 rounded-full px-1.5 font-mono text-[12px]', active ? 'bg-surface/20' : 'bg-sand text-muted')}>{n}</span>
                )}
              </button>
            );
          })}
        </div>

        <div className="relative lg:w-[320px]">
          <SearchIcon className="pointer-events-none absolute top-1/2 left-4 size-5 -translate-y-1/2 text-muted" />
          <label htmlFor="admin-search" className="sr-only">
            Rechercher une commande
          </label>
          <input
            id="admin-search"
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="N° de commande, e-mail, nom…"
            className="h-11 w-full rounded-full border border-line-strong/70 bg-surface pr-11 pl-11 text-[15px] outline-none placeholder:text-muted/70 focus:border-brand focus:ring-4 focus:ring-brand/10 [&::-webkit-search-cancel-button]:hidden"
          />
          {search && (
            <button
              type="button"
              onClick={() => setSearch('')}
              className="absolute top-1/2 right-1.5 grid size-9 -translate-y-1/2 place-items-center rounded-full text-muted hover:bg-ink/5"
              aria-label="Effacer la recherche"
            >
              <CloseIcon className="size-4" />
            </button>
          )}
        </div>
      </div>

      <div className={clsx('mt-5 transition-opacity', isFetching && !isLoading && 'opacity-60')} aria-busy={isFetching}>
        {error ? (
          <Alert tone="error">{toApiError(error).message}</Alert>
        ) : isLoading ? (
          <Skeleton className="h-64" />
        ) : !orders?.length ? (
          <EmptyState title={q ? 'Aucun résultat' : 'Aucune commande'}>
            {q ? `Aucune commande ne correspond à « ${q} ».` : 'Les commandes de ce statut apparaîtront ici.'}
          </EmptyState>
        ) : (
          <>
            <p className="sr-only" aria-live="polite">
              {plural(orders.length, 'commande affichée', 'commandes affichées')}
            </p>

            {/* Desktop: table */}
            <div className="hidden overflow-x-auto rounded-[var(--radius-card)] border border-line bg-surface md:block">
              <table className="w-full text-left text-[14px]">
                <thead className="label-mono border-b border-line bg-sand/40 text-[11px] text-muted">
                  <tr>
                    <th scope="col" className="px-4 py-3 font-medium">Commande</th>
                    <th scope="col" className="px-4 py-3 font-medium">Client</th>
                    <th scope="col" className="hidden px-4 py-3 font-medium xl:table-cell">Articles</th>
                    <th scope="col" className="px-4 py-3 font-medium">Livraison</th>
                    <th scope="col" className="px-4 py-3 text-right font-medium">Total</th>
                    <th scope="col" className="px-4 py-3 font-medium">Statut</th>
                    <th scope="col" className="px-4 py-3"><span className="sr-only">Action</span></th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line">
                  {orders.map((o) => (
                    <tr key={o.id} className="align-middle transition-colors hover:bg-sand/30">
                      <td className="px-4 py-4">
                        <Link to={`/commande/${o.id}`} className="font-mono font-medium whitespace-nowrap text-brand hover:underline">
                          {o.number}
                        </Link>
                        <p className="text-[12.5px] whitespace-nowrap text-muted">{shortDate(o.createdAt)}</p>
                        <Issues o={o} />
                      </td>
                      <td className="max-w-[220px] px-4 py-4">
                        <Customer o={o} />
                      </td>
                      <td className="hidden px-4 py-4 xl:table-cell">
                        <div className="flex items-center gap-3">
                          <OrderThumbs order={o} size="sm" />
                          <span className="hidden text-[13px] whitespace-nowrap text-muted 2xl:inline">{plural(itemCount(o), 'article')}</span>
                        </div>
                      </td>
                      <td className="px-4 py-4">
                        <p>{o.shippingAddress.governorate}</p>
                        <p className="text-[12.5px] whitespace-nowrap text-muted">{methodName(o.shippingMethod.label)}</p>
                      </td>
                      <td className="px-4 py-4 text-right font-mono whitespace-nowrap">{formatTND(o.total)}</td>
                      <td className="px-4 py-4 whitespace-nowrap">
                        <Badge tone={STATUS_TONE[o.status]}>{o.statusLabel}</Badge>
                      </td>
                      <td className="px-4 py-4 text-right whitespace-nowrap">{action(o)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Mobile: cards */}
            <ul className="space-y-3 md:hidden">
              {orders.map((o) => (
                <li key={o.id} className="card p-4">
                  <div className="flex flex-wrap items-start justify-between gap-x-3 gap-y-2">
                    <div>
                      <Link to={`/commande/${o.id}`} className="font-mono text-[14px] font-medium whitespace-nowrap text-brand hover:underline">
                        {o.number}
                      </Link>
                      <p className="text-[12.5px] text-muted">{shortDate(o.createdAt)}</p>
                    </div>
                    <span className="shrink-0 text-right">
                      <Badge tone={STATUS_TONE[o.status]}>{o.statusLabel}</Badge>
                    </span>
                  </div>
                  <div className="mt-3 flex items-center gap-3">
                    <OrderThumbs order={o} size="sm" />
                    <div className="min-w-0 flex-1 text-[14px]">
                      <Customer o={o} />
                    </div>
                  </div>
                  <div className="mt-3 flex items-end justify-between gap-3 border-t border-line pt-3 text-[13px]">
                    <p className="text-muted">
                      {o.shippingAddress.governorate} · {methodName(o.shippingMethod.label)}
                    </p>
                    <p className="font-mono text-[15px] font-medium whitespace-nowrap text-ink">{formatTND(o.total)}</p>
                  </div>
                  <Issues o={o} />
                  {NEXT[o.status] && <div className="mt-3">{action(o, true)}</div>}
                </li>
              ))}
            </ul>
          </>
        )}
      </div>
    </div>
  );
}
