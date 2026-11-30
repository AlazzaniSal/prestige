import { describe, it, expect } from 'vitest';
import { productOptionsConfig } from '../../app/lib/productOptions';

describe('productOptionsConfig', () => {
  it('lays choice options out as buttons by default', () => {
    expect(JSON.parse(productOptionsConfig({})!)).toEqual({
      'single-option': { type: 'button' },
      'multiple-option': { type: 'button' },
    });
    expect(productOptionsConfig(undefined)).toBeDefined();
  });

  it("keeps Salla's dropdown and checkboxes when the merchant turns buttons off", () => {
    expect(productOptionsConfig({ product_options_buttons: false })).toBeUndefined();
  });
});
