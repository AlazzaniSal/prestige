import {
  lazy,
  memo,
  Suspense,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type PointerEvent,
  type ReactNode,
} from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { useRouterState } from '@tanstack/react-router';
import { SallaAddProductButton } from '@salla.sa/twilight-components-react/add-product-button';
import type { ProductCardProps } from '@salla.sa/twilight-theme-engine/product';
import type { Product } from '@salla.sa/twilight-theme-engine/types';
import { Image } from '@salla.sa/twilight-theme-engine/common';
import { useMoney } from '@salla.sa/twilight-theme-engine/hooks/useMoney';
import { useWishlist } from '@salla.sa/twilight-theme-engine/hooks/useWishlist';
import { useHostAttributes } from '@salla.sa/twilight-theme-engine/hooks/useHostAttributes';
import { useNumber } from '@salla.sa/twilight-theme-engine/hooks';
import { useTwilight } from '@salla.sa/twilight-theme-engine/providers';
import { useTranslation } from '@salla.sa/twilight-theme-engine/i18n';
import { product as productApi } from '@salla.sa/twilight-theme-engine/api/product';
import { registerNativeBookingHook } from '../../lib/nativeBooking';
import { withImageFallback } from '../../lib/productImage';
import { discountPercent, secondImageUrl } from '../../lib/productCard';
import { PRODUCT_ROUTE_ID } from '../../lib/routeIds';

/** Loaded the first time a quick view opens, not with every list. */
const loadQuickView = () => import('./QuickView');
const QuickView = lazy(loadQuickView);

/** CDN widths for the card photo. Portrait cards need more pixels than the engine's square ones. */
const IMAGE_WIDTHS = [240, 360, 480, 720] as const;
/** About a fifth of the container on desktop lists, a quarter on tablets, half on phones. */
const IMAGE_SIZES = '(min-width: 1024px) 300px, (min-width: 768px) 33vw, 50vw';
const WIDE_IMAGE_SIZES = '(min-width: 1024px) 50vw, 100vw';
const HORIZONTAL_IMAGE_SIZES = '(min-width: 768px) 200px, 35vw';
/** How long the pointer must rest on a card before its second photo is requested. */
const HOVER_INTENT_MS = 150;

type Settings = {
  notify_when_available_in_card?: boolean;
  product_card_hover_image?: boolean;
  product_card_show_brand?: boolean;
  product_card_quick_view?: boolean;
};

/**
 * Wajaha's product card. Every product list renders it: the engine's lists through the
 * `product:card` registry override (`app/router.tsx`), the theme's own blocks through
 * `ProductCard`. It must not render the engine card, which resolves back to this one.
 *
 * - The photo leads, in the merchant's ratio (`product_card_img_ratio`, 3:4 by default).
 * - Discount, sold out and the merchant's promotion or pre-order label sit on the photo.
 * - With a mouse, the add-to-cart button rises over the photo on hover, and the
 *   product's second photo fades in. That photo is not in list responses, so it is
 *   fetched from the product details on the first hover only (`product_card_hover_image`).
 * - On touch screens the button sits under the price.
 * - Out of stock: a muted photo, a badge, and "notify me" unless the merchant turned
 *   `notify_when_available_in_card` off.
 *
 * Wishlist apps find the heart by `.s-product-card-wishlist-btn[data-id]` and the card by
 * `#product-card-<id>` / `.s-product-card-entry`, as on Twig cards, so those stay.
 * Styling: `app/styles/04-components/product-card.scss`.
 */
export const WajahaCard = memo(function WajahaCard({
  product: rawProduct,
  layout = 'vertical',
  className = '',
  withShadow = false,
  withQuantity = false,
  withoutAddButton = false,
  imagePriority = false,
  sizes,
}: ProductCardProps) {
  const { t } = useTranslation();
  const { format } = useMoney();
  const { format: formatNumber } = useNumber();
  const { store, theme, currency } = useTwilight();
  const wishlist = useWishlist();
  const settings = (theme?.settings ?? {}) as Settings;

  const { product, isPlaceholder } = useMemo(() => withImageFallback(rawProduct), [rawProduct]);
  const productId = Number(product.id);

  useEffect(() => {
    registerNativeBookingHook();
  }, []);

  const isHorizontal = layout === 'horizontal';
  const isSpecial = layout === 'special';
  const isMinimal = layout === 'minimal';
  const isFullImage = layout === 'fullImage';

  const soldOut = !!product.is_out_of_stock;
  const notifyInCard = settings.notify_when_available_in_card !== false;
  const addButtonStatus =
    notifyInCard && soldOut && product.type !== 'donating' && product.type !== 'financial_support'
      ? 'out-and-notify'
      : product.status;
  const addButtonRef = useHostAttributes({
    fill: 'solid',
    width: 'wide',
    'loader-position': 'center',
  });

  const inWishlist = wishlist.has(productId);
  const toggleWishlist = useCallback(() => wishlist.toggle(productId), [wishlist, productId]);

  const fitType = (store?.settings as { product?: { fit_type?: string } } | undefined)?.product
    ?.fit_type;
  const objectFit = isPlaceholder || fitType === 'contain' ? 'contain' : 'cover';

  // Not on the product page: the quick view's options would move that page's price too.
  const onProductPage = useRouterState({
    select: (state) => state.matches.some((match) => match.routeId === PRODUCT_ROUTE_ID),
  });
  const quickView = useQuickView(
    settings.product_card_quick_view !== false && !isHorizontal && !onProductPage
  );

  const hoverPhoto = useHoverPhoto(
    productId,
    product.image?.url,
    settings.product_card_hover_image !== false && !isPlaceholder && !isHorizontal
  );

  const priceOptions = { currency: currency?.code ?? product.currency };
  const percent = discountPercent(product);
  const brand = settings.product_card_show_brand !== false ? product.brand?.name : undefined;
  const preorderLabel = typeof product.preorder?.label === 'string' ? product.preorder.label : '';
  const note = preorderLabel || product.promotion_title || '';

  const cardClassName = [
    's-product-card-entry',
    'wj-card',
    `wj-card--${isFullImage ? 'full-image' : layout}`,
    soldOut ? 'wj-card--sold-out' : '',
    withShadow ? 'wj-card--raised' : '',
    withoutAddButton ? 'wj-card--no-actions' : '',
    className,
  ]
    .filter(Boolean)
    .join(' ');

  const imageSizes =
    sizes ??
    (isHorizontal ? HORIZONTAL_IMAGE_SIZES : isFullImage || isMinimal ? WIDE_IMAGE_SIZES : IMAGE_SIZES);

  return (
    <article
      id={`product-card-${product.id}`}
      className={cardClassName}
      data-product-id={product.id}
      data-image-placeholder={isPlaceholder ? 'true' : undefined}
      onPointerEnter={hoverPhoto.onPointerEnter}
      onPointerLeave={hoverPhoto.onPointerLeave}
    >
      <div className="wj-card__media">
        {/* The title link below is the one in the tab order and the accessibility tree. */}
        <a href={product.url} className="wj-card__media-link" tabIndex={-1} aria-hidden="true">
          <Image
            className="wj-card__img"
            src={product.image?.url}
            alt=""
            width={600}
            height={800}
            sizes={imageSizes}
            srcSetWidths={IMAGE_WIDTHS}
            objectFit={objectFit}
            priority={imagePriority}
          />
          {hoverPhoto.url && (
            <Image
              className={`wj-card__img wj-card__img--alt${hoverPhoto.ready ? ' is-ready' : ''}`}
              src={hoverPhoto.url}
              alt=""
              width={600}
              height={800}
              sizes={imageSizes}
              srcSetWidths={IMAGE_WIDTHS}
              objectFit={objectFit}
              onLoad={hoverPhoto.onLoad}
            />
          )}
        </a>

        {!isMinimal && (
          <div className="wj-card__badges">
            {soldOut ? (
              <span className="wj-badge wj-badge--muted">
                {t('blocks.product_card.sold_out', 'Sold out')}
              </span>
            ) : (
              percent > 0 && (
                <span className="wj-badge wj-badge--sale">
                  <span className="sr-only">{t('blocks.product_card.discount', 'Discount')} </span>
                  <bdi dir="ltr">-{formatNumber(percent)}%</bdi>
                </span>
              )
            )}
            {note && <span className="wj-badge wj-badge--note">{note}</span>}
            {withQuantity && !isSpecial && !soldOut && !!product.quantity && product.quantity > 0 && (
              <span className="wj-badge wj-badge--note">
                {t('blocks.product_card.remaining', 'Only')} {formatNumber(product.quantity)}{' '}
                {t('blocks.product_card.left', 'left')}
              </span>
            )}
          </div>
        )}

        {!isHorizontal && (
          <WishlistToggle
            productId={productId}
            pressed={inWishlist}
            label={t('blocks.product_card.wishlist', 'Add to wishlist')}
            onClick={toggleWishlist}
          />
        )}
        {quickView.enabled && (
          <button
            type="button"
            className="wj-card__quick"
            aria-label={`${t('blocks.quick_view.open', 'Quick view')}: ${product.name}`}
            aria-haspopup="dialog"
            onPointerEnter={quickView.preload}
            onFocus={quickView.preload}
            onClick={quickView.show}
          >
            <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
              <path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12z" />
              <circle cx="12" cy="12" r="3" />
            </svg>
          </button>
        )}
      </div>

      <div className="wj-card__body">
        {brand && <p className="wj-card__brand">{brand}</p>}
        <h3 className="wj-card__title">
          <a href={product.url}>{product.name}</a>
        </h3>
        {product.subtitle && !isMinimal && <p className="wj-card__subtitle">{product.subtitle}</p>}

        <div className="wj-card__meta">
          {!product.donation?.can_donate && (
            <CardPrice product={product} format={(v) => format(v, priceOptions)} />
          )}
          {!!product.rating?.stars && (
            <span className="wj-card__rating">
              <svg viewBox="0 0 20 20" aria-hidden="true" focusable="false">
                <path d="M10 1.5l2.6 5.3 5.9.9-4.25 4.1 1 5.8L10 14.85 4.75 17.6l1-5.8L1.5 7.7l5.9-.9z" />
              </svg>
              <span className="sr-only">{t('blocks.product_card.rating', 'Rating')} </span>
              {formatNumber(product.rating.stars)}
            </span>
          )}
        </div>

        {isSpecial && !soldOut && !!product.quantity && product.quantity > 0 && (
          <p className="wj-card__stock">
            <span className="wj-card__stock-dot" aria-hidden="true" />
            {t('blocks.product_card.remaining', 'Only')} {formatNumber(product.quantity)}{' '}
            {t('blocks.product_card.left', 'left')}
          </p>
        )}
      </div>

      {!withoutAddButton && (
        <div className="wj-card__actions">
          <SallaAddProductButton
            ref={addButtonRef}
            fill="solid"
            width="wide"
            productId={product.id}
            productStatus={addButtonStatus}
            productType={product.type}
            hasPreOrder={product.has_preorder_campaign}
          />
          {isHorizontal && (
            <WishlistToggle
              productId={productId}
              pressed={inWishlist}
              label={t('blocks.product_card.wishlist', 'Add to wishlist')}
              onClick={toggleWishlist}
            />
          )}
        </div>
      )}

      {quickView.mounted && (
        <Suspense fallback={null}>
          <QuickView preview={product} open={quickView.open} onClose={quickView.hide} />
        </Suspense>
      )}
    </article>
  );
});

/**
 * The card's quick view: mounted (and its code loaded) on the first open, kept
 * mounted after so it reopens at once. Hovering or focusing the button starts
 * loading the code early.
 */
function useQuickView(enabled: boolean) {
  const [mounted, setMounted] = useState(false);
  const [open, setOpen] = useState(false);
  const preload = useCallback(() => {
    void loadQuickView();
  }, []);
  const show = useCallback(() => {
    setMounted(true);
    setOpen(true);
  }, []);
  const hide = useCallback(() => setOpen(false), []);
  return { enabled, mounted, open, preload, show, hide };
}

function CardPrice({
  product,
  format,
}: {
  product: Product;
  format: (value: number) => ReactNode;
}) {
  const { t } = useTranslation();

  if (product.is_on_sale && product.sale_price) {
    return (
      <p className="wj-price">
        <span className="wj-price__now wj-price__now--sale">{format(product.sale_price)}</span>
        {!!product.regular_price && (
          <del className="wj-price__was">
            <span className="sr-only">{t('blocks.product_card.was', 'Was')} </span>
            {format(product.regular_price)}
          </del>
        )}
      </p>
    );
  }
  if (product.starting_price) {
    return (
      <p className="wj-price">
        <span className="wj-price__from">{t('blocks.product_card.from', 'From')}</span>
        <span className="wj-price__now">{format(product.starting_price)}</span>
      </p>
    );
  }
  return (
    <p className="wj-price">
      <span className="wj-price__now">{format(Number(product.price))}</span>
    </p>
  );
}

/** A heart outline that fills when the product is saved. */
function WishlistToggle({
  productId,
  pressed,
  label,
  onClick,
}: {
  productId: number;
  pressed: boolean;
  label: string;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      className={`wj-card__wish s-product-card-wishlist-btn${pressed ? ' s-product-card-wishlist-added is-active' : ''}`}
      data-id={productId}
      aria-label={label}
      aria-pressed={pressed}
      onClick={onClick}
    >
      <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
        <path d="M12 20.25s-7.5-4.6-7.5-10.1A4.15 4.15 0 0 1 12 7.6a4.15 4.15 0 0 1 7.5 2.55c0 5.5-7.5 10.1-7.5 10.1z" />
      </svg>
    </button>
  );
}

/**
 * The product's second photo, for a mouse hover. List responses only carry the main
 * photo, so the details are fetched once, after the pointer rests on the card, through
 * the same query the product page and a quick view use. Touch and pen never trigger it.
 */
function useHoverPhoto(productId: number, mainUrl: string | undefined, enabled: boolean) {
  const queryClient = useQueryClient();
  const [url, setUrl] = useState<string | null>(null);
  const [ready, setReady] = useState(false);
  const requested = useRef(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(
    () => () => {
      if (timer.current) clearTimeout(timer.current);
    },
    []
  );

  const onPointerEnter = useCallback(
    (event: PointerEvent) => {
      if (!enabled || requested.current || event.pointerType !== 'mouse') return;
      timer.current = setTimeout(() => {
        requested.current = true;
        queryClient
          .fetchQuery(productApi.queries.detail(String(productId)))
          .then((details) => {
            const second = secondImageUrl(details, mainUrl);
            if (second) setUrl(second);
          })
          .catch(() => {
            // No second photo: the card keeps its main one.
          });
      }, HOVER_INTENT_MS);
    },
    [enabled, productId, mainUrl, queryClient]
  );

  const onPointerLeave = useCallback(() => {
    if (timer.current) clearTimeout(timer.current);
    timer.current = null;
  }, []);

  const onLoad = useCallback(() => setReady(true), []);

  return { url, ready, onPointerEnter, onPointerLeave, onLoad };
}
