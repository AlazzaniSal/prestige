import type { Money } from '@salla.sa/twilight-theme-engine/types';

/** Document event the header's bag dispatches to open the side cart. */
export const SIDE_CART_OPEN_EVENT = 'wajaha:side-cart:open';

/** Opens the side cart (`SideCart`, mounted at `body:end` when `cart_drawer` is on). */
export function openSideCart(): void {
  document.dispatchEvent(new CustomEvent(SIDE_CART_OPEN_EVENT));
}

/** Whether the merchant left the side cart on (`cart_drawer`, on unless set to false). */
export function sideCartEnabled(settings: Record<string, unknown> | undefined): boolean {
  return settings?.cart_drawer !== false;
}

/** A cart amount, which the API sends as a number or a `Money` object. */
export function moneyAmount(value: number | Money | null | undefined): number {
  if (value == null) return 0;
  return typeof value === 'number' ? value : Number(value.amount) || 0;
}

/** The free-shipping progress as a whole percentage between 0 and 100. */
export function freeShippingPercent(bar: { percent?: number | null } | null | undefined): number {
  const percent = Number(bar?.percent);
  if (!Number.isFinite(percent)) return 0;
  return Math.min(100, Math.max(0, Math.round(percent)));
}
