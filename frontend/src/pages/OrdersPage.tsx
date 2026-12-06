import { Link } from 'react-router';
import { useAuth } from '@/context/AuthContext';
import { useMyOrders } from '@/hooks/queries';
import { useTitle } from '@/components/layout/Layout';
import { OrderList } from '@/components/checkout/OrderList';
import { ButtonLink } from '@/components/ui/Button';
import { EmptyState, Skeleton } from '@/components/ui/misc';
import { ChevronRightIcon, PackageIcon } from '@/components/ui/icons';
import { orderStore } from '@/lib/storage';
import { formatDate } from '@/lib/format';

/** "Suivre ma commande": account orders (when logged in) + orders placed on this device. */
export default function OrdersPage() {
  useTitle('Mes commandes');
  const { user } = useAuth();
  const { data: orders, isLoading } = useMyOrders(Boolean(user));
  const accountIds = new Set(orders?.map((o) => o.id));
  const deviceOrders = orderStore.list().filter((o) => !accountIds.has(o.id));

  const nothing = !isLoading && (!orders || orders.length === 0) && deviceOrders.length === 0;

  return (
    <div className="container-qart max-w-3xl py-10">
      <h1 className="text-[32px] font-extrabold sm:text-[40px]">Mes commandes</h1>
      <p className="mt-2 text-[16px] text-muted">Suivez l'état de vos commandes QART.</p>

      <div className="mt-8 space-y-10">
        {user && isLoading && <Skeleton className="h-40" />}
        {user && orders && orders.length > 0 && (
          <section>
            <h2 className="label-mono mb-3 text-muted">Commandes de votre compte</h2>
            <OrderList orders={orders} />
          </section>
        )}

        {deviceOrders.length > 0 && (
          <section>
            <h2 className="label-mono mb-3 text-muted">Commandes passées sur cet appareil</h2>
            <ul className="divide-y divide-line overflow-hidden rounded-[var(--radius-card)] border border-line bg-surface">
              {deviceOrders.map((o) => (
                <li key={o.id}>
                  <Link to={`/commande/${o.id}?token=${o.token}`} className="flex items-center gap-4 px-5 py-4 hover:bg-sand/50">
                    <span className="flex-1">
                      <span className="block font-mono text-[14px] font-medium">{o.number}</span>
                      <span className="text-[13px] text-muted">{formatDate(o.createdAt)}</span>
                    </span>
                    <span className="text-[14px] font-semibold text-brand">Voir le suivi</span>
                    <ChevronRightIcon className="size-5 text-muted" />
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        )}

        {nothing && (
          <EmptyState
            title="Aucune commande pour l'instant"
            icon={<PackageIcon className="size-9" />}
            action={
              <ButtonLink to="/catalogue" variant="gold">
                Voir le catalogue
              </ButtonLink>
            }
          >
            {user ? 'Vos prochaines commandes apparaîtront ici.' : 'Connectez-vous pour retrouver les commandes de votre compte.'}
          </EmptyState>
        )}

        {!user && (
          <p className="text-center text-[15px] text-muted">
            Vous avez un compte ?{' '}
            <Link to="/connexion?redirect=/commandes" className="font-semibold text-brand hover:underline">
              Connectez-vous
            </Link>
          </p>
        )}
      </div>
    </div>
  );
}
