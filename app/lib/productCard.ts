import type { Product } from '@salla.sa/twilight-theme-engine/types';

/**
 * The discount as a whole percentage (25 for 25% off), or 0 when the product is not
 * on sale. The API declares `discount_percentage` but never sends it, so it is worked
 * out from the prices. A discount that rounds to 0% shows no badge.
 */
export function discountPercent(
  product: Pick<Product, 'is_on_sale' | 'sale_price' | 'regular_price'>
): number {
  const sale = Number(product.sale_price);
  const regular = Number(product.regular_price);
  if (!product.is_on_sale || !(sale > 0) || !(regular > sale)) return 0;
  return Math.round((1 - sale / regular) * 100);
}

/**
 * The gallery photo to show when a card is hovered: the first image (not a video or
 * a 3D model) that is not the main photo. `null` when the product has only one.
 */
export function secondImageUrl(
  details: Pick<Product, 'images'> | null | undefined,
  mainUrl: string | undefined
): string | null {
  const main = imageKey(mainUrl);
  const next = details?.images?.find(
    (image) =>
      !!image.url &&
      !image.video_url &&
      (image.type ?? 'image') === 'image' &&
      !image.main &&
      imageKey(image.url) !== main
  );
  return next?.url ?? null;
}

/**
 * Salla serves the same photo under a resized name (`<hash>-500x500-<name>.jpg` on
 * lists, `<name>.jpg` in details), so photos are compared by their last name part.
 */
function imageKey(url: string | undefined): string {
  if (!url) return '';
  const file = url.split('?')[0].split('/').pop() ?? '';
  return file.split('-').pop() ?? file;
}
