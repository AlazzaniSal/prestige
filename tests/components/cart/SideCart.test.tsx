import type { ReactNode } from 'react';
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { act, cleanup, fireEvent, render, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { SideCart } from '../../../app/components/cart/SideCart';
import { openSideCart } from '../../../app/lib/sideCart';

const state = vi.hoisted(() => ({
  cartId: 7 as number | null,
  cart: null as Record<string, unknown> | null,
  listeners: new Map<string, (...args: unknown[]) => void>(),
}));

vi.mock('@salla.sa/twilight-theme-engine/drawer', () => {
  const Drawer = ({ isOpen, children }: { isOpen: boolean; children: ReactNode }) =>
    isOpen ? <aside role="dialog">{children}</aside> : null;
  Drawer.Header = ({ children, onClose }: { children: ReactNode; onClose?: () => void }) => (
    <header>
      {children}
      <button type="button" onClick={onClose}>
        close
      </button>
    </header>
  );
  Drawer.Body = ({ children }: { children: ReactNode }) => <div>{children}</div>;
  Drawer.Footer = ({ children }: { children: ReactNode }) => <footer>{children}</footer>;
  return { Drawer };
});

vi.mock('@salla.sa/twilight-theme-engine/api/cart', () => ({
  cart: {
    queries: {
      currentId: () => ({ queryKey: ['cart', 'current-id'], queryFn: async () => state.cartId }),
      detail: (id: number) => ({ queryKey: ['cart', id], queryFn: async () => state.cart }),
    },
  },
}));

vi.mock('@salla.sa/twilight-theme-engine/common', () => ({
  Image: ({ src }: { src: string }) => <img src={src} alt="" />,
  Link: ({ to, children, onClick }: { to: string; children: ReactNode; onClick?: () => void }) => (
    <a href={to} onClick={onClick}>
      {children}
    </a>
  ),
}));

vi.mock('@salla.sa/twilight-theme-engine/hooks/useMoney', () => ({
  useMoney: () => ({ format: (value: number) => `${value} SAR` }),
}));

vi.mock('@salla.sa/twilight-theme-engine/hooks', () => ({
  useNumber: () => ({ format: (value: number) => String(value) }),
}));

vi.mock('@salla.sa/twilight-theme-engine/i18n', () => ({
  useTranslation: () => ({ t: (_k: string, fallback?: string) => fallback ?? _k }),
}));

const sdk = {
  event: {
    on: vi.fn((name: string, fn: (...args: unknown[]) => void) => state.listeners.set(name, fn)),
    off: vi.fn((name: string) => state.listeners.delete(name)),
  },
  cart: {
    updateItem: vi.fn(async () => ({})),
    deleteItem: vi.fn(async () => ({})),
    submit: vi.fn(async () => ({})),
  },
};

const line = (over: Record<string, unknown> = {}) => ({
  id: 'l1',
  product_id: 11,
  product_name: 'Linen dress',
  product_image: 'https://cdn.test/dress.jpg',
  url: 'https://store.test/p11',
  quantity: 1,
  total: { amount: 300, currency: 'SAR' },
  options: [],
  ...over,
});

function renderCart() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <SideCart />
    </QueryClientProvider>
  );
}

const added = () => act(() => state.listeners.get('cart::item.added')?.());

beforeEach(() => {
  state.cartId = 7;
  state.cart = {
    id: '7',
    items: [line()],
    sub_total: 300,
    free_shipping_bar: { has_free_shipping: false, percent: 60, remaining: 200, minimum_amount: 500 },
  };
  state.listeners.clear();
  vi.clearAllMocks();
  (window as unknown as { salla: unknown }).salla = sdk;
});

afterEach(() => {
  cleanup();
  delete (window as unknown as { salla?: unknown }).salla;
});

describe('SideCart', () => {
  it('stays closed until a product is added, then shows the bag', async () => {
    const { queryByRole, findByText, getByText } = renderCart();
    expect(queryByRole('dialog')).toBeNull();

    added();
    expect(await findByText('Linen dress')).toBeTruthy();
    expect(getByText('Your bag')).toBeTruthy();
    expect(getByText('300 SAR', { selector: '.wj-side-cart__total' })).toBeTruthy();
    expect(getByText('300 SAR', { selector: '.wj-side-cart__subtotal b' })).toBeTruthy();
  });

  it('opens from the header bag too', async () => {
    const { findByText } = renderCart();
    act(() => openSideCart());
    expect(await findByText('Linen dress')).toBeTruthy();
  });

  it('shows how far the bag is from free shipping, as a progress bar', async () => {
    const { findByRole, container } = renderCart();
    added();
    const bar = await findByRole('progressbar');
    expect(bar.getAttribute('aria-valuenow')).toBe('60');
    expect(container.querySelector('.wj-free-shipping p')?.textContent).toBe(
      'Only 200 SAR away from free shipping'
    );
  });

  it('says so once the order ships free', async () => {
    state.cart!.free_shipping_bar = { has_free_shipping: true, percent: 100, remaining: 0 };
    const { findByText, queryByRole } = renderCart();
    added();
    expect(await findByText('Your order ships free')).toBeTruthy();
    expect(queryByRole('progressbar')).toBeNull();
  });

  it('changes the quantity of a line without options, and refreshes', async () => {
    const { findByRole } = renderCart();
    added();
    fireEvent.click(await findByRole('button', { name: 'One more' }));
    await waitFor(() => expect(sdk.cart.updateItem).toHaveBeenCalledWith({ id: 'l1', quantity: 2 }));
    expect(((await findByRole('button', { name: 'One less' })) as HTMLButtonElement).disabled).toBe(
      true
    );
  });

  it('shows the quantity as text for a line with options, which change on the cart page', async () => {
    state.cart!.items = [line({ options: [{ id: 1, name: 'Size', value: 'M' }], quantity: 2 })];
    const { findByText, queryByRole } = renderCart();
    added();
    expect(await findByText('Size: M')).toBeTruthy();
    expect(await findByText('Qty: 2')).toBeTruthy();
    expect(queryByRole('button', { name: 'One more' })).toBeNull();
  });

  it('removes a line', async () => {
    const { findByRole } = renderCart();
    added();
    fireEvent.click(await findByRole('button', { name: 'Remove' }));
    await waitFor(() => expect(sdk.cart.deleteItem).toHaveBeenCalledWith('l1'));
  });

  it('sends the customer to checkout', async () => {
    const { findByRole } = renderCart();
    added();
    fireEvent.click(await findByRole('button', { name: 'Checkout' }));
    expect(sdk.cart.submit).toHaveBeenCalled();
  });

  it('shows an empty bag when there is no cart yet', async () => {
    state.cartId = null;
    const { findByText, getByRole } = renderCart();
    act(() => openSideCart());
    expect(await findByText('Your bag is empty')).toBeTruthy();
    expect(getByRole('link', { name: 'Start shopping' }).getAttribute('href')).toBe('/');
  });

  it('stops listening once it is gone', () => {
    const { unmount } = renderCart();
    expect(state.listeners.has('cart::item.added')).toBe(true);
    unmount();
    expect(sdk.event.off).toHaveBeenCalledWith('cart::item.added', expect.any(Function));
    expect(sdk.event.off).toHaveBeenCalledWith('cart::updated', expect.any(Function));
  });
});
