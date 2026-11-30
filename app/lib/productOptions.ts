/**
 * The layout `<salla-product-options>` draws choice options in (its `config`): as a
 * row of buttons (Wajaha's default, `product_options_buttons`) or as Salla's
 * dropdown and checkbox list. Colour and image options are swatches either way.
 * Undefined keeps the component's own default.
 */
export function productOptionsConfig(
  settings: Record<string, unknown> | undefined
): string | undefined {
  if (settings?.product_options_buttons === false) return undefined;
  return JSON.stringify({
    'single-option': { type: 'button' },
    'multiple-option': { type: 'button' },
  });
}
