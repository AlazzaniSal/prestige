import { describe, it, expect } from 'vitest';
import { discountPercent, secondImageUrl } from '../../app/lib/productCard';

describe('discountPercent', () => {
  it('rounds the saving to a whole percentage', () => {
    expect(discountPercent({ is_on_sale: true, sale_price: 188, regular_price: 199 })).toBe(6);
    expect(discountPercent({ is_on_sale: true, sale_price: 75, regular_price: 100 })).toBe(25);
  });

  it('is 0 when the product is not on sale', () => {
    expect(discountPercent({ is_on_sale: false, sale_price: 75, regular_price: 100 })).toBe(0);
    // List responses send `null`, details send `0`, when there is no sale price.
    expect(discountPercent({ is_on_sale: true, sale_price: null, regular_price: 100 })).toBe(0);
    expect(discountPercent({ is_on_sale: true, sale_price: 0, regular_price: 100 })).toBe(0);
  });

  it('is 0 when the "sale" price is not below the regular one', () => {
    expect(discountPercent({ is_on_sale: true, sale_price: 100, regular_price: 100 })).toBe(0);
    expect(discountPercent({ is_on_sale: true, sale_price: 120, regular_price: 100 })).toBe(0);
  });

  it('reads prices the API sends as strings', () => {
    expect(
      discountPercent({ is_on_sale: true, sale_price: '50' as never, regular_price: '200' as never })
    ).toBe(75);
  });
});

describe('secondImageUrl', () => {
  const main = 'https://cdn.salla.sa/abc/c58e19d6-500x500-68OSNmain.jpg';

  it('picks the first gallery photo that is not the main one', () => {
    expect(
      secondImageUrl(
        {
          images: [
            { url: 'https://cdn.salla.sa/abc/68OSNmain.jpg', main: true, type: 'image' },
            { url: 'https://cdn.salla.sa/abc/second.jpg', main: false, type: 'image' },
            { url: 'https://cdn.salla.sa/abc/third.jpg', main: false, type: 'image' },
          ],
        },
        main
      )
    ).toBe('https://cdn.salla.sa/abc/second.jpg');
  });

  it('recognises the main photo under its resized list name even without `main`', () => {
    expect(
      secondImageUrl(
        {
          images: [
            { url: 'https://cdn.salla.sa/abc/68OSNmain.jpg' },
            { url: 'https://cdn.salla.sa/abc/second.jpg' },
          ],
        },
        main
      )
    ).toBe('https://cdn.salla.sa/abc/second.jpg');
  });

  it('skips videos and 3D models', () => {
    expect(
      secondImageUrl(
        {
          images: [
            { url: 'https://cdn.salla.sa/abc/68OSNmain.jpg', main: true },
            { url: 'https://cdn.salla.sa/abc/poster.jpg', type: 'video', video_url: 'https://youtu.be/x' },
            { url: 'https://cdn.salla.sa/abc/clip.jpg', video_url: 'https://cdn.salla.sa/abc/clip.mp4' },
          ],
        },
        main
      )
    ).toBeNull();
  });

  it('is null for a product with one photo or no details', () => {
    expect(secondImageUrl({ images: [{ url: main, main: true }] }, main)).toBeNull();
    expect(secondImageUrl({ images: undefined }, main)).toBeNull();
    expect(secondImageUrl(null, main)).toBeNull();
  });
});
