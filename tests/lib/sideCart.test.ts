import { describe, it, expect, vi } from 'vitest';
import {
  SIDE_CART_OPEN_EVENT,
  freeShippingPercent,
  moneyAmount,
  openSideCart,
  sideCartEnabled,
} from '../../app/lib/sideCart';

describe('sideCartEnabled', () => {
  it('is on unless the merchant turned it off', () => {
    expect(sideCartEnabled(undefined)).toBe(true);
    expect(sideCartEnabled({})).toBe(true);
    expect(sideCartEnabled({ cart_drawer: true })).toBe(true);
    expect(sideCartEnabled({ cart_drawer: false })).toBe(false);
  });
});

describe('openSideCart', () => {
  it('asks the side cart to open through a document event', () => {
    const listener = vi.fn();
    document.addEventListener(SIDE_CART_OPEN_EVENT, listener);
    openSideCart();
    document.removeEventListener(SIDE_CART_OPEN_EVENT, listener);
    expect(listener).toHaveBeenCalledTimes(1);
  });
});

describe('moneyAmount', () => {
  it('reads a number or a Money object', () => {
    expect(moneyAmount(42.5)).toBe(42.5);
    expect(moneyAmount({ amount: 18, currency: 'SAR' })).toBe(18);
    expect(moneyAmount(null)).toBe(0);
    expect(moneyAmount(undefined)).toBe(0);
  });
});

describe('freeShippingPercent', () => {
  it('rounds and keeps it between 0 and 100', () => {
    expect(freeShippingPercent({ percent: 37.6 })).toBe(38);
    expect(freeShippingPercent({ percent: 140 })).toBe(100);
    expect(freeShippingPercent({ percent: -5 })).toBe(0);
    expect(freeShippingPercent({ percent: null })).toBe(0);
    expect(freeShippingPercent(null)).toBe(0);
  });
});
