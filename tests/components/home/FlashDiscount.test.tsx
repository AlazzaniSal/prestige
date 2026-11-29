import type { ReactNode } from 'react';
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, waitFor, cleanup } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { FlashDiscount } from '../../../app/components/home/FlashDiscount';

const state = vi.hoisted(() => ({
  items: [] as Array<{ id: number; discount_ends?: string | null }>,
  lists: [] as unknown[],
  sliders: [] as unknown[],
}));

vi.mock('@salla.sa/twilight-theme-engine/api/product', () => ({
  product: {
    queries: {
      list: (params: unknown) => {
        state.lists.push(params);
        return { queryKey: ['products', 'list', params], queryFn: async () => ({ items: state.items }) };
      },
    },
  },
}));

vi.mock('@salla.sa/twilight-theme-engine/i18n', () => ({
  useTranslation: () => ({ t: (_k: string, fallback?: string) => fallback ?? _k }),
}));

vi.mock('@salla.sa/twilight-components-react/count-down', () => ({
  SallaCountDown: ({ date, endText }: { date: string; endText?: string }) => (
    <salla-count-down data-testid="countdown" date={date} end-text={endText} />
  ),
}));

vi.mock('../../../app/components/home/ProductsSlider', () => ({
  ProductsSlider: ({ data }: { data: unknown }) => {
    state.sliders.push(data);
    return <div data-testid="slider" />;
  },
}));

function renderBlock(data: Record<string, unknown>) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const wrapper = ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={client}>{children}</QueryClientProvider>
  );
  return render(<FlashDiscount data={data} />, { wrapper });
}

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(new Date('2026-11-29T12:00:00+03:00'));
  state.items = [{ id: 1 }, { id: 2 }];
  state.lists = [];
  state.sliders = [];
});

afterEach(() => {
  vi.useRealTimers();
  cleanup();
});

describe('FlashDiscount', () => {
  it("shows the title, the text and a countdown to the merchant's end date", async () => {
    const { container, getByTestId } = renderBlock({
      title: 'Season sale',
      description: 'Up to 50% off',
      end_date: '2026-12-05 23:59',
    });
    expect(container.querySelector('.wj-flash__title')?.textContent).toBe('Season sale');
    expect(container.querySelector('.wj-flash__text')?.textContent).toBe('Up to 50% off');
    expect(container.querySelector('.wj-flash__eyebrow')?.textContent).toBe('Limited time');
    expect(getByTestId('countdown').getAttribute('date')).toBe('2026-12-05 23:59:00');
    expect(getByTestId('countdown').getAttribute('end-text')).toBe('This offer has ended');
    await waitFor(() => expect(getByTestId('slider')).toBeTruthy());
  });

  it('hides once the end date has passed', () => {
    const { container } = renderBlock({ title: 'Old sale', end_date: '2026-11-20' });
    expect(container.innerHTML).toBe('');
  });

  it('hides when there turn out to be no products', async () => {
    state.items = [];
    const { container } = renderBlock({ title: 'Sale' });
    await waitFor(() => expect(container.innerHTML).toBe(''));
  });

  it('shows every product on sale, with a link to the offers page, when none were picked', () => {
    renderBlock({ title: 'Sale' });
    expect(state.lists[0]).toEqual({ source: 'offers', sourceValue: undefined, perPage: 8 });
    expect(state.sliders.at(-1)).toEqual({
      products: { source: 'offers', source_value: null },
      limit: 8,
      display_all_url: '/offers',
    });
  });

  it('shows the picked products, as many as the limit, with no "view all"', () => {
    renderBlock({ products: [{ id: 7 }, { id: 9 }], limit: '4' });
    expect(state.lists[0]).toEqual({ source: 'selected', sourceValue: [7, 9], perPage: 4 });
    expect(state.sliders.at(-1)).toMatchObject({ limit: 4, display_all_url: undefined });
  });

  it("counts down to the products' own discount end when the merchant set no date", async () => {
    state.items = [
      { id: 1, discount_ends: '2026-12-10 23:59:00' },
      { id: 2, discount_ends: '2026-12-03 20:00:00' },
    ];
    const { findByTestId } = renderBlock({ title: 'Sale' });
    expect((await findByTestId('countdown')).getAttribute('date')).toBe('2026-12-03 20:00:00');
  });

  it('shows the products without a countdown when no date is known', async () => {
    const { container, findByTestId } = renderBlock({ title: 'Sale' });
    await findByTestId('slider');
    expect(container.querySelector('salla-count-down')).toBeNull();
    expect(container.querySelector('.wj-flash__timer')).toBeNull();
  });
});
