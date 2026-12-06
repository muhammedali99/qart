import clsx from 'clsx';
import { Link } from 'react-router';
import { useBanners, useCategories, useFeatured, useProducts } from '@/hooks/queries';
import { useTitle } from '@/components/layout/Layout';
import { HeroCarousel } from '@/components/home/HeroCarousel';
import { ProductGrid } from '@/components/product/ProductCard';
import { ButtonLink } from '@/components/ui/Button';
import { SectionHeading, Skeleton } from '@/components/ui/misc';
import { ArrowRightIcon, LockIcon, ShieldIcon, StoreIcon, TruckIcon } from '@/components/ui/icons';

const TRUST = [
  { Icon: TruckIcon, title: 'Livré partout en Tunisie', text: 'Offert dès 500 DT d’achat' },
  { Icon: StoreIcon, title: 'Express 24 h ou retrait', text: 'Grand Tunis · retrait gratuit' },
  { Icon: LockIcon, title: 'Paiement sécurisé', text: 'Carte bancaire via Stripe' },
  { Icon: ShieldIcon, title: 'Garantie jusqu’à 5 ans', text: 'Selon le produit' },
];

function TrustBar() {
  return (
    <section aria-label="Nos engagements" className="border-b border-line bg-surface">
      <ul className="container-qart scrollbar-none flex snap-x gap-6 overflow-x-auto py-5 lg:grid lg:grid-cols-4 lg:overflow-visible">
        {TRUST.map(({ Icon, title, text }) => (
          <li key={title} className="flex min-w-[220px] snap-start items-center gap-3">
            <span className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-brand-50 text-brand">
              <Icon className="size-[22px]" />
            </span>
            <span>
              <span className="block text-[15px] font-semibold">{title}</span>
              <span className="block text-[13px] text-muted">{text}</span>
            </span>
          </li>
        ))}
      </ul>
    </section>
  );
}

function CategoryTiles() {
  const { data: categories, isLoading } = useCategories();
  return (
    <section className="container-qart mt-14" aria-labelledby="cat-title">
      <SectionHeading label="Rayons" title={<span id="cat-title">Explorer par catégorie</span>} />
      <div className="mt-6 grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-6">
        {isLoading
          ? Array.from({ length: 5 }, (_, i) => <Skeleton key={i} className={clsx('aspect-[3/2] rounded-[var(--radius-card)]', i < 2 ? 'lg:col-span-3' : 'lg:col-span-2')} />)
          : categories?.map((c, i) => (
              <Link
                key={c.slug}
                to={`/categorie/${c.slug}`}
                aria-label={`${c.name} — ${c.productCount} produits`}
                className={clsx(
                  'group relative overflow-hidden rounded-[var(--radius-card)] bg-brand',
                  i < 2 ? 'lg:col-span-3' : 'lg:col-span-2',
                  i === 0 && 'col-span-2'
                )}
              >
                <img
                  src={c.image}
                  alt=""
                  loading="lazy"
                  className="aspect-[3/2] size-full object-cover transition-transform duration-500 group-hover:scale-[1.04]"
                />
                <span
                  className={clsx(
                    'absolute right-3 bottom-3 items-center gap-1.5 rounded-full bg-surface/95 px-3 py-1.5 font-mono text-[12px] text-ink shadow-sm transition-colors group-hover:bg-gold',
                    i === 0 ? 'inline-flex' : 'hidden sm:inline-flex'
                  )}
                >
                  {c.productCount} produits <ArrowRightIcon className="size-3.5" />
                </span>
              </Link>
            ))}
      </div>
    </section>
  );
}

function BrandStory() {
  return (
    <section className="container-qart mt-20">
      <div className="relative overflow-hidden rounded-[28px] bg-brand-night px-6 py-12 text-surface sm:px-12 lg:py-16">
        <img
          src="/brand/qart-symbole-or-sur-sombre.svg"
          alt=""
          aria-hidden="true"
          className="pointer-events-none absolute -right-16 -bottom-20 w-[320px] opacity-90 sm:w-[420px] lg:right-10 lg:-bottom-10 lg:w-[380px]"
        />
        <div className="relative max-w-xl">
          <p className="label-mono text-gold">Notre histoire</p>
          <h2 className="mt-3 text-[30px] leading-[1.05] font-extrabold sm:text-[40px]">Un nom né à Carthage.</h2>
          <p className="mt-5 text-[16px] leading-relaxed text-surface/80">
            En phénicien, Carthage se nommait <strong className="text-surface">Qart-Ḥadasht</strong>, « la ville nouvelle ». Nous gardons
            la première moitié : <strong className="text-surface">Qart</strong>. Lu à l’anglaise, il sonne comme <em>cart</em>, le panier
            d’achat. Notre symbole dessine le Cothon, le port circulaire de Carthage.
          </p>
          <ButtonLink to="/catalogue" variant="gold" className="mt-8" icon={<ArrowRightIcon className="size-5" />}>
            Voir le catalogue
          </ButtonLink>
        </div>
      </div>
    </section>
  );
}

export default function HomePage() {
  useTitle();
  const banners = useBanners();
  const featured = useFeatured();
  const deals = useProducts({ promo: true, limit: 4 });

  return (
    <>
      <h1 className="sr-only">QART — Le port de la tech : portables, composants et accessoires en Tunisie</h1>
      <HeroCarousel banners={banners.data} loading={banners.isLoading} />
      <TrustBar />
      <CategoryTiles />

      <section className="container-qart mt-16" aria-labelledby="sel-title">
        <SectionHeading
          label="Sélection QART"
          title={<span id="sel-title">Nos coups de cœur</span>}
          action={
            <Link to="/catalogue" className="hidden items-center gap-1.5 text-[15px] font-semibold text-brand hover:underline sm:inline-flex">
              Tout voir <ArrowRightIcon className="size-4" />
            </Link>
          }
        />
        <ProductGrid className="mt-6 lg:grid-cols-5 xl:grid-cols-5" products={featured.data} loading={featured.isLoading} skeletons={5} />
      </section>

      {(deals.isLoading || (deals.data && deals.data.items.length > 0)) && (
        <section className="container-qart mt-16" aria-labelledby="deals-title">
          <SectionHeading
            label="Bonnes affaires"
            title={<span id="deals-title">Prix en baisse</span>}
            action={
              <Link to="/catalogue?promo=true" className="hidden items-center gap-1.5 text-[15px] font-semibold text-brand hover:underline sm:inline-flex">
                Toutes les promos <ArrowRightIcon className="size-4" />
              </Link>
            }
          />
          <ProductGrid className="mt-6" products={deals.data?.items} loading={deals.isLoading} skeletons={4} />
        </section>
      )}

      <BrandStory />
    </>
  );
}
