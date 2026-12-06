import type { ProductDetail, Variant } from '@/types';

export type Selection = Record<string, string>;

function matches(variant: Variant, selection: Selection, ignore?: string): boolean {
  return Object.entries(selection).every(([name, value]) => name === ignore || variant.options[name] === value);
}

export function defaultVariant(product: ProductDetail): Variant {
  return product.variants.find((v) => v.sku === product.defaultVariantSku) ?? product.variants[0];
}

/** Initial selection = options of the default variant (or the first in-stock one if it is sold out). */
export function initialSelection(product: ProductDetail, sku?: string | null): Selection {
  const fromSku = sku ? product.variants.find((v) => v.sku === sku) : undefined;
  const base = fromSku ?? defaultVariant(product);
  const chosen = base.inStock || fromSku ? base : (product.variants.find((v) => v.inStock) ?? base);
  return { ...chosen.options };
}

/** The variant whose options exactly match the selection. */
export function findVariant(product: ProductDetail, selection: Selection): Variant | undefined {
  return product.variants.find((v) => product.options.every((o) => v.options[o.name] === selection[o.name]));
}

export type ValueState = 'available' | 'out_of_stock' | 'unavailable';

/**
 * State of an option value given the other current choices:
 * - available: a variant exists with this value and the other selected options, and is in stock
 * - out_of_stock: that variant exists but is sold out
 * - unavailable: no such combination (selecting it will switch other options)
 */
export function valueState(product: ProductDetail, selection: Selection, optionName: string, value: string): ValueState {
  const candidate = { ...selection, [optionName]: value };
  const exact = product.variants.find((v) => matches(v, candidate));
  if (exact) return exact.inStock ? 'available' : 'out_of_stock';
  return 'unavailable';
}

/**
 * Applies a choice. When the exact combination doesn't exist, jumps to the closest variant that has
 * the chosen value (keeping as many other choices as possible, preferring in-stock variants).
 */
export function selectOption(product: ProductDetail, selection: Selection, optionName: string, value: string): Selection {
  const candidate = { ...selection, [optionName]: value };
  if (findVariant(product, candidate)) return candidate;

  const withValue = product.variants.filter((v) => v.options[optionName] === value);
  if (!withValue.length) return selection;

  const score = (v: Variant) =>
    Object.entries(selection).reduce((acc, [name, val]) => acc + (name !== optionName && v.options[name] === val ? 2 : 0), 0) +
    (v.inStock ? 1 : 0);
  const best = withValue.reduce((a, b) => (score(b) > score(a) ? b : a));
  return { ...best.options };
}

/** Images to show for a variant (falls back to the product gallery). */
export function galleryFor(product: ProductDetail, variant?: Variant): string[] {
  const imgs = variant?.images?.length ? variant.images : product.images;
  return imgs.length ? imgs : [product.image];
}

/** Options that actually let the customer choose (more than one value). */
export function selectableOptions(product: ProductDetail) {
  return product.options.filter((o) => o.values.length > 1);
}
