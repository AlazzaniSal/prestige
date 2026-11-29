import { forwardRef, type ReactNode } from 'react';
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, fireEvent, act, cleanup } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { ProductCard } from '../../../app/components/product/ProductCard';
import { PRODUCT_IMAGE_PLACEHOLDER } from '../../../app/lib/productImage';

const state = vi.hoisted(() => ({
  wishlist: [] as number[],
  settings: {} as Record<string, unknown>,
  details: vi.fn(),
  routeIds: [] as string[],
}));

vi.mock('@tanstack/react-router', () => ({
  useRouterState: ({ select }: { select: (s: { matches: { routeId: string }[] }) => unknown }) =>
    select({ matches: state.routeIds.map((routeId) => ({ routeId })) }),
}));

vi.mock('../../../app/components/product/QuickView', () => ({
  default: ({ open, preview }: { open: boolean; preview: { name: string } }) => (
    <div data-testid="quick-view" data-open={String(open)}>
      {preview.name}
    </div>
  ),
}));

vi.mock('@salla.sa/twilight-components-react/add-product-button', () => ({
  SallaAddProductButton: forwardRef<HTMLElement, Record<string, unknown>>(
    function SallaAddProductButton({ productId, productStatus, productType }, ref) {
      return (
        <salla-add-product-button
          ref={ref}
          data-testid="add"
          product-id={String(productId)}
          product-status={String(productStatus)}
          product-type={String(productType)}
        />
      );
    }
  ),
}));

vi.mock('@salla.sa/twilight-theme-engine/common', () => ({
  Image: ({ src, className, onLoad }: { src?: string; className?: string; onLoad?: () => void }) =>
    src ? <img src={src} className={className} alt="" onLoad={onLoad} /> : null,
}));

vi.mock('@salla.sa/twilight-theme-engine/hooks/useMoney', () => ({
  useMoney: () => ({ format: (value: number) => `${value} SAR` }),
}));

vi.mock('@salla.sa/twilight-theme-engine/hooks', () => ({
  useNumber: () => ({ format: (value: number) => String(value) }),
}));

vi.mock('@salla.sa/twilight-theme-engine/hooks/useHostAttributes', () => ({
  useHostAttributes: () => () => {},
}));

vi.mock('@salla.sa/twilight-theme-engine/hooks/useWishlist', () => ({
  useWishlist: () => ({
    has: (id: number) => state.wishlist.includes(id),
    toggle: (id: number) => {
      state.wishlist = state.wishlist.includes(id)
        ? state.wishlist.filter((x) => x !== id)
        : [...state.wishlist, id];
    },
  }),
}));

vi.mock('@salla.sa/twilight-theme-engine/providers', () => ({
  useTwilight: () => ({
    store: { settings: {} },
    theme: { settings: state.settings },
    currency: { code: 'SAR' },
  }),
}));

vi.mock('@salla.sa/twilight-theme-engine/i18n', () => ({
  useTranslation: () => ({ t: (_key: string, fallback?: string) => fallback ?? _key }),
}));

vi.mock('@salla.sa/twilight-theme-engine/api/product', () => ({
  product: {
    queries: {
      detail: (id: string) => ({
        queryKey: ['products', 'detail', id],
        queryFn: () => state.details(id),
      }),
    },
  },
}));

vi.mock('../../../app/lib/nativeBooking', () => ({ registerNativeBookingHook: vi.fn() }));

const base = {
  id: '42',
  name: 'Linen shirt dress',
  url: 'https://store.test/p42',
  image: { url: 'https://cdn.salla.sa/s/500x500-dress.jpg' },
  price: 300,
  regular_price: 300,
  sale_price: null,
  is_on_sale: false,
  is_out_of_stock: false,
  status: 'sale',
  type: 'product',
  currency: 'SAR',
};

function renderCard(props: Record<string, unknown> = {}, product: Record<string, unknown> = {}) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const wrapper = ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={client}>{children}</QueryClientProvider>
  );
  return render(<ProductCard product={{ ...base, ...product } as never} {...props} />, { wrapper });
}

beforeEach(() => {
  state.wishlist = [];
  state.settings = {};
  state.details.mockReset();
  state.routeIds = [];
});

afterEach(() => {
  vi.useRealTimers();
  cleanup();
});

describe('ProductCard (Wajaha)', () => {
  it('keeps the hooks wishlist apps and Twig snippets look for', () => {
    const { container } = renderCard();
    const card = container.querySelector('article')!;
    expect(card.id).toBe('product-card-42');
    expect(card.getAttribute('data-product-id')).toBe('42');
    expect(card.classList.contains('s-product-card-entry')).toBe(true);
    expect(card.classList.contains('wj-card--vertical')).toBe(true);
  });

  it('shows the full name as the one link screen readers and keyboards reach', () => {
    const { getByRole, container } = renderCard();
    expect(getByRole('link', { name: 'Linen shirt dress' }).getAttribute('href')).toBe(
      'https://store.test/p42'
    );
    const photoLink = container.querySelector('.wj-card__media-link')!;
    expect(photoLink.getAttribute('tabindex')).toBe('-1');
    expect(photoLink.getAttribute('aria-hidden')).toBe('true');
  });

  it('shows the price', () => {
    const { container } = renderCard();
    expect(container.querySelector('.wj-price__now')?.textContent).toBe('300 SAR');
    expect(container.querySelector('.wj-price__was')).toBeNull();
    expect(container.querySelector('.wj-badge--sale')).toBeNull();
  });

  it('shows the sale price, the old price and the discount badge on sale', () => {
    const { container } = renderCard({}, { is_on_sale: true, sale_price: 225, price: 225 });
    expect(container.querySelector('.wj-price__now--sale')?.textContent).toBe('225 SAR');
    expect(container.querySelector('.wj-price__was')?.textContent).toBe('Was 300 SAR');
    expect(container.querySelector('.wj-badge--sale')?.textContent).toBe('Discount -25%');
  });

  it('shows "From" and the lowest price for a product with variants', () => {
    const { container } = renderCard({}, { starting_price: 150 });
    expect(container.querySelector('.wj-price__from')?.textContent).toBe('From');
    expect(container.querySelector('.wj-price__now')?.textContent).toBe('150 SAR');
  });

  it('shows the merchant promotion label', () => {
    const { container } = renderCard({}, { promotion_title: 'New season' });
    expect(container.querySelector('.wj-badge--note')?.textContent).toBe('New season');
  });

  it('marks a sold-out product and offers "notify me" in place of add to cart', () => {
    const { container, getByTestId } = renderCard(
      {},
      { is_out_of_stock: true, status: 'out', is_on_sale: true, sale_price: 225 }
    );
    expect(container.querySelector('article')?.classList.contains('wj-card--sold-out')).toBe(true);
    expect(container.querySelector('.wj-badge--muted')?.textContent).toBe('Sold out');
    // Sold out wins over the discount badge.
    expect(container.querySelector('.wj-badge--sale')).toBeNull();
    expect(getByTestId('add').getAttribute('product-status')).toBe('out-and-notify');
  });

  it('keeps the plain sold-out button when the merchant turned "notify me" off', () => {
    state.settings = { notify_when_available_in_card: false };
    const { getByTestId } = renderCard({}, { is_out_of_stock: true, status: 'out' });
    expect(getByTestId('add').getAttribute('product-status')).toBe('out');
  });

  it('shows the placeholder, whole, for a product with no photo', () => {
    const { container } = renderCard({}, { image: { url: '' } });
    expect(container.querySelector('article')?.getAttribute('data-image-placeholder')).toBe('true');
    expect(container.querySelector('img')?.getAttribute('src')).toBe(PRODUCT_IMAGE_PLACEHOLDER);
  });

  it('toggles the wishlist and reports the state on the heart', () => {
    const { container, rerender } = renderCard();
    const heart = container.querySelector('.s-product-card-wishlist-btn')!;
    expect(heart.getAttribute('data-id')).toBe('42');
    expect(heart.getAttribute('aria-pressed')).toBe('false');

    fireEvent.click(heart);
    expect(state.wishlist).toEqual([42]);

    rerender(<ProductCard product={{ ...base, name: 'again' } as never} />);
    expect(container.querySelector('.s-product-card-wishlist-btn')?.getAttribute('aria-pressed')).toBe(
      'true'
    );
  });

  it('puts the heart beside the button, not on the photo, in the horizontal layout', () => {
    const { container } = renderCard({ layout: 'horizontal' });
    expect(container.querySelector('.wj-card__media .wj-card__wish')).toBeNull();
    expect(container.querySelector('.wj-card__actions .wj-card__wish')).not.toBeNull();
  });

  it('leaves out the button with withoutAddButton', () => {
    const { container } = renderCard({ withoutAddButton: true });
    expect(container.querySelector('.wj-card__actions')).toBeNull();
  });

  it('shows the brand above the name unless the merchant turned it off', () => {
    const product = { brand: { id: 1, name: 'Atelier' } };
    expect(renderCard({}, product).container.querySelector('.wj-card__brand')?.textContent).toBe(
      'Atelier'
    );
    cleanup();
    state.settings = { product_card_show_brand: false };
    expect(renderCard({}, product).container.querySelector('.wj-card__brand')).toBeNull();
  });

  it('shows how many are left on the special-offer card', () => {
    const { container } = renderCard({ layout: 'special', withShadow: true }, { quantity: 3 });
    expect(container.querySelector('.wj-card__stock')?.textContent).toBe('Only 3 left');
    expect(container.querySelector('article')?.classList.contains('wj-card--raised')).toBe(true);
  });

  describe('quick view', () => {
    it('opens the product in a dialog from the button on the photo', async () => {
      const { container, getByLabelText, findByTestId, queryByTestId } = renderCard();
      // Nothing of the dialog is mounted (or loaded) until it is asked for.
      expect(queryByTestId('quick-view')).toBeNull();

      const button = getByLabelText('Quick view: Linen shirt dress');
      expect(button.closest('.wj-card__media')).toBe(container.querySelector('.wj-card__media'));
      expect(button.getAttribute('aria-haspopup')).toBe('dialog');

      fireEvent.click(button);
      const dialog = await findByTestId('quick-view');
      expect(dialog.getAttribute('data-open')).toBe('true');
      expect(dialog.textContent).toBe('Linen shirt dress');
    });

    it('is off when the merchant turned it off', () => {
      state.settings = { product_card_quick_view: false };
      expect(renderCard().container.querySelector('.wj-card__quick')).toBeNull();
    });

    it('is not offered in the horizontal layout', () => {
      expect(renderCard({ layout: 'horizontal' }).container.querySelector('.wj-card__quick')).toBeNull();
    });

    it("is not offered on the product page, whose price the dialog's options would move", () => {
      state.routeIds = ['/{-$locale}/$slug/p{$id}'];
      expect(renderCard().container.querySelector('.wj-card__quick')).toBeNull();
    });
  });

  describe('second photo on hover', () => {
    const gallery = {
      images: [
        { url: 'https://cdn.salla.sa/s/dress.jpg', main: true },
        { url: 'https://cdn.salla.sa/s/back.jpg' },
      ],
    };

    it('fetches the details once, after the mouse rests on the card', async () => {
      vi.useFakeTimers();
      state.details.mockResolvedValue(gallery);
      const { container } = renderCard();
      const card = container.querySelector('article')!;

      fireEvent.pointerEnter(card, { pointerType: 'mouse' });
      expect(state.details).not.toHaveBeenCalled();
      await act(async () => {
        await vi.advanceTimersByTimeAsync(200);
      });

      expect(state.details).toHaveBeenCalledWith('42');
      const alt = container.querySelector('.wj-card__img--alt')!;
      expect(alt.getAttribute('src')).toBe('https://cdn.salla.sa/s/back.jpg');
      expect(alt.classList.contains('is-ready')).toBe(false);
      fireEvent.load(alt);
      expect(alt.classList.contains('is-ready')).toBe(true);

      fireEvent.pointerLeave(card, { pointerType: 'mouse' });
      fireEvent.pointerEnter(card, { pointerType: 'mouse' });
      await act(async () => {
        await vi.advanceTimersByTimeAsync(200);
      });
      expect(state.details).toHaveBeenCalledTimes(1);
    });

    it('does not fetch when the pointer only passes over the card', async () => {
      vi.useFakeTimers();
      const { container } = renderCard();
      const card = container.querySelector('article')!;
      fireEvent.pointerEnter(card, { pointerType: 'mouse' });
      fireEvent.pointerLeave(card, { pointerType: 'mouse' });
      await act(async () => {
        await vi.advanceTimersByTimeAsync(500);
      });
      expect(state.details).not.toHaveBeenCalled();
    });

    it('never fetches for touch, or when the merchant turned it off', async () => {
      vi.useFakeTimers();
      const touch = renderCard().container.querySelector('article')!;
      fireEvent.pointerEnter(touch, { pointerType: 'touch' });
      cleanup();

      state.settings = { product_card_hover_image: false };
      const off = renderCard().container.querySelector('article')!;
      fireEvent.pointerEnter(off, { pointerType: 'mouse' });

      await act(async () => {
        await vi.advanceTimersByTimeAsync(500);
      });
      expect(state.details).not.toHaveBeenCalled();
    });
  });
});
