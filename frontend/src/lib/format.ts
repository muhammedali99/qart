import type { Millimes } from '@/types';

const NBSP = String.fromCharCode(0xa0);
const NNBSP = String.fromCharCode(0x202f);

const tndFormatter = new Intl.NumberFormat('fr-FR', { minimumFractionDigits: 3, maximumFractionDigits: 3 });

/** 2899000 -> "2 899,000 DT" (with non-breaking spaces so the amount never wraps). */
export function formatTND(millimes: Millimes): string {
  return `${tndFormatter.format(millimes / 1000).split(NNBSP).join(NBSP)}${NBSP}DT`;
}

/** Compact version for chips and sliders: 2899000 -> "2 899 DT". */
export function formatTNDShort(millimes: Millimes): string {
  const value = new Intl.NumberFormat('fr-FR', { maximumFractionDigits: 0 }).format(Math.round(millimes / 1000));
  return `${value.split(NNBSP).join(NBSP)}${NBSP}DT`;
}

/** VAT included in a TTC amount (19 %), integer maths only. */
export function vatOf(totalTTC: Millimes, rate = 0.19): Millimes {
  return totalTTC - Math.round(totalTTC / (1 + rate));
}

export function formatCharge(charge: { amount: number; currency: string }): string {
  if (charge.currency === 'tnd') return formatTND(charge.amount);
  return new Intl.NumberFormat('fr-FR', { style: 'currency', currency: charge.currency.toUpperCase() }).format(charge.amount / 100);
}

export function formatDate(iso: string | Date, withTime = false): string {
  const d = typeof iso === 'string' ? new Date(iso) : iso;
  return new Intl.DateTimeFormat('fr-FR', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    ...(withTime ? { hour: '2-digit', minute: '2-digit' } : {}),
  }).format(d);
}

/** "1 article" / "3 articles" */
export function plural(n: number, singular: string, pluralForm = `${singular}s`): string {
  return `${n} ${n > 1 ? pluralForm : singular}`;
}

/** Dinars typed by a customer (e.g. "1 299,5") -> millimes, or undefined. */
export function dinarsToMillimes(input: string): Millimes | undefined {
  const cleaned = input.replace(/\s/g, '').replace(',', '.');
  if (!cleaned) return undefined;
  const n = Number(cleaned);
  return Number.isFinite(n) && n >= 0 ? Math.round(n * 1000) : undefined;
}

export function lineLabel(name: string, variantLabel?: string): string {
  return variantLabel && variantLabel !== 'Standard' ? `${name} · ${variantLabel}` : name;
}

/** "+21622123456" / "22 123 456" → "+216 22 123 456" (left as is when it isn't a Tunisian number). */
export function formatPhone(phone: string): string {
  const digits = phone.replace(/\D/g, '').replace(/^216(?=\d{8}$)/, '');
  if (!/^\d{8}$/.test(digits)) return phone;
  return `+216 ${digits.slice(0, 2)} ${digits.slice(2, 5)} ${digits.slice(5)}`;
}
