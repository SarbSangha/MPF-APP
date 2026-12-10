/**
 * The API sends `projectPrice` as a string in crores ("1.88" = ₹1.88 Cr, "0.65" = ₹65 L)
 * or a text value such as "Price on Request". Show it exactly as given: suspicious
 * values (e.g. ₹60 Cr for a 930 sq ft flat) are a data issue for the client, not for code.
 *
 * TODO(backend #19): numeric price in rupees plus an explicit "on request" flag.
 */
export type Price = { kind: 'amount'; crores: number } | { kind: 'on-request' };

type PriceInput = Price | string | number | null | undefined;

const NUMERIC = /^\d+(\.\d+)?$/;

export function parsePrice(raw: string | number | null | undefined): Price {
  if (typeof raw === 'number') {
    return Number.isFinite(raw) && raw > 0
      ? { kind: 'amount', crores: raw }
      : { kind: 'on-request' };
  }
  const text = (raw ?? '').trim();
  if (!NUMERIC.test(text)) return { kind: 'on-request' };
  const crores = Number(text);
  return crores > 0 ? { kind: 'amount', crores } : { kind: 'on-request' };
}

export const PRICE_ON_REQUEST = 'Price on Request';

/** No-break space keeps "₹", the amount and the unit on one line. */
const NBSP = ' ';

function toPrice(input: PriceInput): Price {
  return typeof input === 'object' && input !== null ? input : parsePrice(input);
}

/** Up to 2 decimals, no trailing zeros: 1.50 → "1.5", 40.00 → "40". */
function trimNumber(value: number): string {
  return String(Math.round(value * 100) / 100);
}

/**
 * The website marks every amount with an asterisk ("₹ 1.31 Cr* Onwards", "₹ 85 Lakh*": indicative
 * price), never "Price on Request" (`LuxuryPricePlaque.jsx`, `chatbotLogicClient.js`).
 */
const INDICATIVE = '*';

/** ₹ 85 L* · ₹ 1.88 Cr* · Price on Request */
export function formatPrice(input: PriceInput): string {
  const price = toPrice(input);
  if (price.kind === 'on-request') return PRICE_ON_REQUEST;
  if (price.crores < 1) return `₹${NBSP}${trimNumber(price.crores * 100)}${NBSP}L${INDICATIVE}`;
  return `₹${NBSP}${trimNumber(price.crores)}${NBSP}Cr${INDICATIVE}`;
}

/** Screen-reader wording: "1.88 crore rupees", "65 lakh rupees". */
export function formatPriceForA11y(input: PriceInput): string {
  const price = toPrice(input);
  if (price.kind === 'on-request') return PRICE_ON_REQUEST;
  if (price.crores < 1) return `${trimNumber(price.crores * 100)} lakh rupees`;
  return `${trimNumber(price.crores)} crore rupees`;
}
