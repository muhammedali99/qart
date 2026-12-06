import { useEffect, useState } from 'react';
import { Link, useLocation, useParams, useSearchParams } from 'react-router';
import { useQuery } from '@tanstack/react-query';
import { orderApi } from '@/api';
import { ApiError } from '@/api/client';
import { queryKeys } from '@/hooks/queries';
import { useCart } from '@/context/CartContext';
import { useTitle } from '@/components/layout/Layout';
import { OrderTimeline } from '@/components/checkout/OrderTimeline';
import { Totals } from '@/components/cart/SummaryRows';
import { ButtonLink } from '@/components/ui/Button';
import { Alert, EmptyState, Img } from '@/components/ui/misc';
import { PageLoader, Spinner } from '@/components/ui/Spinner';
import { ErrorIcon, MailIcon, MapPinIcon, SuccessIcon, TruckIcon } from '@/components/ui/icons';
import { checkoutDraft, orderStore } from '@/lib/storage';
import { formatCharge, formatDate, formatPhone, formatTND } from '@/lib/format';
import type { Order } from '@/types';

const MAX_POLLS = 30; // 30 × 2 s = 1 min of waiting for the webhook

function StatusHero({ order, waiting }: { order: Order; waiting: boolean }) {
  if (order.status === 'pending') {
    return (
      <div className="flex flex-col items-center py-4 text-center">
        <Spinner size={72} label="Confirmation du paiement" />
        <h1 className="mt-6 text-[28px] font-extrabold sm:text-[34px]">{waiting ? 'Confirmation du paiement…' : 'En attente de paiement'}</h1>
        <p className="mt-2 max-w-md text-[16px] text-muted">
          {waiting
            ? 'Nous attendons la confirmation de Stripe. Cela prend généralement quelques secondes.'
            : "Le paiement de cette commande n'a pas encore été confirmé."}
        </p>
      </div>
    );
  }
  if (order.status === 'failed' || order.status === 'cancelled') {
    return (
      <div className="flex flex-col items-center py-4 text-center">
        <span className="flex size-20 animate-pop items-center justify-center rounded-full bg-error-50 text-error">
          <ErrorIcon className="size-10" />
        </span>
        <h1 className="mt-6 text-[28px] font-extrabold sm:text-[34px]">{order.status === 'failed' ? 'Paiement refusé' : 'Commande annulée'}</h1>
        <p className="mt-2 max-w-md text-[16px] text-muted">
          {order.status === 'failed'
            ? `${order.failureReason ? `${order.failureReason} ` : ''}Aucun montant n'a été débité. Vous pouvez réessayer avec une autre carte.`
            : 'Cette commande a été annulée.'}
        </p>
        {order.status === 'failed' && (
          <ButtonLink to="/paiement" className="mt-6">
            Réessayer le paiement
          </ButtonLink>
        )}
      </div>
    );
  }
  return (
    <div className="flex flex-col items-center py-4 text-center">
      <span className="flex size-20 animate-pop items-center justify-center rounded-full bg-success-50 text-success">
        <SuccessIcon className="size-10" />
      </span>
      <p className="label-mono mt-6 text-muted">Commande {order.number}</p>
      <h1 className="mt-2 text-[28px] font-extrabold sm:text-[36px]">
        {order.status === 'paid' ? 'Paiement confirmé. Merci !' : order.statusLabel}
      </h1>
      <p className="mt-2 max-w-md text-[16px] text-muted">
        Conservez le numéro <strong className="font-mono text-ink">{order.number}</strong> : le suivi reste disponible dans « Mes commandes ».
      </p>
    </div>
  );
}

export default function OrderPage() {
  const { id = '' } = useParams();
  const [params] = useSearchParams();
  const location = useLocation();
  const token = params.get('token') || orderStore.tokenFor(id) || undefined;
  const redirectFailed = params.get('redirect_status') === 'failed';
  const { refresh: refreshCart } = useCart();
  const [timedOut, setTimedOut] = useState(false);

  const { data: order, error, isLoading } = useQuery({
    queryKey: queryKeys.order(id),
    queryFn: () => orderApi.get(id, token),
    // Poll while the webhook hasn't confirmed the payment yet.
    refetchInterval: (q) => (q.state.data?.status === 'pending' && q.state.dataUpdateCount < MAX_POLLS ? 2000 : false),
    retry: (count, err) => !(err instanceof ApiError && err.status === 404) && count < 2,
  });

  useTitle(order ? `Commande ${order.number}` : 'Commande');

  useEffect(() => {
    const t = window.setTimeout(() => setTimedOut(true), MAX_POLLS * 2000);
    return () => window.clearTimeout(t);
  }, []);

  const paid = order && ['paid', 'shipped', 'delivered'].includes(order.status);
  useEffect(() => {
    if (!paid || !order) return;
    // The server emptied the cart when the payment succeeded.
    checkoutDraft.clear();
    void refreshCart();
    if (token) orderStore.save({ id: order.id, number: order.number, token, createdAt: order.createdAt });
  }, [paid, order?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  if (isLoading) return <PageLoader label="Chargement de la commande" />;

  if (error || !order) {
    return (
      <div className="container-qart py-16">
        <EmptyState
          title="Commande introuvable"
          action={
            <ButtonLink to="/commandes" variant="gold">
              Mes commandes
            </ButtonLink>
          }
        >
          Ce lien n'est pas valide, ou cette commande appartient à un autre compte.
        </EmptyState>
      </div>
    );
  }

  const waiting = order.status === 'pending' && (Boolean((location.state as { justPaid?: boolean } | null)?.justPaid) || params.has('payment_intent')) && !timedOut;

  return (
    <div className="container-qart max-w-4xl py-10">
      <section className="card px-6 py-8 sm:px-10">
        <StatusHero order={order} waiting={waiting} />
        {redirectFailed && order.status === 'pending' && (
          <Alert tone="error" className="mt-4">
            L'authentification de la carte a échoué. Réessayez le paiement.
          </Alert>
        )}
        {order.status !== 'failed' && order.status !== 'cancelled' && (
          <div className="mx-auto mt-8 max-w-2xl">
            <OrderTimeline status={order.status} />
          </div>
        )}
      </section>

      <div className="mt-6 grid gap-6 md:grid-cols-[1fr_320px]">
        <section className="card p-6" aria-labelledby="items-title">
          <div className="mb-4 flex items-baseline justify-between">
            <h2 id="items-title" className="text-[20px] font-extrabold">
              Articles
            </h2>
            <span className="text-[13px] text-muted">Passée le {formatDate(order.createdAt, true)}</span>
          </div>
          <ul className="divide-y divide-line">
            {order.items.map((i) => (
              <li key={i.variantSku} className="flex items-center gap-4 py-3">
                <Img src={i.image} alt="" className="size-16 shrink-0 rounded-xl bg-sand-200 object-cover" />
                <div className="min-w-0 flex-1">
                  {i.slug ? (
                    <Link to={`/produit/${i.slug}`} className="text-[15px] font-semibold hover:text-brand">
                      {i.name}
                    </Link>
                  ) : (
                    <p className="text-[15px] font-semibold">{i.name}</p>
                  )}
                  <p className="font-mono text-[12.5px] text-muted">
                    {i.variantLabel && i.variantLabel !== 'Standard' ? `${i.variantLabel} · ` : ''}
                    {i.quantity} × {formatTND(i.unitPrice)}
                  </p>
                </div>
                <span className="font-mono text-[15px]">{formatTND(i.lineTotal)}</span>
              </li>
            ))}
          </ul>
          <div className="mt-4 border-t border-line pt-4">
            <Totals subtotal={order.subtotal} shipping={order.shippingTotal} total={order.total} vat={order.vatIncluded} />
            {order.charge && order.charge.currency !== 'tnd' && (
              <p className="mt-2 text-right text-[13px] text-muted">Montant débité : {formatCharge(order.charge)}</p>
            )}
          </div>
        </section>

        <aside className="space-y-4">
          <div className="card p-5 text-[14px]">
            <h3 className="mb-2 flex items-center gap-2 font-semibold">
              <MapPinIcon className="size-5 text-brand" /> Livraison
            </h3>
            <p>
              {order.shippingAddress.firstName} {order.shippingAddress.lastName}
            </p>
            <p className="text-muted">{order.shippingAddress.line1}</p>
            <p className="text-muted">
              {order.shippingAddress.postalCode} {order.shippingAddress.city}, {order.shippingAddress.governorate}
            </p>
            <p className="text-muted">{formatPhone(order.shippingAddress.phone)}</p>
          </div>
          <div className="card p-5 text-[14px]">
            <h3 className="mb-2 flex items-center gap-2 font-semibold">
              <TruckIcon className="size-5 text-brand" /> Mode
            </h3>
            <p>{order.shippingMethod.label}</p>
          </div>
          <div className="card p-5 text-[14px]">
            <h3 className="mb-2 flex items-center gap-2 font-semibold">
              <MailIcon className="size-5 text-brand" /> Contact
            </h3>
            <p className="break-all text-muted">{order.email}</p>
          </div>
          <ButtonLink to="/catalogue" variant="outline" block>
            Continuer mes achats
          </ButtonLink>
        </aside>
      </div>
    </div>
  );
}
