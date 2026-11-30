import { useEffect, type ReactNode, type Ref } from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { act, render, waitFor, fireEvent } from '@testing-library/react';
import { renderToString } from 'react-dom/server';
import type { Product } from '@salla.sa/twilight-theme-engine/types';
import { resetWishlistStore } from '@salla.sa/twilight-theme-engine/hooks/useWishlist';
import { ProductGallery } from '../../../app/components/product/ProductGallery';

// The merchant settings each test sees. `vi.hoisted` shares them with the hoisted
// `vi.mock` factory; `beforeEach` empties them.
const settings = vi.hoisted<Record<string, unknown>>(() => ({}));

vi.mock('@salla.sa/twilight-theme-engine/providers', () => ({
  useTwilight: () => ({ theme: { settings } }),
}));

vi.mock('@salla.sa/twilight-theme-engine/i18n', () => ({
  useTranslation: () => ({ t: (_k: string, fb?: string) => fb ?? _k }),
}));

// The web component never upgrades in jsdom; report it laid out, as Swiper's afterInit does.
// What the slider mock exposes: its `slideTo` method, and the last `onSlideChange` handler.
const slider = vi.hoisted(() => ({
  slideTo: vi.fn(),
  onSlideChange: undefined as ((event: CustomEvent) => void) | undefined,
}));

vi.mock('@salla.sa/twilight-components-react/slider', () => ({
  // `ref` and `id` reach the element, as the real wrapper forwards them to `<salla-slider>`.
  SallaSlider: ({
    children,
    onAfterInit,
    onSlideChange,
    ref,
    id,
  }: {
    children?: ReactNode;
    onAfterInit?: () => void;
    onSlideChange?: (event: CustomEvent) => void;
    ref?: Ref<HTMLDivElement>;
    id?: string;
  }) => {
    useEffect(() => onAfterInit?.(), [onAfterInit]);
    slider.onSlideChange = onSlideChange;
    const attach = (el: HTMLDivElement | null) => {
      if (el) Object.assign(el, { slideTo: slider.slideTo });
      if (typeof ref === 'function') ref(el);
      else if (ref) (ref as { current: HTMLDivElement | null }).current = el;
    };
    return (
      <div ref={attach} id={id}>
        {children}
      </div>
    );
  },
}));

vi.mock('@salla.sa/twilight-components-react/social-share', () => ({
  SallaSocialShare: () => null,
}));

const product = {
  id: 90173339,
  name: 'Course',
  images: [
    { id: 1, url: 'https://cdn.test/a.webp', video_url: null, video_type: null, type: 'image' },
    {
      id: 2,
      url: 'https://img.youtube.com/vi/Breu1_lrOaY/mqdefault.jpg',
      video_url: 'https://youtu.be/Breu1_lrOaY',
      video_type: 'youtube',
      type: 'video',
    },
    {
      id: 3,
      url: 'https://cdn.test/clip.mp4',
      video_url: 'https://cdn.test/clip.mp4',
      video_type: 'video',
      type: 'video',
    },
  ],
} as unknown as Product;

const slides = (container: HTMLElement) => [
  ...container.querySelectorAll<HTMLAnchorElement>('a[data-fslightbox]'),
];

beforeEach(() => {
  for (const key of Object.keys(settings)) delete settings[key];
  (window as unknown as { salla: unknown }).salla = {
    event: { on: vi.fn(), off: vi.fn() },
    storage: { get: vi.fn(() => []) },
    wishlist: { event: { onAdded: vi.fn(), onRemoved: vi.fn() } },
  };
});

describe('ProductGallery media', () => {
  it('tells fsLightbox which slide is an image, a YouTube video or an uploaded video', () => {
    const { container } = render(<ProductGallery product={product} />);

    expect(slides(container).map((a) => a.dataset.type)).toEqual(['image', 'youtube', 'video']);
    // A video no longer opens its file in a new tab, which downloads an uploaded one.
    expect(slides(container).some((a) => a.target === '_blank')).toBe(false);
  });

  it("opens a video with no type as YouTube, as Twig's gallery does", () => {
    const untyped = {
      ...product,
      images: [{ ...product.images[1], video_type: null }],
    } as unknown as Product;
    const { container } = render(<ProductGallery product={untyped} />);

    expect(slides(container)[0].dataset.type).toBe('youtube');
  });

  it('opens every image and video of the product in one lightbox', async () => {
    const { container } = render(<ProductGallery product={product} />);
    await waitFor(() => expect(window.refreshFsLightbox).toBeTypeOf('function'));

    fireEvent.click(slides(container)[2]);

    await waitFor(() => expect(document.querySelector('.fslightbox-container')).toBeTruthy());
  });
});

describe('ProductGallery image fit', () => {
  // Every slide image and the server-rendered poster.
  const fitClasses = (container: HTMLElement) =>
    [...container.querySelectorAll('img')]
      .filter((img) => img.alt !== '' || img.closest('.product-gallery__poster'))
      .map((img) => [...img.classList].filter((c) => c.startsWith('object-')).join(' '));

  it("contains the images when the merchant never saved the setting, as twilight.json's default", () => {
    const { container } = render(<ProductGallery product={product} />);

    expect(fitClasses(container).length).toBeGreaterThan(0);
    expect(new Set(fitClasses(container))).toEqual(new Set(['object-contain']));
  });

  it.each([
    ['a string', 'cover'],
    ['a dropdown value', [{ value: 'cover' }]],
  ])('covers the images when the setting arrives as %s', (_shape, value) => {
    settings.slider_background_size = value;
    const { container } = render(<ProductGallery product={product} />);

    expect(new Set(fitClasses(container))).toEqual(new Set(['object-cover']));
  });

  it('server-renders the poster contained, without the Image default cover', () => {
    settings.slider_background_size = [{ value: 'contain' }];
    const html = renderToString(<ProductGallery product={product} />);
    const poster = html.match(/product-gallery__poster[^]*?<img[^>]*class="([^"]*)"/)?.[1];

    expect(poster?.split(' ')).toContain('object-contain');
    expect(poster?.split(' ')).not.toContain('object-cover');
  });
});

describe('ProductGallery first image', () => {
  it('server-renders the first image over the slider, ahead of the app JS', () => {
    const html = renderToString(<ProductGallery product={product} />);

    expect(html).toContain('class="product-gallery__poster"');
    expect(html).toMatch(
      /product-gallery__poster[^]*?src="https:\/\/cdn\.test\/a\.webp"[^>]*fetchPriority="high"/
    );
  });

  it('re-inserts the slider it holds a ref to on the next frame, in the same place', async () => {
    const frames: FrameRequestCallback[] = [];
    const raf = vi.spyOn(window, 'requestAnimationFrame').mockImplementation((callback) => {
      frames.push(callback);
      return frames.length;
    });

    try {
      const { container } = render(<ProductGallery product={product} />);
      const slider = container.querySelector(`#details-slider-${product.id}`)!;
      const parent = slider.parentElement!;
      const next = slider.nextSibling;
      const removeChild = vi.spyOn(parent, 'removeChild');
      const insertBefore = vi.spyOn(parent, 'insertBefore');

      act(() => frames.splice(0).forEach((callback) => callback(0)));

      expect(removeChild).toHaveBeenCalledWith(slider);
      expect(insertBefore).toHaveBeenCalledWith(slider, next);
      expect(slider.parentElement).toBe(parent);
      expect(slider.nextSibling).toBe(next);
      // Let the poster's async hide finish inside the test.
      await waitFor(() => expect(container.querySelector('.product-gallery__poster')).toBeNull());
    } finally {
      raf.mockRestore();
    }
  });

  it('drops the copy once the slider is laid out', async () => {
    const { container } = render(<ProductGallery product={product} />);

    await waitFor(() => expect(container.querySelector('.product-gallery__poster')).toBeNull());
  });

  it('renders no copy and sizes for the model when the first item is 3D', () => {
    const model = {
      ...product,
      images: [{ ...product.images[0], three_d_image_url: 'https://cdn.test/a.glb' }],
    } as unknown as Product;

    const html = renderToString(<ProductGallery product={model} />);
    expect(html).not.toContain('product-gallery__poster');
    // Its skeleton reserves the model's height instead of a square.
    expect(html).toContain('product-gallery--model');
  });
});

describe('ProductGallery in the Salla app', () => {
  // legacyGalleryMedia: sent when the SDK has no openGallery or it declines; the video link in `url`.
  const legacyMedia = [
    { url: 'https://cdn.test/a.webp', type: 'image' },
    { url: 'https://youtu.be/Breu1_lrOaY', type: 'video' },
    { url: 'https://cdn.test/clip.mp4', type: 'video' },
  ];
  const dispatch = vi.fn();

  const inApp = (mobile: Record<string, unknown> = {}) => {
    const sdk = (window as unknown as { salla: Record<string, unknown> }).salla;
    sdk.event = { on: vi.fn(), off: vi.fn(), dispatch };
    sdk.mobile = { isEnabled: () => true, openBrowser: vi.fn(), ...mobile };
  };

  beforeEach(() => dispatch.mockClear());

  it('opens the native gallery through salla.mobile.openGallery on the tapped item', () => {
    const openGallery = vi.fn(() => true);
    inApp({ openGallery });
    const model = {
      ...product,
      images: [
        ...product.images,
        { id: 4, url: 'https://cdn.test/poster.jpg', three_d_image_url: 'https://cdn.test/a.glb' },
      ],
    } as unknown as Product;
    const { container } = render(<ProductGallery product={model} />);

    expect(fireEvent.click(slides(container)[1])).toBe(false);
    expect(openGallery).toHaveBeenLastCalledWith(model.images, model.images[1]);

    fireEvent.click(container.querySelector('model-viewer')!);
    expect(openGallery).toHaveBeenLastCalledWith(model.images, model.images[3]);
    expect(dispatch).not.toHaveBeenCalledWith('mobile::gallery.open', expect.anything());
  });

  it('sends the legacy payload when openGallery declines inside the app', () => {
    const openGallery = vi.fn(() => false);
    inApp({ openGallery });
    const { container } = render(<ProductGallery product={product} />);

    expect(fireEvent.click(slides(container)[1])).toBe(false);
    expect(openGallery).toHaveBeenCalledWith(product.images, product.images[1]);
    expect(dispatch).toHaveBeenCalledWith('mobile::gallery.open', { images: legacyMedia });
  });

  it('sends the legacy payload when the SDK has no openGallery', () => {
    inApp();
    const { container } = render(<ProductGallery product={product} />);

    expect(fireEvent.click(slides(container)[1])).toBe(false);
    expect(dispatch).toHaveBeenCalledWith('mobile::gallery.open', { images: legacyMedia });
  });
});

describe('ProductGallery wishlist button', () => {
  const heart = (container: HTMLElement) =>
    container.querySelector('.product-gallery__bar-btn.btn--wishlist');

  it('tells screen readers whether the product is saved, through the pressed state', async () => {
    resetWishlistStore();
    const { container, unmount } = render(<ProductGallery product={product} />);
    await waitFor(() => expect(heart(container)?.getAttribute('aria-pressed')).toBe('false'));
    unmount();

    resetWishlistStore();
    (window as unknown as { salla: { storage: { get: () => number[] } } }).salla.storage.get = () => [
      product.id as number,
    ];
    const saved = render(<ProductGallery product={product} />);
    await waitFor(() => expect(heart(saved.container)?.getAttribute('aria-pressed')).toBe('true'));
  });

  describe('thumbnail column (lg+)', () => {
    it('lists every photo beside the slider, the first one current', () => {
      const { container, getAllByRole } = render(<ProductGallery product={product} />);
      const stage = container.querySelector('.product-gallery__stage')!;
      expect(stage.firstElementChild?.classList.contains('product-gallery__rail')).toBe(true);
      expect(container.querySelector('.product-gallery')?.classList.contains('product-gallery--rail')).toBe(true);
      const thumbs = getAllByRole('button', { name: /^Photo/ });
      expect(thumbs).toHaveLength(product.images!.length);
      expect(thumbs[0].getAttribute('aria-current')).toBe('true');
      // A video thumb shows its cover frame with a play mark.
      expect(thumbs[1].classList.contains('is-video')).toBe(true);
    });

    it('moves the slider to the photo picked, and follows the slider', () => {
      slider.slideTo.mockClear();
      const { getAllByRole } = render(<ProductGallery product={product} />);
      const thumbs = getAllByRole('button', { name: /^Photo/ });
      fireEvent.click(thumbs[1]);
      expect(slider.slideTo).toHaveBeenCalledWith(1);

      act(() => slider.onSlideChange?.(new CustomEvent('slideChange', { detail: { activeIndex: 1 } })));
      expect(thumbs[1].getAttribute('aria-current')).toBe('true');
      expect(thumbs[0].getAttribute('aria-current')).toBeNull();
    });

    it('has no column for a single photo', () => {
      const single = { ...product, images: [product.images![0]] } as Product;
      const { container } = render(<ProductGallery product={single} />);
      expect(container.querySelector('.product-gallery__rail')).toBeNull();
      expect(container.querySelector('.product-gallery--rail')).toBeNull();
    });
  });
});
