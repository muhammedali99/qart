import { dinarsToMillimes, formatTND, formatTNDShort, lineLabel, plural, vatOf } from './format';
import { findVariant, initialSelection, selectOption, valueState } from './variants';
import { countActiveFilters, parseCatalogParams, updateParams } from './catalogParams';
import { keyboard } from '@/test/fixtures';

const NBSP = String.fromCharCode(0xa0);
const clean = (s: string) => s.split(NBSP).join(' ');

describe('format', () => {
  test('formatTND renders millimes as "2 899,000 DT" with non-breaking spaces', () => {
    expect(clean(formatTND(2899000))).toBe('2 899,000 DT');
    expect(clean(formatTND(8000))).toBe('8,000 DT');
    expect(formatTND(2899000)).not.toMatch(/ /); // never breaks across lines
  });

  test('formatTNDShort drops the millimes', () => {
    expect(clean(formatTNDShort(3499000))).toBe('3 499 DT');
  });

  test('vatOf extracts 19 % from a TTC amount in integers', () => {
    expect(vatOf(119000)).toBe(19000);
    expect(Number.isInteger(vatOf(186000))).toBe(true);
  });

  test('dinarsToMillimes parses French input', () => {
    expect(dinarsToMillimes('1 299,5')).toBe(1299500);
    expect(dinarsToMillimes('200')).toBe(200000);
    expect(dinarsToMillimes('')).toBeUndefined();
    expect(dinarsToMillimes('abc')).toBeUndefined();
  });

  test('plural and lineLabel', () => {
    expect(plural(1, 'article')).toBe('1 article');
    expect(plural(3, 'article')).toBe('3 articles');
    expect(lineLabel('Hub', 'Standard')).toBe('Hub');
    expect(lineLabel('Souris', 'Sable')).toBe('Souris · Sable');
  });
});

describe('variants', () => {
  test('initial selection = default variant, or ?sku= when given', () => {
    expect(initialSelection(keyboard)).toEqual({ Disposition: 'AZERTY (FR)', Switches: 'Rouges', Couleur: 'Noir' });
    expect(initialSelection(keyboard, 'US-RED-BLACK').Disposition).toBe('QWERTY (US)');
  });

  test('findVariant matches every option', () => {
    expect(findVariant(keyboard, { Disposition: 'AZERTY (FR)', Switches: 'Marrons', Couleur: 'Noir' })?.sku).toBe('AZ-BROWN-BLACK');
    expect(findVariant(keyboard, { Disposition: 'QWERTY (US)', Switches: 'Marrons', Couleur: 'Noir' })).toBeUndefined();
  });

  test('valueState distinguishes available, out of stock and impossible combinations', () => {
    const sel = initialSelection(keyboard);
    expect(valueState(keyboard, sel, 'Switches', 'Marrons')).toBe('available');
    expect(valueState(keyboard, sel, 'Couleur', 'Pourpre')).toBe('out_of_stock');
    const us = { ...sel, Disposition: 'QWERTY (US)' };
    expect(valueState(keyboard, us, 'Switches', 'Marrons')).toBe('unavailable');
  });

  test('selecting an impossible combination jumps to the closest existing variant', () => {
    const brown = { Disposition: 'AZERTY (FR)', Switches: 'Marrons', Couleur: 'Noir' };
    // QWERTY only exists with red switches: switches change, colour is kept.
    expect(selectOption(keyboard, brown, 'Disposition', 'QWERTY (US)')).toEqual({ Disposition: 'QWERTY (US)', Switches: 'Rouges', Couleur: 'Noir' });
  });
});

describe('catalog params', () => {
  test('parses the URL into an API query', () => {
    const q = parseCatalogParams(new URLSearchParams('q=ssd&brand=Byrsa,Dougga&minPrice=100000&inStock=true&sort=price_desc&page=2'), 'stockage');
    expect(q).toMatchObject({ category: 'stockage', q: 'ssd', brand: ['Byrsa', 'Dougga'], minPrice: 100000, inStock: true, sort: 'price_desc', page: 2 });
    expect(countActiveFilters(q)).toBe(4);
  });

  test('ignores invalid values', () => {
    const q = parseCatalogParams(new URLSearchParams('sort=hack&page=-3&minPrice=abc'));
    expect(q.sort).toBe('relevance');
    expect(q.page).toBe(1);
    expect(q.minPrice).toBeUndefined();
  });

  test('a filter change resets the page', () => {
    const next = updateParams(new URLSearchParams('page=3&brand=Zama'), { inStock: 'true' });
    expect(next.get('page')).toBeNull();
    expect(next.get('inStock')).toBe('true');
    expect(updateParams(next, { brand: undefined }).has('brand')).toBe(false);
  });
});
