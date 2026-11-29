import type { ProductCardProps } from '@salla.sa/twilight-theme-engine/product';
import { WajahaCard } from './WajahaCard';

/**
 * The card the theme's own blocks and pages render. It is Wajaha's card, the same one
 * the engine's lists get through the `product:card` registry override in `app/router.tsx`,
 * so every product on the site shares one design. See {@link WajahaCard}.
 */
export function ProductCard(props: ProductCardProps) {
  return <WajahaCard {...props} />;
}
