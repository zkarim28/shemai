// Money maths. Amounts are saved as plain numbers like 12.5, but every sum is done in
// whole thousandths, so 0.1 + 0.2 is exactly 0.3 in every currency.
const UNIT = 1000;
export const toUnits = (amount) => Math.round((Number(amount) || 0) * UNIT);
export const fromUnits = (units) => units / UNIT;
export const sumUnits = (records) => records.reduce((n, r) => n + toUnits(r.amount), 0);

/** Reads what someone typed ("12", "12,50", "1.234,50", "$4") as an amount, or null. */
export function parseAmount(text, { decimal = '.', digits = 2 } = {}) {
  const raw = String(text).trim();
  if (/^\s*[-−]/.test(raw.replace(/[^\d.,\-−]/g, ''))) return null;
  const s = raw.replace(/[^\d.,]/g, '').replace(/[.,]+$/, '');
  if (!/\d/.test(s)) return null;
  const last = Math.max(s.lastIndexOf('.'), s.lastIndexOf(','));
  let whole = s, part = '';
  if (last >= 0) {
    const mark = s[last], after = s.slice(last + 1), other = mark === '.' ? ',' : '.';
    const repeated = s.indexOf(mark) !== last;
    // "1,234" is a thousand unless this place writes decimals with that mark.
    const grouping = repeated || (after.length === 3 && !s.includes(other) && mark !== decimal);
    if (!grouping) { whole = s.slice(0, last); part = after; }
  }
  whole = whole.replace(/[.,]/g, '') || '0';
  if (whole.length > 11) return null;
  // Round to what the currency can hold, half up, on digits rather than floats.
  const scaled = Number(whole + part.padEnd(digits, '0').slice(0, digits)) + (Number(part[digits] ?? 0) >= 5 ? 1 : 0);
  return scaled > 0 ? scaled / 10 ** digits : null;
}

const BY_REGION = { US: 'USD', CA: 'CAD', GB: 'GBP', AU: 'AUD', NZ: 'NZD', JP: 'JPY', CN: 'CNY', IN: 'INR', KR: 'KRW', MX: 'MXN', BR: 'BRL', CH: 'CHF', LI: 'CHF', SE: 'SEK', NO: 'NOK', DK: 'DKK', PL: 'PLN', CZ: 'CZK', HU: 'HUF', RO: 'RON', TR: 'TRY', IL: 'ILS', ZA: 'ZAR', SG: 'SGD', HK: 'HKD', TW: 'TWD', TH: 'THB', MY: 'MYR', ID: 'IDR', PH: 'PHP', VN: 'VND', BD: 'BDT', PK: 'PKR', LK: 'LKR', NP: 'NPR', AE: 'AED', SA: 'SAR', QA: 'QAR', KW: 'KWD', BH: 'BHD', EG: 'EGP', NG: 'NGN', KE: 'KES', GH: 'GHS', MA: 'MAD', AR: 'ARS', CL: 'CLP', CO: 'COP', PE: 'PEN', UA: 'UAH' };
const EURO = 'AT BE HR CY EE FI FR DE GR IE IT LV LT LU MT NL PT SK SI ES BG'.split(' ');
export const CURRENCIES = [...new Set([...Object.values(BY_REGION), 'EUR'])].sort();
export function currencyFor(locale) {
  try { const r = new Intl.Locale(locale).maximize().region; return EURO.includes(r) ? 'EUR' : BY_REGION[r] ?? 'USD'; } catch { return 'USD'; }
}
export function moneyFormat(currency, locale) {
  const f = new Intl.NumberFormat(locale, { style: 'currency', currency, currencyDisplay: 'narrowSymbol' });
  const parts = f.formatToParts(1.5);
  return {
    digits: f.resolvedOptions().maximumFractionDigits, symbol: parts.find((p) => p.type === 'currency')?.value ?? currency,
    decimal: new Intl.NumberFormat(locale).formatToParts(1.5).find((p) => p.type === 'decimal')?.value ?? '.',
    show: (units) => f.format(fromUnits(units)),
  };
}
