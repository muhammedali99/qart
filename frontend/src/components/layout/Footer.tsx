import { Link } from 'react-router';
import { useCategories, useStoreConfig } from '@/hooks/queries';
import { LockIcon, ShieldIcon, StoreIcon, TruckIcon } from '@/components/ui/icons';

/** Values like "[contact@qart.tn]" in store.json are placeholders: never display them. */
const isPlaceholder = (s?: string) => !s || /^\[.*\]$/.test(s.trim());

export function Footer() {
  const { data: categories } = useCategories();
  const { data: config } = useStoreConfig();
  const contact = config?.contact;
  const hasContact = contact && !(isPlaceholder(contact.email) && isPlaceholder(contact.phone) && isPlaceholder(contact.address));

  const linkCls = 'inline-flex min-h-9 items-center text-[15px] text-surface/75 transition-colors hover:text-gold';

  return (
    <footer className="mt-20 bg-brand-night text-surface">
      <div className="mosaic h-2" aria-hidden="true" />
      <div className="container-qart grid gap-10 py-14 md:grid-cols-2 lg:grid-cols-[1.4fr_1fr_1fr_1.2fr]">
        <div>
          <img src="/brand/qart-logo-h-sombre.svg" alt="QART" width={147} height={32} className="h-8 w-auto" />
          <p className="mt-5 max-w-xs text-[15px] leading-relaxed text-surface/75">
            Rendre la tech accessible à toute la Tunisie, avec la confiance d'un port de commerce.
          </p>
          <p className="label-mono mt-6 text-gold">Le port de la tech</p>
        </div>

        <nav aria-label="Boutique">
          <p className="label-mono mb-3 text-surface/50">Boutique</p>
          <ul>
            {categories?.map((c) => (
              <li key={c.slug}>
                <Link to={`/categorie/${c.slug}`} className={linkCls}>
                  {c.name}
                </Link>
              </li>
            ))}
            <li>
              <Link to="/catalogue?promo=true" className={linkCls}>
                Bonnes affaires
              </Link>
            </li>
          </ul>
        </nav>

        <nav aria-label="Service client">
          <p className="label-mono mb-3 text-surface/50">Service client</p>
          <ul>
            <li>
              <Link to="/commandes" className={linkCls}>
                Suivre ma commande
              </Link>
            </li>
            <li>
              <Link to="/compte" className={linkCls}>
                Mon compte
              </Link>
            </li>
            <li>
              <Link to="/panier" className={linkCls}>
                Mon panier
              </Link>
            </li>
          </ul>
          {hasContact && (
            <address className="mt-4 text-[14px] text-surface/70 not-italic">
              {!isPlaceholder(contact.email) && <p>{contact.email}</p>}
              {!isPlaceholder(contact.phone) && <p>{contact.phone}</p>}
              {!isPlaceholder(contact.address) && <p>{contact.address}</p>}
            </address>
          )}
        </nav>

        <div>
          <p className="label-mono mb-3 text-surface/50">Livraison & paiement</p>
          <ul className="space-y-3 text-[14px] text-surface/80">
            <li className="flex gap-3">
              <TruckIcon className="mt-0.5 size-5 shrink-0 text-gold" />
              Livraison partout en Tunisie en 2 à 4 jours ouvrés, offerte dès 500 DT.
            </li>
            <li className="flex gap-3">
              <StoreIcon className="mt-0.5 size-5 shrink-0 text-gold" />
              Express 24 h sur le Grand Tunis, ou retrait gratuit en boutique.
            </li>
            <li className="flex gap-3">
              <LockIcon className="mt-0.5 size-5 shrink-0 text-gold" />
              Paiement par carte sécurisé par Stripe.
            </li>
            <li className="flex gap-3">
              <ShieldIcon className="mt-0.5 size-5 shrink-0 text-gold" />
              Garantie constructeur de 12 à 60 mois.
            </li>
          </ul>
        </div>
      </div>
      <div className="border-t border-surface/10">
        <div className="container-qart flex flex-col gap-2 py-6 text-[13px] text-surface/55 sm:flex-row sm:items-center sm:justify-between">
          <p>© {new Date().getFullYear()} QART · Carthage, Tunisie</p>
          <p className="font-mono text-[12px]">Prix TTC en dinars tunisiens · TVA 19 % incluse</p>
        </div>
      </div>
    </footer>
  );
}
