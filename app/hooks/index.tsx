import { hookRegistry, HookName, type HookContext } from '@salla.sa/twilight-theme-engine/hooks';
import type { Product } from '@salla.sa/twilight-theme-engine/types';
import { AddProductToast, SideCart } from '../components/cart';
import { sideCartEnabled } from '../lib/sideCart';
import { DigitalFilesSettings } from '../components/product';

export function registerThemeHooks() {
  // After an add to cart: Wajaha's side cart (`cart_drawer`, on by default), or,
  // with it off, the starter's toast (`enable_add_product_toast`, on unless false).
  // Never both: each would answer the same add.
  hookRegistry.register(
    HookName.BODY_END,
    (context: HookContext) => {
      const settings = context.twilight?.theme?.settings as Record<string, unknown> | undefined;
      if (sideCartEnabled(settings)) return <SideCart />;
      if (settings?.enable_add_product_toast === false) return null;
      return <AddProductToast />;
    },
    50
  );

  // Register DigitalFilesSettings at product:single.description hook slot
  // Receives product from ProductDetails via context prop
  hookRegistry.register(
    HookName.PRODUCT_DESCRIPTION,
    (context: HookContext) => {
      const { product } = context as { product?: Product };
      if (!product?.digital_files_settings) return null;
      return <DigitalFilesSettings {...product.digital_files_settings} />;
    },
    50
  );
}
