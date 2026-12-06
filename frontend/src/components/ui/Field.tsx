import clsx from 'clsx';
import { useId, type InputHTMLAttributes, type ReactNode, type Ref, type SelectHTMLAttributes } from 'react';
import { ChevronDownIcon } from './icons';

const control =
  'block w-full h-12 rounded-[var(--radius-ui)] border bg-surface px-4 text-[16px] text-ink placeholder:text-muted/70 transition-[border-color,box-shadow] outline-none focus:border-brand focus:ring-4 focus:ring-brand/10 disabled:bg-sand disabled:text-muted';

interface FieldShellProps {
  id: string;
  label: string;
  error?: string;
  hint?: ReactNode;
  optional?: boolean;
  children: ReactNode;
  className?: string;
}

function FieldShell({ id, label, error, hint, optional, children, className }: FieldShellProps) {
  return (
    <div className={clsx('flex flex-col gap-1.5', className)}>
      <label htmlFor={id} className="text-[14px] font-semibold text-ink">
        {label}
        {optional && <span className="ml-1 font-normal text-muted">(facultatif)</span>}
      </label>
      {children}
      {error ? (
        <p id={`${id}-error`} role="alert" className="text-[13px] font-medium text-error">
          {error}
        </p>
      ) : hint ? (
        <p id={`${id}-hint`} className="text-[13px] text-muted">
          {hint}
        </p>
      ) : null}
    </div>
  );
}

interface InputProps extends InputHTMLAttributes<HTMLInputElement> {
  label: string;
  error?: string;
  hint?: ReactNode;
  optional?: boolean;
  ref?: Ref<HTMLInputElement>;
  containerClassName?: string;
}

export function Input({ label, error, hint, optional, id, className, containerClassName, ref, ...rest }: InputProps) {
  const autoId = useId();
  const fieldId = id || autoId;
  return (
    <FieldShell id={fieldId} label={label} error={error} hint={hint} optional={optional} className={containerClassName}>
      <input
        ref={ref}
        id={fieldId}
        aria-invalid={error ? true : undefined}
        aria-describedby={error ? `${fieldId}-error` : hint ? `${fieldId}-hint` : undefined}
        className={clsx(control, error ? 'border-error focus:border-error focus:ring-error/10' : 'border-line-strong/70', className)}
        {...rest}
      />
    </FieldShell>
  );
}

interface SelectProps extends SelectHTMLAttributes<HTMLSelectElement> {
  label: string;
  error?: string;
  hint?: ReactNode;
  ref?: Ref<HTMLSelectElement>;
  containerClassName?: string;
}

export function Select({ label, error, hint, id, className, containerClassName, children, ref, ...rest }: SelectProps) {
  const autoId = useId();
  const fieldId = id || autoId;
  return (
    <FieldShell id={fieldId} label={label} error={error} hint={hint} className={containerClassName}>
      <div className="relative">
        <select
          ref={ref}
          id={fieldId}
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? `${fieldId}-error` : undefined}
          className={clsx(control, 'appearance-none pr-11', error ? 'border-error' : 'border-line-strong/70', className)}
          {...rest}
        >
          {children}
        </select>
        <ChevronDownIcon className="pointer-events-none absolute top-1/2 right-4 size-5 -translate-y-1/2 text-muted" />
      </div>
    </FieldShell>
  );
}

interface CheckboxProps extends Omit<InputHTMLAttributes<HTMLInputElement>, 'type'> {
  label: ReactNode;
  count?: number;
}

export function Checkbox({ label, count, className, ...rest }: CheckboxProps) {
  return (
    <label className={clsx('group flex min-h-11 cursor-pointer items-center gap-3 rounded-lg px-1 text-[15px]', className)}>
      <input
        type="checkbox"
        className="peer size-5 shrink-0 cursor-pointer appearance-none rounded-[6px] border-[1.5px] border-line-strong bg-surface transition-colors checked:border-brand checked:bg-brand focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand"
        {...rest}
      />
      <svg
        className="pointer-events-none absolute ml-[3px] hidden size-3.5 text-surface peer-checked:block"
        viewBox="0 0 16 16"
        fill="none"
        aria-hidden="true"
      >
        <path d="M3 8.5l3.2 3L13 5" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
      <span className="flex-1 text-ink group-hover:text-brand">{label}</span>
      {count != null && <span className="font-mono text-[12px] text-muted">{count}</span>}
    </label>
  );
}
