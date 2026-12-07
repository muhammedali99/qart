import { useCallback, useMemo, useState } from 'react';
import { Link } from 'react-router';
import { useCart } from '@/context/CartContext';
import { useAuth } from '@/context/AuthContext';
import { useStoreConfig } from '@/hooks/queries';
import { checkoutApi } from '@/api';
import { ApiError, toApiError } from '@/api/client';
import { useTitle } from '@/components/layout/Layout';
import { AddressForm } from '@/components/checkout/AddressForm';
import { PaymentStep } from '@/components/checkout/PaymentStep';
import { StepIndicator } from '@/components/checkout/StepIndicator';
import { emptyCheckoutForm, normalizePhone, type CheckoutForm } from '@/components/checkout/schema';
import { Totals } from '@/components/cart/SummaryRows';
import { ButtonLink } from '@/components/ui/Button';
import { Alert, EmptyState, Img, Skeleton } from '@/components/ui/misc';
import { CartIcon, LockIcon, MapPinIcon } from '@/components/ui/icons';
import { checkoutDraft } from '@/lib/storage';
import { formatTND, vatOf } from '@/lib/format';
import type { Cart, PaymentIntentResult } from '@/types';

function SummaryCard({ cart, shipping, intent }: { cart: Cart; shipping: number | null; intent: PaymentIntentResult | null }) {
  const subtotal = intent?.subtotal ?? cart.subtotal;
  const ship = intent ? intent.shippingTotal : shipping;
  const total = intent?.total ?? subtotal + (ship ?? 0);
  return (
    <div className="card p-6">
      <div className="mb-4 flex items-center justify-between">
        <h2 className="text-[20px] font-extrabold">Votre commande</h2>
        {!intent && (
          <Link to="/panier" className="text-[14px] font-semibold text-brand hover:underline">
            Modifier
          </Link>
        )}
      </div>
      <ul className="mb-5 space-y-4">
        {cart.items.map((l) => (
          <li key={l.variantSku} className="flex items-center gap-3">
            <span className="relative shrink-0">
              <Img src={l.image} alt="" className="size-16 rounded-xl bg-sand-200 object-cover" />
              <span className="absolute -top-2 -right-2 flex size-6 items-center justify-center rounded-full bg-brand font-mono text-[11px] text-surface">
                {l.quantity}
              </span>
            </span>
            <span className="min-w-0 flex-1">
              <span className="line-clamp-2 text-[14px] leading-snug font-medium">{l.name}</span>
              {l.variantLabel && l.variantLabel !== 'Standard' && <span className="block font-mono text-[12px] text-muted">{l.variantLabel}</span>}
            </span>
            <span className="font-mono text-[14px]">{formatTND(l.lineTotal)}</span>
          </li>
        ))}
      </ul>
      <div className="border-t border-line pt-4">
        <Totals subtotal={subtotal} shipping={ship} total={total} vat={intent?.vatIncluded ?? vatOf(total)} />
      </div>
    </div>
  );
}

export default function CheckoutPage() {
  useTitle('Paiement');
  const { cart, status } = useCart();
  const { user } = useAuth();
  const { data: config } = useStoreConfig();

  const [intent, setIntent] = useState<PaymentIntentResult | null>(null);
  const [details, setDetails] = useState<CheckoutForm | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<ApiError | null>(null);
  const [shippingPrice, setShippingPrice] = useState<number | null>(null);

  const defaults = useMemo<CheckoutForm>(() => {
    const draft = checkoutDraft.get<Partial<CheckoutForm>>();
    return {
      ...emptyCheckoutForm,
      ...(user
        ? {
            email: user.email,
            firstName: user.firstName,
            lastName: user.lastName,
            line1: user.address?.line1 ?? '',
            city: user.address?.city ?? '',
            governorate: user.address?.governorate ?? '',
            postalCode: user.address?.postalCode ?? '',
            phone: user.address?.phone ?? '',
          }
        : {}),
      ...(draft ?? {}),
      ...(details ?? {}),
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user?.id, details]);

  const onShippingChange = useCallback((_code: string, price: number | null) => setShippingPrice(price), []);

  const submitDetails = async (values: CheckoutForm) => {
    setSubmitting(true);
    setError(null);
    try {
      const { email, shippingMethod, ...address } = values;
      const result = await checkoutApi.createPaymentIntent({
        email,
        shippingMethod,
        shippingAddress: { ...address, phone: normalizePhone(address.phone) },
      });
      setDetails(values);
      setIntent(result);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } catch (err) {
      setError(toApiError(err));
    } finally {
      setSubmitting(false);
    }
  };

  if (status === 'loading' || !cart) {
    return (
      <div className="container-qart grid gap-8 py-10 lg:grid-cols-[1fr_400px]">
        <Skeleton className="h-[560px]" />
        <Skeleton className="h-80" />
      </div>
    );
  }

  if (cart.items.length === 0 && !intent) {
    return (
      <div className="container-qart py-12">
        <EmptyState
          title="Votre panier est vide"
          icon={<CartIcon className="size-9" />}
          action={
            <ButtonLink to="/catalogue" variant="gold">
              Voir le catalogue
            </ButtonLink>
          }
        >
          Ajoutez des produits avant de passer commande.
        </EmptyState>
      </div>
    );
  }

  const paymentDisabled = config && !config.payment.enabled;

  return (
    <div className="container-qart py-8 sm:py-10">
      <div className="mb-8 flex flex-col gap-5 sm:flex-row sm:items-center sm:justify-between">
        <h1 className="flex items-center gap-3 text-[30px] font-extrabold sm:text-[38px]">
          <LockIcon className="size-7 text-brand" /> Commande
        </h1>
        <StepIndicator current={intent ? 2 : 1} />
      </div>

      <div className="grid items-start gap-8 lg:grid-cols-[1fr_400px]">
        <div className="min-w-0 space-y-6">
          {paymentDisabled && (
            <Alert tone="warning" title="Paiement en ligne indisponible">
              Le serveur n'a pas de clé Stripe configurée (<code className="font-mono">STRIPE_SECRET_KEY</code>). Vous pouvez remplir le formulaire, mais
              le paiement ne pourra pas être créé.
            </Alert>
          )}
          {cart.hasIssues && !intent && (
            <Alert tone="error" title="Votre panier doit être ajusté" action={<ButtonLink to="/panier" size="sm" variant="outline">Voir le panier</ButtonLink>}>
              Un article n'est plus disponible dans la quantité demandée.
            </Alert>
          )}
          {error && (
            <Alert
              tone="error"
              title={error.status === 409 ? 'Stock insuffisant' : 'Impossible de continuer'}
              action={error.status === 409 ? <ButtonLink to="/panier" size="sm" variant="outline">Ajuster le panier</ButtonLink> : undefined}
            >
              {error.message}
            </Alert>
          )}

          {!intent ? (
            <AddressForm
              defaultValues={defaults}
              governorates={config?.governorates ?? []}
              subtotal={cart.subtotal}
              submitting={submitting}
              onSubmit={submitDetails}
              onShippingChange={onShippingChange}
            />
          ) : (
            <>
              <section className="card flex items-start gap-4 p-5 sm:p-6" aria-label="Livraison">
                <MapPinIcon className="mt-0.5 size-6 shrink-0 text-brand" />
                <div className="min-w-0 flex-1 text-[15px]">
                  <p className="font-semibold">
                    {details?.firstName} {details?.lastName}
                  </p>
                  <p className="text-muted">
                    {details?.line1}, {details?.postalCode} {details?.city}, {details?.governorate}
                  </p>
                  <p className="text-muted">
                    {details?.phone} · {details?.email}
                  </p>
                  <p className="mt-2 text-[14px]">
                    {config?.shippingMethods.find((m) => m.code === details?.shippingMethod)?.label} ·{' '}
                    <span className="font-mono">{intent.shippingTotal === 0 ? 'Offerte' : formatTND(intent.shippingTotal)}</span>
                  </p>
                </div>
                <button type="button" onClick={() => setIntent(null)} className="min-h-11 shrink-0 px-2 text-[14px] font-semibold text-brand hover:underline">
                  Modifier
                </button>
              </section>

              <section className="card p-5 sm:p-7" aria-labelledby="pay-title">
                <div className="mb-5 flex items-center justify-between gap-3">
                  <h2 id="pay-title" className="text-[20px] font-extrabold">
                    Paiement par carte
                  </h2>
                  <span className="font-mono text-[12px] text-muted">Commande {intent.orderNumber}</span>
                </div>
                <PaymentStep
                  intent={intent}
                  config={config}
                  billing={{ email: details?.email ?? '', name: `${details?.firstName ?? ''} ${details?.lastName ?? ''}`.trim() }}
                />
              </section>
            </>
          )}
        </div>

        <aside className="lg:sticky lg:top-[140px]" aria-label="Récapitulatif de la commande">
          <SummaryCard cart={cart} shipping={shippingPrice} intent={intent} />
        </aside>
      </div>
    </div>
  );
}
