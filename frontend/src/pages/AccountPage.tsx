import { Link, Navigate } from 'react-router';
import { useQuery } from '@tanstack/react-query';
import { orderApi } from '@/api';
import { useAuth } from '@/context/AuthContext';
import { queryKeys, useMyOrders, useStoreConfig } from '@/hooks/queries';
import { useTitle } from '@/components/layout/Layout';
import { OrderList } from '@/components/checkout/OrderList';
import { AddressCard, IdentityCard } from '@/components/account/ProfileCards';
import { Button, ButtonLink } from '@/components/ui/Button';
import { EmptyState, Skeleton } from '@/components/ui/misc';
import { PageLoader } from '@/components/ui/Spinner';
import { ArrowRightIcon, LogOutIcon, PackageIcon, TruckIcon } from '@/components/ui/icons';
import { formatTND, plural } from '@/lib/format';
import type { Order } from '@/types';

const IN_PROGRESS: Order['status'][] = ['paid', 'shipped'];
const PAID: Order['status'][] = ['paid', 'shipped', 'delivered'];

function Stat({ label, value, hint }: { label: string; value: string; hint?: string }) {
  return (
    <div className="rounded-[var(--radius-card)] border border-line bg-surface px-5 py-4">
      <p className="label-mono text-[11px] text-muted">{label}</p>
      <p className="mt-1.5 font-mono text-[18px] font-medium tracking-tight sm:text-[22px]">{value}</p>
      {hint && <p className="mt-0.5 text-[13px] text-muted">{hint}</p>}
    </div>
  );
}

/** Back-office shortcut shown to admins, with the number of orders waiting to ship. */
function AdminShortcut() {
  const { data } = useQuery({ queryKey: queryKeys.adminStats, queryFn: orderApi.adminStats });
  const toShip = data?.counts.paid ?? 0;
  return (
    <Link
      to="/admin"
      className="group flex items-center gap-4 rounded-[var(--radius-card)] bg-brand-night p-5 text-surface transition-transform hover:-translate-y-0.5 sm:p-6"
    >
      <span className="grid size-12 shrink-0 place-items-center rounded-full bg-gold text-ink">
        <TruckIcon className="size-6" />
      </span>
      <span className="min-w-0 flex-1">
        <span className="label-mono block text-[11px] text-gold">Back-office</span>
        <span className="mt-1 block text-[18px] font-extrabold">
          {data ? (toShip > 0 ? `${plural(toShip, 'commande')} à expédier` : 'Aucune commande à expédier') : 'Gérer les commandes'}
        </span>
      </span>
      <ArrowRightIcon className="size-6 shrink-0 text-gold transition-transform group-hover:translate-x-1" />
    </Link>
  );
}

export default function AccountPage() {
  useTitle('Mon compte');
  const { user, ready, logout } = useAuth();
  const { data: orders, isLoading } = useMyOrders(Boolean(user));
  const { data: config } = useStoreConfig();

  if (!ready) return <PageLoader />;
  if (!user) return <Navigate to="/connexion?redirect=/compte" replace />;

  const isAdmin = user.role === 'admin';
  const paid = orders?.filter((o) => PAID.includes(o.status)) ?? [];
  const inProgress = orders?.filter((o) => IN_PROGRESS.includes(o.status)).length ?? 0;
  const spent = paid.reduce((a, o) => a + o.total, 0);

  return (
    <div className="container-qart py-10">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="label-mono text-muted">{isAdmin ? 'Compte administrateur' : 'Mon compte'}</p>
          <h1 className="mt-2 text-[32px] font-extrabold sm:text-[40px]">Bonjour {user.firstName}</h1>
        </div>
        <Button variant="outline" size="sm" onClick={logout} icon={<LogOutIcon className="size-[18px]" />}>
          Se déconnecter
        </Button>
      </div>

      <div className="mt-8 grid items-start gap-8 lg:grid-cols-[340px_1fr]">
        <aside className="order-2 space-y-5 lg:order-1">
          <IdentityCard user={user} />
          <AddressCard user={user} governorates={config?.governorates ?? []} />
        </aside>

        <div className="order-1 min-w-0 space-y-8 lg:order-2">
          {isAdmin && <AdminShortcut />}

          {orders && orders.length > 0 && (
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
              <Stat label="Commandes" value={String(orders.length)} hint={plural(paid.length, 'payée')} />
              <Stat label="En cours" value={String(inProgress)} hint={inProgress ? 'Payées ou expédiées' : 'Tout est livré'} />
              <div className="col-span-2 sm:col-span-1">
                <Stat label="Total des achats" value={formatTND(spent)} hint="TTC, livraison comprise" />
              </div>
            </div>
          )}

          <section aria-labelledby="orders-title">
            <div className="mb-4 flex items-baseline justify-between gap-4">
              <h2 id="orders-title" className="text-[22px] font-extrabold">
                Mes commandes
              </h2>
              {orders && orders.length > 0 && (
                <Link to="/commandes" className="hidden text-[14px] font-semibold text-brand hover:underline sm:inline">
                  Suivi des commandes
                </Link>
              )}
            </div>
            {isLoading ? (
              <Skeleton className="h-48" />
            ) : orders && orders.length > 0 ? (
              <OrderList orders={orders} />
            ) : (
              <EmptyState
                title="Aucune commande pour l'instant"
                icon={<PackageIcon className="size-9" />}
                action={
                  <ButtonLink to="/catalogue" variant="gold">
                    Voir le catalogue
                  </ButtonLink>
                }
              >
                {isAdmin ? 'Les commandes des clients se gèrent dans le back-office.' : 'Vos commandes et leur suivi apparaîtront ici.'}
              </EmptyState>
            )}
          </section>
        </div>
      </div>
    </div>
  );
}
