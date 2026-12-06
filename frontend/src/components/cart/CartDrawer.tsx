import { useCart } from '@/context/CartContext';
import { Drawer } from '@/components/ui/Drawer';
import { ButtonLink } from '@/components/ui/Button';
import { EmptyState } from '@/components/ui/misc';
import { CartIcon, LockIcon, SuccessIcon } from '@/components/ui/icons';
import { formatTND, plural } from '@/lib/format';
import { CartLineItem } from './CartLineItem';
import { FreeShippingProgress } from './FreeShippingProgress';

/** Mini-cart opened after "Ajouter au panier" and from the header. */
export function CartDrawer() {
  const { cart, drawerOpen, closeDrawer, lastAddedSku } = useCart();
  const items = cart?.items ?? [];
  const added = lastAddedSku ? items.find((l) => l.variantSku === lastAddedSku) : undefined;

  return (
    <Drawer
      open={drawerOpen}
      onClose={closeDrawer}
      title={
        <span className="flex items-baseline gap-2">
          Panier <span className="font-mono text-[14px] font-normal text-muted">{plural(cart?.itemCount ?? 0, 'article')}</span>
        </span>
      }
      footer={
        items.length > 0 && cart ? (
          <div className="space-y-3">
            <div className="flex items-baseline justify-between">
              <span className="text-[15px] font-semibold">Sous-total</span>
              <span className="font-mono text-[18px] font-medium">{formatTND(cart.subtotal)}</span>
            </div>
            <p className="text-[13px] text-muted">TVA incluse. Livraison calculée à l'étape suivante.</p>
            <div className="grid grid-cols-2 gap-3">
              <ButtonLink to="/panier" variant="outline" onClick={closeDrawer}>
                Voir le panier
              </ButtonLink>
              <ButtonLink
                to="/paiement"
                onClick={closeDrawer}
                icon={<LockIcon className="size-[18px]" />}
                aria-disabled={cart.hasIssues || undefined}
                className={cart.hasIssues ? 'pointer-events-none opacity-50' : undefined}
              >
                Commander
              </ButtonLink>
            </div>
          </div>
        ) : undefined
      }
    >
      <div className="px-5 py-4">
        {added && (
          <div className="mb-4 flex animate-pop items-center gap-2.5 rounded-xl bg-success-50 px-4 py-3 text-[14px] font-semibold text-success" role="status">
            <SuccessIcon className="size-5" /> Ajouté au panier
          </div>
        )}
        {items.length === 0 ? (
          <EmptyState
            title="Votre panier est vide"
            icon={<CartIcon className="size-9" />}
            action={
              <ButtonLink to="/catalogue" variant="gold" onClick={closeDrawer}>
                Voir le catalogue
              </ButtonLink>
            }
          >
            Parcourez nos portables, composants et accessoires.
          </EmptyState>
        ) : (
          <>
            {cart && <FreeShippingProgress cart={cart} />}
            <ul className="mt-2 divide-y divide-line">
              {items.map((line) => (
                <CartLineItem key={line.variantSku} line={line} compact onNavigate={closeDrawer} />
              ))}
            </ul>
          </>
        )}
      </div>
    </Drawer>
  );
}
