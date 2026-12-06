import clsx from 'clsx';
import { Link, useNavigate } from 'react-router';
import { useCart } from '@/context/CartContext';
import { Badge } from '@/components/ui/Badge';
import { Price } from '@/components/ui/Price';
import { Img, Skeleton } from '@/components/ui/misc';
import { Spinner } from '@/components/ui/Spinner';
import { ArrowRightIcon, PlusIcon } from '@/components/ui/icons';
import type { ProductSummary } from '@/types';

/**
 * Product card — follows the charte "Interface web" card: photo on sand, limestone body,
 * mono price and a square purple "+" button.
 */
export function ProductCard({ product, priority }: { product: ProductSummary; priority?: boolean }) {
  const { addItem, isPending } = useCart();
  const navigate = useNavigate();
  const href = `/produit/${product.slug}`;
  const single = product.variantCount === 1;
  const pending = isPending(product.defaultVariantSku);
  const lowStock = product.inStock && product.stock <= 3;

  const onQuickAdd = () => {
    if (!single) return navigate(href);
    void addItem({ productId: product.id, variantSku: product.defaultVariantSku, quantity: 1 });
  };

  const quickAdd = (className: string) => (
    <button
      type="button"
      onClick={onQuickAdd}
      disabled={!product.inStock || pending}
      aria-label={single ? `Ajouter ${product.name} au panier` : `Choisir une version de ${product.name}`}
      title={single ? 'Ajouter au panier' : 'Choisir une version'}
      className={clsx(
        'z-10 size-11 shrink-0 items-center justify-center rounded-[var(--radius-ui)] bg-brand text-surface transition-[background-color,transform] hover:bg-brand-700 active:scale-95 disabled:bg-ink/20 disabled:text-ink/50',
        className
      )}
    >
      {pending ? <Spinner size={20} tone="gold" /> : single ? <PlusIcon className="size-5" /> : <ArrowRightIcon className="size-5" />}
    </button>
  );

  return (
    <article className="group relative flex flex-col overflow-hidden rounded-[var(--radius-card)] border border-line bg-surface transition-[box-shadow,transform,border-color] duration-200 hover:-translate-y-0.5 hover:border-line-strong hover:shadow-[var(--shadow-card)]">
      <div className="relative aspect-square overflow-hidden bg-sand-200">
        <Img
          src={product.image}
          alt=""
          eager={priority}
          className={clsx('size-full object-cover transition-transform duration-500 group-hover:scale-[1.04]', !product.inStock && 'opacity-60 grayscale-[35%]')}
        />
        <div className="absolute top-3 left-3 flex flex-wrap gap-1.5">
          {product.maxDiscountPercent > 0 ? (
            <Badge>{product.priceVaries && !product.compareAtPrice ? `Jusqu'à -${product.maxDiscountPercent} %` : `-${product.maxDiscountPercent} %`}</Badge>
          ) : product.badges.includes('PROMO') ? (
            <Badge>Promo</Badge>
          ) : null}
          {product.badges.includes('NOUVEAU') && <Badge tone="brand">Nouveau</Badge>}
        </div>
        {product.inStock && quickAdd('absolute right-2.5 bottom-2.5 flex shadow-md sm:hidden')}
        {!product.inStock && (
          <span className="absolute inset-x-3 bottom-3 rounded-lg bg-surface/90 py-1.5 text-center text-[13px] font-semibold text-error backdrop-blur">
            Rupture de stock
          </span>
        )}
      </div>

      <div className="flex flex-1 flex-col p-3 sm:p-4">
        <p className="label-mono text-[11px] text-muted">{product.brand}</p>
        <h3 className="mt-1 text-[15px] leading-snug font-semibold sm:text-[16px]">
          <Link to={href} className="outline-none after:absolute after:inset-0 after:z-0 after:content-[''] hover:text-brand focus-visible:underline">
            {product.name}
          </Link>
        </h3>
        <p className="mt-1 font-mono text-[12.5px] text-muted">
          {product.subcategory}
          {product.variantCount > 1 && ` · ${product.variantCount} versions`}
        </p>
        {lowStock && <p className="mt-1.5 text-[12.5px] font-medium text-[#8a5a10]">Plus que {product.stock} en stock</p>}

        <div className="mt-auto flex items-end justify-between gap-3 pt-3 sm:pt-4">
          <Price amount={product.price} compareAt={product.compareAtPrice} from={product.priceVaries} className="min-w-0 [&>span:nth-child(2)]:text-[15px] sm:[&>span:nth-child(2)]:text-[17px]" />
          {quickAdd('relative hidden sm:inline-flex')}
        </div>
      </div>
    </article>
  );
}

export function ProductCardSkeleton() {
  return (
    <div className="overflow-hidden rounded-[var(--radius-card)] border border-line bg-surface" aria-hidden="true">
      <Skeleton className="aspect-square rounded-none" />
      <div className="space-y-2.5 p-4">
        <Skeleton className="h-3 w-16" />
        <Skeleton className="h-4 w-4/5" />
        <Skeleton className="h-3 w-1/2" />
        <div className="flex items-end justify-between pt-3">
          <Skeleton className="h-5 w-28" />
          <Skeleton className="size-11" />
        </div>
      </div>
    </div>
  );
}

export function ProductGrid({ products, loading, skeletons = 8, className }: { products?: ProductSummary[]; loading?: boolean; skeletons?: number; className?: string }) {
  return (
    <div className={clsx('grid grid-cols-2 gap-3 sm:gap-5 md:grid-cols-3 xl:grid-cols-4', className)}>
      {loading && !products
        ? Array.from({ length: skeletons }, (_, i) => <ProductCardSkeleton key={i} />)
        : products?.map((p, i) => <ProductCard key={p.id} product={p} priority={i < 4} />)}
    </div>
  );
}
