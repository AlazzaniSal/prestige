import { describe, it, expect } from 'vitest';
import { flashEndsAt, flashProductsSource, parseOfferDate } from '../../app/lib/flashDiscount';

describe('flashProductsSource', () => {
  it('shows the products the merchant picked', () => {
    expect(flashProductsSource([{ id: 11 }, { id: '12' }])).toEqual({
      source: 'selected',
      sourceValue: [11, 12],
    });
    expect(flashProductsSource([11, '12'])).toEqual({ source: 'selected', sourceValue: [11, 12] });
  });

  it('keeps a source the block was given', () => {
    expect(flashProductsSource({ source: 'categories', source_value: [5] })).toEqual({
      source: 'categories',
      sourceValue: [5],
    });
  });

  it('shows every product on sale when none were picked', () => {
    expect(flashProductsSource([])).toEqual({ source: 'offers' });
    expect(flashProductsSource(undefined)).toEqual({ source: 'offers' });
    expect(flashProductsSource([{ id: 0 }, { id: 'x' }])).toEqual({ source: 'offers' });
  });
});

describe('parseOfferDate', () => {
  it('reads a date and time in KSA time', () => {
    expect(parseOfferDate('2026-12-31 23:59')).toEqual({
      text: '2026-12-31 23:59:00',
      time: Date.parse('2026-12-31T23:59:00+03:00'),
    });
    expect(parseOfferDate('2026-12-31 08:05:30')?.text).toBe('2026-12-31 08:05:30');
  });

  it('ends a bare date at the end of that day', () => {
    expect(parseOfferDate('2026-12-31')?.text).toBe('2026-12-31 23:59:59');
  });

  it('accepts single-digit parts and a T between date and time', () => {
    expect(parseOfferDate(' 2026-1-5 9:30 ')?.text).toBe('2026-01-05 09:30:00');
    expect(parseOfferDate('2026-01-05T09:30')?.text).toBe('2026-01-05 09:30:00');
  });

  it('is null for anything else', () => {
    expect(parseOfferDate('31/12/2026')).toBeNull();
    expect(parseOfferDate('')).toBeNull();
    expect(parseOfferDate(null)).toBeNull();
    expect(parseOfferDate('2026-13-45')).toBeNull();
  });
});

describe('flashEndsAt', () => {
  const now = Date.parse('2026-11-29T12:00:00+03:00');

  it("counts down to the merchant's end date", () => {
    expect(flashEndsAt('2026-12-05 23:59', [], now)).toEqual({
      date: '2026-12-05 23:59:00',
      ended: false,
    });
  });

  it('reports the offer over once that date has passed', () => {
    expect(flashEndsAt('2026-11-28', [], now)?.ended).toBe(true);
  });

  it("follows the soonest running discount on the products when there's no end date", () => {
    const products = [
      { discount_ends: '2026-12-20 23:59:00' },
      { discount_ends: '2026-11-01 23:59:00' }, // already over
      { discount_ends: '2026-12-02 18:00:00' },
      { discount_ends: null },
    ];
    expect(flashEndsAt('', products, now)).toEqual({ date: '2026-12-02 18:00:00', ended: false });
  });

  it('is null with no date anywhere', () => {
    expect(flashEndsAt(undefined, [{ discount_ends: null }], now)).toBeNull();
    expect(flashEndsAt('not a date', undefined, now)).toBeNull();
  });
});
