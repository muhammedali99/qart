import clsx from 'clsx';
import { useState } from 'react';
import { Link, NavLink, useLocation } from 'react-router';
import { useCart } from '@/context/CartContext';
import { useAuth } from '@/context/AuthContext';
import { useCategories } from '@/hooks/queries';
import { IconButton } from '@/components/ui/Button';
import { Drawer } from '@/components/ui/Drawer';
import {
  CartIcon,
  ChevronRightIcon,
  CpuIcon,
  DriveIcon,
  KeyboardIcon,
  LaptopIcon,
  MenuIcon,
  MonitorIcon,
  PackageIcon,
  TruckIcon,
  UserIcon,
} from '@/components/ui/icons';
import { SearchBox } from './SearchBox';

export const CATEGORY_ICONS: Record<string, typeof LaptopIcon> = {
  portables: LaptopIcon,
  composants: CpuIcon,
  stockage: DriveIcon,
  ecrans: MonitorIcon,
  accessoires: KeyboardIcon,
};

function CartButton() {
  const { count, openDrawer } = useCart();
  return (
    <button
      type="button"
      onClick={openDrawer}
      className="relative inline-flex size-12 items-center justify-center rounded-[var(--radius-ui)] bg-brand text-surface transition-colors hover:bg-brand-700"
      aria-label={`Ouvrir le panier, ${count} article${count > 1 ? 's' : ''}`}
    >
      <CartIcon className="size-[22px]" />
      {count > 0 && (
        <span
          key={count}
          className="absolute -top-1.5 -right-1.5 flex h-[22px] min-w-[22px] animate-pop items-center justify-center rounded-full border-2 border-surface bg-gold px-1 font-mono text-[11px] font-medium text-ink"
        >
          {count > 99 ? '99+' : count}
        </span>
      )}
    </button>
  );
}

function AdminLink() {
  const { user } = useAuth();
  if (user?.role !== 'admin') return null;
  return (
    <Link
      to="/admin"
      className="hidden h-12 items-center gap-2 rounded-[var(--radius-ui)] px-3 text-[15px] font-medium text-ink transition-colors hover:bg-ink/5 lg:inline-flex"
    >
      <span className="rounded-full bg-gold px-2 py-0.5 font-mono text-[11px] tracking-[0.1em]">ADMIN</span>
      Back-office
    </Link>
  );
}

function AccountLink() {
  const { user } = useAuth();
  return (
    <Link
      to={user ? '/compte' : '/connexion'}
      className="hidden h-12 items-center gap-2 rounded-[var(--radius-ui)] px-3 text-[15px] font-medium text-ink transition-colors hover:bg-ink/5 sm:inline-flex"
    >
      <UserIcon className="size-[22px]" />
      <span className="hidden max-w-[120px] truncate xl:inline">{user ? user.firstName : 'Se connecter'}</span>
      <span className="sr-only xl:hidden">{user ? 'Mon compte' : 'Se connecter'}</span>
    </Link>
  );
}

export function Header() {
  const { data: categories } = useCategories();
  const [menuOpen, setMenuOpen] = useState(false);
  const { user } = useAuth();
  const location = useLocation();

  const navClass = ({ isActive }: { isActive: boolean }) =>
    clsx(
      'relative inline-flex h-12 items-center gap-2 px-3 text-[15px] font-medium transition-colors hover:text-brand',
      isActive ? 'text-brand after:absolute after:inset-x-3 after:bottom-0 after:h-[3px] after:rounded-t-full after:bg-gold' : 'text-ink/85'
    );

  return (
    <>
      <div className="mosaic h-2" aria-hidden="true" />
      <header className="sticky top-0 z-40 border-b border-line bg-surface/95 backdrop-blur supports-[backdrop-filter]:bg-surface/85">
        <div className="container-qart">
          <div className="flex h-[72px] items-center gap-2 sm:gap-4">
            <IconButton label="Ouvrir le menu" className="-ml-2 lg:hidden" onClick={() => setMenuOpen(true)}>
              <MenuIcon className="size-6" />
            </IconButton>

            <Link to="/" className="shrink-0 rounded-lg py-2" aria-label="QART — accueil">
              <img src="/brand/qart-logo-h-couleur.svg" alt="QART" width={147} height={32} className="h-7 w-auto sm:h-8" />
            </Link>

            <SearchBox className="mx-auto hidden w-full max-w-xl md:block" />

            <div className="ml-auto flex items-center gap-1 sm:gap-2 md:ml-0">
              <AdminLink />
              <AccountLink />
              <CartButton />
            </div>
          </div>

          <SearchBox className="pb-3 md:hidden" />

          <nav aria-label="Catégories" className="-mx-3 hidden h-12 items-center lg:flex">
            {categories?.map((c) => {
              const Icon = CATEGORY_ICONS[c.slug] ?? PackageIcon;
              return (
                <NavLink key={c.slug} to={`/categorie/${c.slug}`} className={navClass}>
                  <Icon className="size-[18px] opacity-70" />
                  {c.name}
                </NavLink>
              );
            })}
            <NavLink
              to="/catalogue?promo=true"
              className={() =>
                clsx(navClass({ isActive: location.pathname === '/catalogue' && location.search.includes('promo=true') }), 'ml-auto')
              }
            >
              <span className="rounded-full bg-gold px-2 py-0.5 font-mono text-[11px] tracking-[0.1em] text-ink">PROMO</span>
              Bonnes affaires
            </NavLink>
            <NavLink to="/catalogue" end className={({ isActive }) => navClass({ isActive: isActive && !location.search })}>
              Tout le catalogue
            </NavLink>
          </nav>
        </div>
      </header>

      <Drawer open={menuOpen} onClose={() => setMenuOpen(false)} side="left" title="Menu">
        <nav aria-label="Menu principal" className="flex flex-col p-3">
          <p className="label-mono px-3 pt-2 pb-1 text-muted">Catégories</p>
          {categories?.map((c) => {
            const Icon = CATEGORY_ICONS[c.slug] ?? PackageIcon;
            return (
              <Link
                key={c.slug}
                to={`/categorie/${c.slug}`}
                onClick={() => setMenuOpen(false)}
                className="flex min-h-12 items-center gap-3 rounded-xl px-3 text-[16px] font-medium hover:bg-surface"
              >
                <Icon className="size-5 text-brand" />
                <span className="flex-1">{c.name}</span>
                <span className="font-mono text-[12px] text-muted">{c.productCount}</span>
                <ChevronRightIcon className="size-4 text-muted" />
              </Link>
            );
          })}
          <div className="my-3 border-t border-line" />
          <Link to="/catalogue?promo=true" onClick={() => setMenuOpen(false)} className="flex min-h-12 items-center gap-3 rounded-xl px-3 text-[16px] font-medium hover:bg-surface">
            <span className="rounded-full bg-gold px-2 py-0.5 font-mono text-[11px] tracking-[0.1em]">PROMO</span> Bonnes affaires
          </Link>
          <Link to="/catalogue" onClick={() => setMenuOpen(false)} className="flex min-h-12 items-center rounded-xl px-3 text-[16px] font-medium hover:bg-surface">
            Tout le catalogue
          </Link>
          <Link to="/commandes" onClick={() => setMenuOpen(false)} className="flex min-h-12 items-center rounded-xl px-3 text-[16px] font-medium hover:bg-surface">
            Suivre ma commande
          </Link>
          <Link
            to={user ? '/compte' : '/connexion'}
            onClick={() => setMenuOpen(false)}
            className="flex min-h-12 items-center gap-3 rounded-xl px-3 text-[16px] font-medium hover:bg-surface"
          >
            <UserIcon className="size-5 text-brand" /> {user ? `Mon compte (${user.firstName})` : 'Se connecter'}
          </Link>
          {user?.role === 'admin' && (
            <Link to="/admin" onClick={() => setMenuOpen(false)} className="flex min-h-12 items-center gap-3 rounded-xl px-3 text-[16px] font-medium hover:bg-surface">
              <TruckIcon className="size-5 text-brand" /> Back-office
            </Link>
          )}
        </nav>
      </Drawer>
    </>
  );
}
