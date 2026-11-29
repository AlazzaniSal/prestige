import { useEffect, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Modal } from '@salla.sa/twilight-theme-engine/modal';
import { Image } from '@salla.sa/twilight-theme-engine/common';
import { useProduct } from '@salla.sa/twilight-theme-engine/hooks/useProduct';
import { useTranslation } from '@salla.sa/twilight-theme-engine/i18n';
import { product as productApi } from '@salla.sa/twilight-theme-engine/api/product';
import type { Product, ProductImage } from '@salla.sa/twilight-theme-engine/types';
import { AddToCartForm } from './AddToCartForm';

export interface QuickViewProps {
  /** The card's product: shown at once while the details load. */
  preview: Product;
  open: boolean;
  onClose: () => void;
}

/**
 * Wajaha's quick view: a product's photos, name, price, options, quantity and
 * add-to-cart in a dialog over the list, with a link to the full page. Opened from
 * the card (`WajahaCard`), and loaded only then (`lazy`).
 *
 * The details come from the same query as the product page (`product.queries.detail`),
 * so a hover on the card (its second photo) may already have fetched them. The form
 * is the product page's own `AddToCartForm`, so options, pre-orders, gifting and
 * quick buy behave the same; it waits for the details, since the card has no options.
 * Styling: `04-components/quick-view.scss`.
 */
export default function QuickView({ preview, open, onClose }: QuickViewProps) {
  const { t } = useTranslation();
  const { data, isPlaceholderData } = useQuery(
    productApi.queries.detail(String(preview.id))
  );
  const ready = !!data && !isPlaceholderData;

  // Added: the dialog steps aside for the side cart (or the toast) that confirms it.
  useEffect(() => {
    if (!open) return;
    const event = window.salla?.event;
    if (!event?.on) return;
    const onAdded = () => onClose();
    event.on('cart::item.added', onAdded);
    return () => event.off?.('cart::item.added', onAdded);
  }, [open, onClose]);

  return (
    <Modal isOpen={open} onClose={onClose} size="xl" className="wj-quickview">
      <Modal.Body className="wj-qv">
        <button
          type="button"
          className="wj-qv__close"
          aria-label={t('blocks.quick_view.close', 'Close')}
          onClick={onClose}
        >
          <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
            <path d="M6 6l12 12M18 6L6 18" />
          </svg>
        </button>
        <QuickViewContent product={ready ? data : preview} ready={ready} />
      </Modal.Body>
    </Modal>
  );
}

function QuickViewContent({ product: initial, ready }: { product: Product; ready: boolean }) {
  const { t } = useTranslation();
  // Price and stock follow the chosen options, as on the product page.
  const { product } = useProduct(initial, { isPreview: !ready });

  return (
    <div className="wj-qv__grid">
      <QuickGallery product={product} />

      <div className="wj-qv__info">
        {product.brand?.name && <p className="wj-qv__brand">{product.brand.name}</p>}
        <h2 className="wj-qv__title">{product.name}</h2>
        {product.subtitle && <p className="wj-qv__subtitle">{product.subtitle}</p>}

        {ready ? (
          <div className="wj-qv__form">
            <AddToCartForm product={product} stickyAddToCart={false} />
          </div>
        ) : (
          <div className="wj-qv__loading" aria-busy="true">
            <span />
            <span />
            <span />
          </div>
        )}

        <a className="wj-qv__more" href={product.url}>
          {t('blocks.quick_view.details', 'View full details')}
        </a>
      </div>
    </div>
  );
}

/** The product's photos (not its videos or 3D model), with thumbnails to switch. */
function QuickGallery({ product }: { product: Product }) {
  const { t } = useTranslation();
  const photos = galleryPhotos(product);
  const [index, setIndex] = useState(0);
  const current = photos[Math.min(index, photos.length - 1)];

  return (
    <div className="wj-qv__gallery">
      <div className="wj-qv__photo">
        {current?.url && (
          <Image
            key={current.url}
            src={current.url}
            alt={current.alt || product.name}
            width={720}
            height={960}
            sizes="(min-width: 768px) 420px, 90vw"
            srcSetWidths={[480, 720, 960]}
            priority
          />
        )}
      </div>
      {photos.length > 1 && (
        <div className="wj-qv__thumbs">
          {photos.map((photo, i) => (
            <button
              key={photo.url}
              type="button"
              className="wj-qv__thumb"
              aria-label={`${t('blocks.quick_view.photo', 'Photo')} ${i + 1}`}
              aria-current={i === index ? 'true' : undefined}
              onClick={() => setIndex(i)}
            >
              <Image src={photo.url} alt="" width={96} height={128} sizes="64px" />
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

/** The gallery's photos, the main one first; the card's photo until the details load. */
export function galleryPhotos(product: Pick<Product, 'image' | 'images'>): ProductImage[] {
  const photos = (product.images ?? []).filter(
    (image) => !!image.url && !image.video_url && (image.type ?? 'image') === 'image'
  );
  const sorted = [...photos].sort((a, b) => Number(!!b.main) - Number(!!a.main));
  if (sorted.length) return sorted;
  return product.image?.url ? [product.image] : [];
}
