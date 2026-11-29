import type { ProductsListSource } from '@salla.sa/twilight-theme-engine/api/product';

/** What a block's products field can hold: a source, or the products the merchant picked. */
export type ProductsField =
  | { source?: string; source_value?: number | number[] | null }
  | Array<{ id?: number | string } | number | string>
  | null
  | undefined;

/**
 * The list a flash-sale block shows: the products the merchant picked, or, with none
 * picked, every product on sale (`offers`), so the block works as soon as it is added.
 */
export function flashProductsSource(field: ProductsField): {
  source: ProductsListSource;
  sourceValue?: number | number[];
} {
  if (Array.isArray(field)) {
    const ids = field
      .map((item) => Number(typeof item === 'object' && item !== null ? item.id : item))
      .filter((id) => Number.isInteger(id) && id > 0);
    if (ids.length) return { source: 'selected', sourceValue: ids };
  } else if (field && typeof field === 'object' && field.source) {
    return {
      source: field.source as ProductsListSource,
      sourceValue: field.source_value ?? undefined,
    };
  }
  return { source: 'offers' };
}

/** KSA is UTC+3 all year; Salla reads offer dates in that time. */
const KSA_OFFSET = '+03:00';

/**
 * A date as the merchant or the API writes it ("2026-12-31", "2026-12-31 23:59",
 * "2026-12-31 23:59:59", single-digit parts allowed), in KSA time, as the
 * `YYYY-MM-DD HH:mm:ss` text `<salla-count-down>` reads, and its time. A date
 * without a time ends at the end of that day. Null when it isn't such a date.
 */
export function parseOfferDate(text: unknown): { text: string; time: number } | null {
  if (typeof text !== 'string') return null;
  const match = text
    .trim()
    .match(/^(\d{4})-(\d{1,2})-(\d{1,2})(?:[ T](\d{1,2}):(\d{2})(?::(\d{2}))?)?$/);
  if (!match) return null;
  const [, y, mo, d, h, mi, s] = match;
  const pad = (v: string) => v.padStart(2, '0');
  const date = `${y}-${pad(mo)}-${pad(d)}`;
  const clock = h === undefined ? '23:59:59' : `${pad(h)}:${mi}:${pad(s ?? '0')}`;
  const time = Date.parse(`${date}T${clock}${KSA_OFFSET}`);
  if (Number.isNaN(time)) return null;
  return { text: `${date} ${clock}`, time };
}

/**
 * When the offer ends, for the countdown.
 *
 * - The merchant's `end_date` wins. Once it has passed the offer is over (`ended`),
 *   and the block hides.
 * - Without one, the soonest `discount_ends` among the products still running, so
 *   the timer follows the discounts the merchant set on the products themselves.
 * - Null when neither gives a date: the block shows its products with no timer.
 */
export function flashEndsAt(
  endDate: unknown,
  products: Array<{ discount_ends?: string | null }> | undefined,
  now: number
): { date: string; ended: boolean } | null {
  const own = parseOfferDate(endDate);
  if (own) return { date: own.text, ended: own.time <= now };

  const soonest = (products ?? [])
    .map((product) => parseOfferDate(product.discount_ends))
    .filter((date): date is { text: string; time: number } => !!date && date.time > now)
    .sort((a, b) => a.time - b.time)[0];
  return soonest ? { date: soonest.text, ended: false } : null;
}
