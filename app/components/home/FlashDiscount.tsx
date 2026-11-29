import { useMemo } from 'react';
import { useQuery } from '@tanstack/react-query';
import { SallaCountDown } from '@salla.sa/twilight-components-react/count-down';
import { useTranslation } from '@salla.sa/twilight-theme-engine/i18n';
import { product } from '@salla.sa/twilight-theme-engine/api/product';
import { blockLimit } from '../../lib/blockLimit';
import { flashEndsAt, flashProductsSource, type ProductsField } from '../../lib/flashDiscount';
import { ProductsSlider } from './ProductsSlider';

export interface FlashDiscountProps {
  data: {
    title?: string;
    description?: string;
    /** When the offer ends, in KSA time ("2026-12-31 23:59"). Optional. */
    end_date?: string;
    products?: ProductsField;
    limit?: number | string;
    position?: number;
    [key: string]: unknown;
  };
}

/** How many products the block shows when the merchant leaves `limit` empty. */
const DEFAULT_LIMIT = 8;

/**
 * `flash-discount` home block (Wajaha): products on an offer that ends soon, under a
 * band with the offer's title and a countdown to its end.
 *
 * - Products: the ones the merchant picked, or every product on sale.
 * - Countdown: to the merchant's `end_date`, else to the soonest discount end among
 *   the products (`discount_ends`). With neither, the products show without a timer.
 * - Once `end_date` has passed, or the list comes back empty, the block hides.
 *
 * The cards are the theme's products slider (one request: it shares this query).
 * `<salla-count-down>` draws in the browser only; its box is reserved in CSS.
 * Styling: `04-components/home-wajaha.scss`.
 */
export function FlashDiscount({ data }: FlashDiscountProps) {
  const { t } = useTranslation();
  const { source, sourceValue } = useMemo(
    () => flashProductsSource(data.products),
    [data.products]
  );
  const limit = blockLimit(data.limit) ?? DEFAULT_LIMIT;

  const { data: result, isSuccess } = useQuery(
    product.queries.list({ source, sourceValue, perPage: limit })
  );
  const items = result?.items;
  const endsAt = useMemo(
    () => flashEndsAt(data.end_date, items, Date.now()),
    [data.end_date, items]
  );

  if (endsAt?.ended) return null;
  if (isSuccess && !items?.length) return null;

  return (
    <div className="wj-flash">
      <div className="container">
        <div className="wj-flash__head">
          <div className="wj-flash__intro">
            <p className="wj-flash__eyebrow">{t('blocks.flash.eyebrow', 'Limited time')}</p>
            {data.title && <h2 className="wj-flash__title">{data.title}</h2>}
            {data.description && <p className="wj-flash__text">{data.description}</p>}
          </div>

          {endsAt && (
            <div className="wj-flash__timer">
              <p className="wj-flash__timer-label">{t('blocks.flash.ends_in', 'Ends in')}</p>
              <div className="wj-flash__countdown">
                <SallaCountDown
                  date={endsAt.date}
                  boxed
                  labeled
                  size="md"
                  color="light"
                  boxColor="var(--wj-ink)"
                  endText={t('blocks.flash.ended', 'This offer has ended')}
                />
              </div>
            </div>
          )}
        </div>

        <ProductsSlider
          data={{
            products: { source, source_value: sourceValue ?? null },
            limit,
            display_all_url: source === 'offers' ? '/offers' : undefined,
          }}
        />
      </div>
    </div>
  );
}
