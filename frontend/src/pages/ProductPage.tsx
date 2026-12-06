import { useEffect, useMemo, useRef, useState } from 'react';
import { useParams, useSearchParams } from 'react-router';
import { useProduct, useRelated, useStoreConfig } from '@/hooks/queries';
import { useCart } from '@/context/CartContext';
import { useTitle } from '@/components/layout/Layout';
import { ProductGallery } from '@/components/product/ProductGallery';
import { VariantSelector } from '@/components/product/VariantSelector';
import { SpecsTable } from '@/components/product/SpecsTable';
import { ProductGrid } from '@/components/product/ProductCard';
import { Badge, StockIndicator } from '@/components/ui/Badge';
import { Price } from '@/components/ui/Price';
import { Button, ButtonLink } from '@/components/ui/Button';
import { Breadcrumbs, EmptyState, QuantityStepper, SectionHeading, Skeleton } from '@/components/ui/misc';
import { CartIcon, LockIcon, ShieldIcon, StoreIcon, TruckIcon } from '@/components/ui/icons';
import { findVariant, galleryFor, initialSelection, type Selection } from '@/lib/variants';
import { formatTND, formatTNDShort } from '@/lib/format';
import { ApiError } from '@/api/client';

function ProductSkeleton() {
  return (
    <div className="container-qart grid gap-10 pt-6 lg:grid-cols-2">
      <Skeleton className="aspect-square rounded-[24px]" />
      <div className="space-y-4">
        <Skeleton className="h-4 w-24" />
        <Skeleton className="h-10 w-3/4" />
        <Skeleton className="h-5 w-full" />
        <Skeleton className="h-8 w-40" />
        <Skeleton className="h-24 w-full" />
        <Skeleton className="h-14 w-full" />
      </div>
    </div>
  );
}

export default function ProductPage() {
  const { slug = '' } = useParams();
  const [params, setParams] = useSearchParams();
  const { data: product, isLoading, error } = useProduct(slug);
  const { data: related } = useRelated(slug);
  const { data: config } = useStoreConfig();
  const { addItem, isPending } = useCart();

  // Selection/quantity are keyed by product/variant so they reset without effects.
  const [chosen, setChosen] = useState<{ slug: string; selection: Selection } | null>(null);
  const [qtyState, setQtyState] = useState<{ sku?: string; qty: number }>({ qty: 1 });
  const ctaRef = useRef<HTMLDivElement>(null);
  const [ctaVisible, setCtaVisible] = useState(true);

  useTitle(product?.name);

  // Initial selection comes from ?sku= (links from the cart) or the default variant.
  const selection = useMemo<Selection>(() => {
    if (!product) return {};
    if (chosen?.slug === product.slug) return chosen.selection;
    return initialSelection(product, params.get('sku'));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [product, chosen]);
  const setSelection = (next: Selection) => product && setChosen({ slug: product.slug, selection: next });

  const variant = useMemo(() => (product ? (findVariant(product, selection) ?? undefined) : undefined), [product, selection]);
  const maxQty = Math.min(config?.cart.maxQuantityPerLine ?? 5, variant?.stock ?? 0);
  const quantity = qtyState.sku === variant?.sku ? qtyState.qty : 1;
  const setQuantity = (qty: number) => setQtyState({ sku: variant?.sku, qty });

  // Reflect the chosen variant in the URL (shareable link).
  useEffect(() => {
    if (!product || !variant) return;
    if (params.get('sku') !== variant.sku && (params.get('sku') || variant.sku !== product.defaultVariantSku)) {
      const next = new URLSearchParams(params);
      next.set('sku', variant.sku);
      setParams(next, { replace: true });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [variant?.sku]);

  // Mobile sticky bar appears once the main "Ajouter" button scrolls out of view.
  useEffect(() => {
    const el = ctaRef.current;
    if (!el || typeof IntersectionObserver === 'undefined') return;
    const io = new IntersectionObserver(([entry]) => setCtaVisible(entry.isIntersecting), { rootMargin: '0px 0px -40px 0px' });
    io.observe(el);
    return () => io.disconnect();
  }, [product]);

  if (isLoading) return <ProductSkeleton />;
  if (error || !product) {
    const notFound = error instanceof ApiError && error.status === 404;
    return (
      <div className="container-qart py-16">
        <EmptyState
          title={notFound ? 'Produit introuvable' : 'Impossible de charger ce produit'}
          action={
            <ButtonLink to="/catalogue" variant="gold">
              Voir le catalogue
            </ButtonLink>
          }
        >
          {notFound ? "Ce produit n'existe pas ou n'est plus en vente." : (error as Error)?.message}
        </EmptyState>
      </div>
    );
  }

  const images = galleryFor(product, variant);
  const inStock = Boolean(variant?.inStock);
  const pending = variant ? isPending(variant.sku) : false;
  const isNew = product.badges.includes('NOUVEAU');

  const add = () => {
    if (variant) void addItem({ productId: product.id, variantSku: variant.sku, quantity });
  };

  const addButton = (block = true) => (
    <Button size="lg" block={block} onClick={add} disabled={!inStock || !variant} loading={pending} icon={<CartIcon className="size-5" />}>
      {!variant ? 'Combinaison indisponible' : inStock ? 'Ajouter au panier' : 'Rupture de stock'}
    </Button>
  );

  return (
    <div className="pb-24 lg:pb-0">
      <div className="container-qart pt-6">
        <Breadcrumbs
          items={[
            { label: 'Accueil', to: '/' },
            ...(product.category ? [{ label: product.category.name, to: `/categorie/${product.category.slug}` }] : []),
            { label: product.name },
          ]}
        />

        <div className="mt-6 grid gap-8 lg:grid-cols-[1.05fr_1fr] lg:gap-14">
          <ProductGallery
            images={images}
            alt={product.name}
            badges={
              <>
                {variant && variant.discountPercent > 0 && <Badge>-{variant.discountPercent} %</Badge>}
                {isNew && <Badge tone="brand">Nouveau</Badge>}
              </>
            }
          />

          <div>
            <p className="label-mono text-muted">
              {product.brand} · {product.subcategory}
            </p>
            <h1 className="mt-2 text-[30px] leading-[1.05] font-extrabold sm:text-[38px]">{product.name}</h1>
            <p className="mt-4 text-[17px] leading-relaxed text-ink/80">{product.shortDescription}</p>

            <div className="mt-6 flex flex-wrap items-end gap-x-4 gap-y-2">
              {variant ? <Price amount={variant.price} compareAt={variant.compareAtPrice} size="xl" /> : <Price amount={product.price} from size="xl" />}
            </div>
            <p className="mt-2 text-[13px] text-muted">
              Prix TTC · dont TVA 19 % : <span className="font-mono">{formatTND(variant ? variant.price - Math.round(variant.price / 1.19) : 0)}</span>
              {variant?.compareAtPrice && (
                <span className="ml-2 font-semibold text-brand">Vous économisez {formatTNDShort(variant.compareAtPrice - variant.price)}</span>
              )}
            </p>

            <div className="mt-7">
              <VariantSelector product={product} selection={selection} current={variant} onChange={setSelection} />
            </div>

            <div className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-line pt-5">
              {variant ? <StockIndicator stock={variant.stock} /> : <span className="text-[14px] text-error">Cette combinaison n'existe pas.</span>}
              {variant && <span className="font-mono text-[12px] text-muted">Réf. {variant.sku}</span>}
            </div>

            <div ref={ctaRef} className="mt-5 flex gap-3">
              <QuantityStepper value={quantity} max={Math.max(1, maxQty)} onChange={setQuantity} disabled={!inStock} />
              <div className="flex-1">{addButton()}</div>
            </div>
            {inStock && maxQty < (config?.cart.maxQuantityPerLine ?? 5) && (
              <p className="mt-2 text-[13px] text-muted">Quantité limitée au stock disponible ({maxQty}).</p>
            )}

            <ul className="mt-8 grid gap-3 rounded-[var(--radius-card)] border border-line bg-surface p-5 text-[14px] sm:grid-cols-2">
              <li className="flex gap-3">
                <TruckIcon className="size-5 shrink-0 text-brand" />
                <span>
                  <strong className="block font-semibold">Livraison 2 à 4 jours</strong>
                  <span className="text-muted">Offerte dès 500 DT</span>
                </span>
              </li>
              <li className="flex gap-3">
                <StoreIcon className="size-5 shrink-0 text-brand" />
                <span>
                  <strong className="block font-semibold">Express 24 h ou retrait</strong>
                  <span className="text-muted">Grand Tunis · boutique</span>
                </span>
              </li>
              <li className="flex gap-3">
                <ShieldIcon className="size-5 shrink-0 text-brand" />
                <span>
                  <strong className="block font-semibold">Garantie {product.warrantyMonths} mois</strong>
                  <span className="text-muted">Pièces et main-d’œuvre</span>
                </span>
              </li>
              <li className="flex gap-3">
                <LockIcon className="size-5 shrink-0 text-brand" />
                <span>
                  <strong className="block font-semibold">Paiement sécurisé</strong>
                  <span className="text-muted">Carte bancaire via Stripe</span>
                </span>
              </li>
            </ul>
          </div>
        </div>

        <div className="mt-16 grid gap-10 lg:grid-cols-2 lg:gap-14">
          <section aria-labelledby="desc-title">
            <h2 id="desc-title" className="text-[24px] font-extrabold">
              Description
            </h2>
            <p className="mt-4 text-[16px] leading-[1.75] text-ink/85">{product.description}</p>
          </section>
          <section aria-labelledby="specs-title">
            <h2 id="specs-title" className="text-[24px] font-extrabold">
              Caractéristiques
            </h2>
            <div className="mt-4">
              <SpecsTable specs={product.specs} warrantyMonths={product.warrantyMonths} />
            </div>
          </section>
        </div>

        {related && related.length > 0 && (
          <section className="mt-20" aria-labelledby="related-title">
            <SectionHeading label={product.category?.name} title={<span id="related-title">Dans la même catégorie</span>} />
            <ProductGrid className="mt-6" products={related} />
          </section>
        )}
      </div>

      {/* Mobile sticky add-to-cart */}
      <div
        className={`fixed inset-x-0 bottom-0 z-30 border-t border-line bg-surface/95 px-4 py-3 backdrop-blur transition-transform duration-300 lg:hidden ${
          ctaVisible ? 'translate-y-full' : 'translate-y-0'
        }`}
        inert={ctaVisible}
      >
        <div className="flex items-center gap-3">
          <div className="min-w-0 flex-1">
            <p className="truncate text-[13px] text-muted">{variant?.label !== 'Standard' ? variant?.label : product.name}</p>
            {variant && <p className="font-mono text-[17px] font-medium">{formatTND(variant.price)}</p>}
          </div>
          <div className="shrink-0">{addButton(false)}</div>
        </div>
      </div>
    </div>
  );
}
