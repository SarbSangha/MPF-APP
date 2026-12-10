import { formatPrice, formatPriceForA11y, parsePrice, PRICE_ON_REQUEST } from '../price';

// Assertions use a plain space for readability; the formatter uses no-break spaces.
const plain = (value: string) => value.replace(/ /g, ' ');

describe('parsePrice', () => {
  it.each([
    ['1.88', 1.88],
    ['0.65', 0.65],
    ['60', 60],
    [' 1.31 ', 1.31],
    [2.5, 2.5],
  ])('reads %p as %p crores', (raw, crores) => {
    expect(parsePrice(raw)).toEqual({ kind: 'amount', crores });
  });

  it.each([
    ['Price on Request'],
    ['Price on request'],
    [''],
    [null],
    [undefined],
    ['0'],
    ['1.2 Cr'],
    [-1],
    [NaN],
  ])('treats %p as on request', (raw) => {
    expect(parsePrice(raw)).toEqual({ kind: 'on-request' });
  });
});

describe('formatPrice', () => {
  it.each([
    ['1.88', '₹ 1.88 Cr*'],
    ['1.50', '₹ 1.5 Cr*'],
    ['5', '₹ 5 Cr*'],
    ['0.85', '₹ 85 L*'],
    ['0.40', '₹ 40 L*'],
    ['0.405', '₹ 40.5 L*'],
    // Shown exactly as the API sends it, even when it looks wrong (client data issue)
    ['60', '₹ 60 Cr*'],
    ['Price on Request', PRICE_ON_REQUEST],
    [null, PRICE_ON_REQUEST],
  ])('formats %p as %p', (raw, expected) => {
    expect(plain(formatPrice(raw))).toBe(expected);
  });

  it('keeps the symbol, amount and unit together with no-break spaces', () => {
    expect(formatPrice('1.88')).toBe('₹ 1.88 Cr*');
  });

  it('marks amounts as indicative with an asterisk, like the website, but not "on request"', () => {
    expect(formatPrice('1.31').endsWith('Cr*')).toBe(true);
    expect(formatPrice('0.85').endsWith('L*')).toBe(true);
    expect(formatPrice('Price on Request')).not.toContain('*');
  });

  it('accepts an already-parsed price', () => {
    expect(plain(formatPrice({ kind: 'amount', crores: 0.65 }))).toBe('₹ 65 L*');
  });
});

describe('formatPriceForA11y', () => {
  it('spells out units for screen readers', () => {
    expect(formatPriceForA11y('1.88')).toBe('1.88 crore rupees');
    expect(formatPriceForA11y('0.65')).toBe('65 lakh rupees');
    expect(formatPriceForA11y('Price on request')).toBe(PRICE_ON_REQUEST);
  });
});
