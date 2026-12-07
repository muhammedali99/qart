import clsx from 'clsx';
import type { ButtonHTMLAttributes, ReactNode, Ref } from 'react';
import { Link, type LinkProps } from 'react-router';
import { Spinner } from './Spinner';

type Variant = 'primary' | 'gold' | 'outline' | 'ghost' | 'danger';
type Size = 'sm' | 'md' | 'lg';

const base =
  'inline-flex items-center justify-center gap-2 rounded-[var(--radius-ui)] font-semibold whitespace-nowrap transition-[background-color,border-color,color,box-shadow,transform] duration-150 active:scale-[0.98] disabled:opacity-50 disabled:active:scale-100 select-none';

const variants: Record<Variant, string> = {
  primary: 'bg-brand text-surface hover:bg-brand-700 shadow-[0_1px_0_rgb(255_255_255/0.08)_inset]',
  gold: 'bg-gold text-ink hover:bg-gold-600',
  outline: 'border-[1.5px] border-brand text-brand bg-transparent hover:bg-brand-50',
  ghost: 'text-ink hover:bg-ink/5',
  danger: 'text-error hover:bg-error-50',
};

// Touch targets are ≥ 44 px (charte: "zone tactile ≥ 44 px").
const sizes: Record<Size, string> = {
  sm: 'h-11 px-4 text-[15px]',
  md: 'h-12 px-5 text-[16px]',
  lg: 'h-14 px-7 text-[17px]',
};

export function buttonClasses({ variant = 'primary', size = 'md', block = false, className }: { variant?: Variant; size?: Size; block?: boolean; className?: string } = {}) {
  return clsx(base, variants[variant], sizes[size], block && 'w-full', className);
}

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: Variant;
  size?: Size;
  block?: boolean;
  loading?: boolean;
  icon?: ReactNode;
  ref?: Ref<HTMLButtonElement>;
}

export function Button({ variant, size, block, loading, icon, children, className, disabled, type = 'button', ref, ...rest }: ButtonProps) {
  return (
    <button
      ref={ref}
      type={type}
      className={buttonClasses({ variant, size, block, className })}
      disabled={disabled || loading}
      aria-busy={loading || undefined}
      {...rest}
    >
      {loading ? <Spinner size={20} tone={variant === 'primary' ? 'gold' : 'brand'} label="Traitement en cours" /> : icon}
      {/* The label sits in its own element: browser translation (Google Translate) and extensions
          replace bare text nodes, and React would then crash inserting the spinner before them. */}
      <span>{children}</span>
    </button>
  );
}

interface ButtonLinkProps extends LinkProps {
  variant?: Variant;
  size?: Size;
  block?: boolean;
  icon?: ReactNode;
}

export function ButtonLink({ variant, size, block, icon, children, className, ...rest }: ButtonLinkProps) {
  return (
    <Link className={buttonClasses({ variant, size, block, className: className as string })} {...rest}>
      {icon}
      {children}
    </Link>
  );
}

interface IconButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  label: string;
  ref?: Ref<HTMLButtonElement>;
}

export function IconButton({ label, className, children, type = 'button', ref, ...rest }: IconButtonProps) {
  return (
    <button
      ref={ref}
      type={type}
      aria-label={label}
      title={label}
      className={clsx(
        'inline-flex size-11 shrink-0 items-center justify-center rounded-[var(--radius-ui)] text-ink transition-colors hover:bg-ink/5 disabled:opacity-40',
        className
      )}
      {...rest}
    >
      {children}
    </button>
  );
}
