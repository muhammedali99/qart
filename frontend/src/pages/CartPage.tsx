import { useCart } from '@/context/CartContext';
import { useFeatured } from '@/hooks/queries';
import { useTitle } from '@/components/layout/Layout';
import { CartLineItem } from '@/components/cart/CartLineItem';
import { FreeShippingProgress } from '@/components/cart/FreeShippingProgress';
import { Totals } from '@/components/cart/SummaryRows';
import { ProductGrid } from '@/components/product/ProductCard';
import { ButtonLink } from '@/components/ui/Button';
import { Alert, EmptyState, SectionHeading, Skeleton } from '@/components/ui/misc';
import { ArrowLeftIcon, CartIcon, LockIcon } from '@/components/ui/icons';
import { plural, vatOf } from '@/lib/format';

export default function CartPage() {
  useTitle('Panier');
  const { cart, status } = useCart();
  const featured = useFeatured();

  if (status === 'loading' || (status === 'idle' && !cart)) {
    return (
      <div className="container-qart grid gap-8 py-10 lg:grid-cols-[1fr_380px]">
        <Skeleton className="h-80" />
        <Skeleton className="h-72" />
      </div>
    );
  }

  if (!cart || cart.items.length === 0) {
    return (
      <div className="container-qart py-10">
        <h1 className="mb-8 text-[32px] font-extrabold sm:text-[40px]">Panier</h1>
        <EmptyState
          title="Votre panier est vide"
          icon={<CartIcon className="size-9" />}
          action={
            <ButtonLink to="/catalogue" variant="gold">
              Voir le catalogue
            </ButtonLink>
          }
        >
          Ajoutez des produits depuis le catalogue : votre panier est conservé 7 jours.
        </EmptyState>
        {featured.data && featured.data.length > 0 && (
          <section className="mt-16">
            <SectionHeading label="Sélection QART" title="Nos coups de cœur" />
            <ProductGrid className="mt-6" products={featured.data.slice(0, 4)} />
          </section>
        )}
      </div>
    );
  }

  const shipping = cart.shippingEstimate;
  const total = cart.subtotal + shipping;

  return (
    <div className="container-qart py-8 sm:py-10">
      <div className="mb-8 flex flex-wrap items-end justify-between gap-3">
        <h1 className="text-[32px] font-extrabold sm:text-[40px]">
          Panier <span className="font-mono text-[18px] font-normal text-muted">{plural(cart.itemCount, 'article')}</span>
        </h1>
        <ButtonLink to="/catalogue" variant="ghost" size="sm" icon={<ArrowLeftIcon className="size-[18px]" />}>
          Continuer mes achats
        </ButtonLink>
      </div>

      <div className="grid items-start gap-8 lg:grid-cols-[1fr_380px]">
        <section aria-label="Articles du panier" className="card px-5 sm:px-6">
          <ul className="divide-y divide-line">
            {cart.items.map((line) => (
              <CartLineItem key={line.variantSku} line={line} />
            ))}
          </ul>
        </section>

        <aside className="space-y-4 lg:sticky lg:top-[140px]" aria-label="Récapitulatif">
          <FreeShippingProgress cart={cart} />
          <div className="card p-6">
            <h2 className="mb-5 text-[20px] font-extrabold">Récapitulatif</h2>
            <Totals subtotal={cart.subtotal} shipping={shipping} shippingLabel="Livraison standard" total={total} vat={vatOf(total)} />
            <p className="mt-3 text-[13px] text-muted">Retrait en boutique gratuit et express 24 h (Grand Tunis) au choix à l'étape suivante.</p>
            {cart.hasIssues && (
              <Alert tone="error" className="mt-4">
                Certains articles ne sont plus disponibles dans la quantité demandée. Ajustez votre panier pour continuer.
              </Alert>
            )}
            <ButtonLink
              to="/paiement"
              size="lg"
              block
              className={`mt-5 ${cart.hasIssues ? 'pointer-events-none opacity-50' : ''}`}
              aria-disabled={cart.hasIssues || undefined}
              icon={<LockIcon className="size-5" />}
            >
              Passer au paiement
            </ButtonLink>
            <p className="mt-3 text-center text-[12.5px] text-muted">Paiement par carte sécurisé par Stripe</p>
          </div>
        </aside>
      </div>
    </div>
  );
}
