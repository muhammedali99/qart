import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router';
import { loadStripe, type Appearance, type PaymentIntentResult as StripeConfirmResult, type Stripe } from '@stripe/stripe-js';
import { Elements, PaymentElement, useElements, useStripe } from '@stripe/react-stripe-js';
import { env } from '@/lib/env';
import { formatCharge } from '@/lib/format';
import { orderStore } from '@/lib/storage';
import { Button } from '@/components/ui/Button';
import { Alert } from '@/components/ui/misc';
import { CardIcon, CopyIcon, LockIcon } from '@/components/ui/icons';
import type { PaymentIntentResult, StoreConfig } from '@/types';

let stripePromise: Promise<Stripe | null> | null = null;
const getStripe = () => {
  if (!stripePromise && env.stripePublishableKey) stripePromise = loadStripe(env.stripePublishableKey);
  return stripePromise;
};

/** Stripe Elements themed with the QART tokens. */
const appearance: Appearance = {
  theme: 'stripe',
  variables: {
    colorPrimary: '#4A1942',
    colorBackground: '#FFFBF4',
    colorText: '#1C1320',
    colorTextSecondary: '#6B5A63',
    colorDanger: '#B3261E',
    colorSuccess: '#2F7D4F',
    fontFamily: '"IBM Plex Sans", system-ui, sans-serif',
    fontSizeBase: '16px',
    borderRadius: '12px',
    spacingUnit: '4px',
  },
  rules: {
    '.Input': { border: '1px solid #D3C3AD', boxShadow: 'none', padding: '13px 14px' },
    '.Input:focus': { border: '1px solid #4A1942', boxShadow: '0 0 0 4px rgba(74,25,66,0.10)' },
    '.Label': { fontWeight: '600', fontSize: '14px', color: '#1C1320' },
    '.Tab': { border: '1px solid #E5D9C7', boxShadow: 'none' },
    '.Tab--selected': { borderColor: '#4A1942', boxShadow: '0 0 0 1px #4A1942' },
  },
};

function TestCards({ cards }: { cards: StoreConfig['stripeTestCards'] }) {
  const [copied, setCopied] = useState<string | null>(null);
  const copy = async (n: string) => {
    try {
      await navigator.clipboard.writeText(n.replace(/\s/g, ''));
      setCopied(n);
      window.setTimeout(() => setCopied(null), 1500);
    } catch {
      /* clipboard unavailable */
    }
  };
  return (
    <details className="group rounded-2xl border border-dashed border-gold bg-gold-100/40 p-4 text-[14px]">
      <summary className="flex items-center gap-2 font-semibold marker:content-none">
        <CardIcon className="size-5 text-gold-600" /> Mode test : cartes Stripe de démonstration
        <span className="ml-auto text-[12px] font-normal text-muted group-open:hidden">Afficher</span>
      </summary>
      <p className="mt-2 text-[13px] text-muted">Date d'expiration future, CVC et code postal quelconques.</p>
      <ul className="mt-3 space-y-1.5">
        {cards.map((c) => (
          <li key={c.number} className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => copy(c.number)}
              className="inline-flex min-h-9 items-center gap-2 rounded-lg bg-surface px-2.5 font-mono text-[13px] hover:bg-brand-50"
              aria-label={`Copier ${c.number}`}
            >
              {c.number}
              <CopyIcon className="size-3.5 text-muted" />
            </button>
            <span className="text-[13px] text-muted">{copied === c.number ? 'Copié !' : c.result}</span>
          </li>
        ))}
      </ul>
    </details>
  );
}

/** Billing details the Payment Element does not ask for (the checkout form already collected them). */
type Billing = { email: string; name: string };

function PaymentForm({ intent, billing }: { intent: PaymentIntentResult; billing: Billing }) {
  const stripe = useStripe();
  const elements = useElements();
  const navigate = useNavigate();
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [ready, setReady] = useState(false);

  const orderPath = `/commande/${intent.orderId}?token=${intent.accessToken}`;

  const onSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!stripe || !elements) return;
    setSubmitting(true);
    setError(null);

    orderStore.save({ id: intent.orderId, number: intent.orderNumber, token: intent.accessToken, createdAt: new Date().toISOString() });

    let result: StripeConfirmResult;
    try {
      result = await stripe.confirmPayment({
        elements,
        confirmParams: {
          return_url: `${window.location.origin}${orderPath}`,
          // Required: the Payment Element is told not to collect the e-mail (fields.billingDetails.email = 'never').
          payment_method_data: { billing_details: { email: billing.email, name: billing.name } },
        },
        redirect: 'if_required', // 3-D Secure opens in a modal; only redirect-based methods leave the page
      });
    } catch {
      // Stripe.js integration errors are thrown, not returned: never leave the button spinning.
      setError('Le paiement n’a pas pu aboutir. Réessayez ou utilisez une autre carte.');
      setSubmitting(false);
      return;
    }
    const { error: stripeError, paymentIntent } = result;

    if (stripeError) {
      setError(
        stripeError.type === 'card_error' || stripeError.type === 'validation_error'
          ? (stripeError.message ?? 'Paiement refusé.')
          : 'Le paiement n’a pas pu aboutir. Réessayez ou utilisez une autre carte.'
      );
      setSubmitting(false);
      return;
    }
    if (paymentIntent && ['succeeded', 'processing', 'requires_capture'].includes(paymentIntent.status)) {
      navigate(orderPath, { replace: true, state: { justPaid: true } });
      return;
    }
    setSubmitting(false);
  };

  return (
    <form onSubmit={onSubmit} className="space-y-5">
      <PaymentElement
        onReady={() => setReady(true)}
        options={{ layout: { type: 'tabs', defaultCollapsed: false }, fields: { billingDetails: { email: 'never' } } }}
      />
      {error && (
        <Alert tone="error" title="Paiement refusé">
          {error}
        </Alert>
      )}
      <Button type="submit" size="lg" block loading={submitting} disabled={!stripe || !ready} icon={<LockIcon className="size-5" />}>
        Payer {formatCharge(intent.charge)}
      </Button>
      <p className="text-center text-[12.5px] text-muted">
        Paiement chiffré et traité par Stripe. QART ne voit jamais votre numéro de carte.
      </p>
    </form>
  );
}

export function PaymentStep({ intent, config, billing }: { intent: PaymentIntentResult; config?: StoreConfig; billing: Billing }) {
  const stripe = getStripe();
  const options = useMemo(() => ({ clientSecret: intent.clientSecret, appearance, locale: 'fr' as const }), [intent.clientSecret]);

  if (!stripe) {
    return (
      <Alert tone="warning" title="Paiement non configuré">
        Ajoutez <code className="font-mono">VITE_STRIPE_PUBLISHABLE_KEY</code> dans <code className="font-mono">frontend/.env</code> pour activer le paiement par carte.
      </Alert>
    );
  }

  return (
    <div className="space-y-5">
      {intent.charge.currency !== 'tnd' && (
        <Alert tone="info" title="Montant débité en euros">
          Votre carte sera débitée de {formatCharge(intent.charge)} (conversion du total en dinars au taux du jour).
        </Alert>
      )}
      {env.stripeTestMode && config?.stripeTestCards && <TestCards cards={config.stripeTestCards} />}
      {/* key: remount Elements when a new PaymentIntent is created */}
      <Elements key={intent.clientSecret} stripe={stripe} options={options}>
        <PaymentForm intent={intent} billing={billing} />
      </Elements>
    </div>
  );
}
