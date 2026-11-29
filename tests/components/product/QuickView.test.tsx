import type { ReactNode } from 'react';
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, fireEvent, cleanup } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import QuickView, { galleryPhotos } from '../../../app/components/product/QuickView';

const state = vi.hoisted(() => ({
  details: null as Record<string, unknown> | null,
}));

vi.mock('@salla.sa/twilight-theme-engine/modal', () => {
  const Modal = ({ isOpen, children }: { isOpen: boolean; children: ReactNode }) =>
    isOpen ? <div role="dialog">{children}</div> : null;
  Modal.Body = ({ children, className }: { children: ReactNode; className?: string }) => (
    <div className={className}>{children}</div>
  );
  return { Modal };
});

vi.mock('@salla.sa/twilight-theme-engine/common', () => ({
  Image: ({ src, alt }: { src?: string; alt?: string }) => <img src={src} alt={alt ?? ''} />,
}));

vi.mock('@salla.sa/twilight-theme-engine/hooks/useProduct', () => ({
  useProduct: (product: unknown) => ({ product }),
}));

vi.mock('@salla.sa/twilight-theme-engine/i18n', () => ({
  useTranslation: () => ({ t: (_k: string, fallback?: string) => fallback ?? _k }),
}));

vi.mock('@salla.sa/twilight-theme-engine/api/product', () => ({
  product: {
    queries: {
      detail: (id: string) => ({
        queryKey: ['products', 'detail', id],
        // Never resolves until a test sets the details.
        queryFn: () => (state.details ? Promise.resolve(state.details) : new Promise(() => {})),
      }),
    },
  },
}));

vi.mock('../../../app/components/product/AddToCartForm', () => ({
  AddToCartForm: ({ product }: { product: { name: string } }) => (
    <form data-testid="form">{product.name}</form>
  ),
}));

const preview = {
  id: '42',
  name: 'Linen dress',
  url: 'https://store.test/p42',
  image: { url: 'https://cdn.test/main.jpg' },
};

function renderQuickView(onClose = vi.fn()) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <QuickView preview={preview as never} open onClose={onClose} />
    </QueryClientProvider>
  );
}

beforeEach(() => {
  state.details = null;
});

afterEach(() => cleanup());

describe('QuickView', () => {
  it("shows the card's name and photo at once, and the form once the details arrive", async () => {
    const pending = renderQuickView();
    expect(pending.getByRole('heading', { name: 'Linen dress' })).toBeTruthy();
    expect(pending.container.querySelector('.wj-qv__photo img')?.getAttribute('src')).toBe(
      'https://cdn.test/main.jpg'
    );
    expect(pending.queryByTestId('form')).toBeNull();
    expect(pending.container.querySelector('[aria-busy="true"]')).toBeTruthy();
    cleanup();

    state.details = {
      ...preview,
      name: 'Linen dress (details)',
      brand: { name: 'Atelier' },
      images: [
        { url: 'https://cdn.test/back.jpg' },
        { url: 'https://cdn.test/main.jpg', main: true },
      ],
    };
    const loaded = renderQuickView();
    expect((await loaded.findByTestId('form')).textContent).toBe('Linen dress (details)');
    expect(loaded.container.querySelector('.wj-qv__brand')?.textContent).toBe('Atelier');
  });

  it('switches the photo from its thumbnails, the main one first', async () => {
    state.details = {
      ...preview,
      images: [
        { url: 'https://cdn.test/back.jpg' },
        { url: 'https://cdn.test/main.jpg', main: true },
      ],
    };
    const { findAllByRole, container } = renderQuickView();
    const thumbs = await findAllByRole('button', { name: /^Photo/ });
    expect(thumbs.map((b) => b.getAttribute('aria-label'))).toEqual(['Photo 1', 'Photo 2']);
    expect(thumbs[0].getAttribute('aria-current')).toBe('true');
    expect(container.querySelector('.wj-qv__photo img')?.getAttribute('src')).toBe(
      'https://cdn.test/main.jpg'
    );

    fireEvent.click(thumbs[1]);
    expect(container.querySelector('.wj-qv__photo img')?.getAttribute('src')).toBe(
      'https://cdn.test/back.jpg'
    );
    expect(thumbs[1].getAttribute('aria-current')).toBe('true');
  });

  it('closes from its own button, and links to the full product page', () => {
    const onClose = vi.fn();
    const { getByRole } = renderQuickView(onClose);
    fireEvent.click(getByRole('button', { name: 'Close' }));
    expect(onClose).toHaveBeenCalled();
    expect(getByRole('link', { name: 'View full details' }).getAttribute('href')).toBe(
      'https://store.test/p42'
    );
  });
});

describe('QuickView after an add', () => {
  it('closes once the product is added, for the side cart or the toast to confirm it', () => {
    const listeners = new Map<string, () => void>();
    (window as unknown as { salla: unknown }).salla = {
      event: {
        on: (name: string, fn: () => void) => listeners.set(name, fn),
        off: (name: string) => listeners.delete(name),
      },
    };
    const onClose = vi.fn();
    const { unmount } = renderQuickView(onClose);
    listeners.get('cart::item.added')?.();
    expect(onClose).toHaveBeenCalled();
    unmount();
    expect(listeners.has('cart::item.added')).toBe(false);
    delete (window as unknown as { salla?: unknown }).salla;
  });
});

describe('galleryPhotos', () => {
  it('keeps the photos, main first, and drops videos and 3D models', () => {
    expect(
      galleryPhotos({
        image: { url: 'x' },
        images: [
          { url: 'a.jpg' },
          { url: 'poster.jpg', type: 'video', video_url: 'https://youtu.be/1' },
          { url: 'main.jpg', main: true },
        ],
      }).map((p) => p.url)
    ).toEqual(['main.jpg', 'a.jpg']);
  });

  it("falls back to the card's photo before the details load", () => {
    expect(galleryPhotos({ image: { url: 'card.jpg' } }).map((p) => p.url)).toEqual(['card.jpg']);
    expect(galleryPhotos({ image: { url: '' } })).toEqual([]);
  });
});
