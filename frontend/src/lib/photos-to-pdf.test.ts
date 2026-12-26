import { describe, it, expect, vi } from 'vitest';
import { fitOnPage, moveItem, pdfUnder, scaleTo } from './photos-to-pdf';

describe('photos to PDF', () => {
  it('shrinks big photos, never enlarges small ones, keeps proportions', () => {
    expect(scaleTo(4000, 3000, 1800)).toEqual({ w: 1800, h: 1350 });
    expect(scaleTo(800, 600, 1800)).toEqual({ w: 800, h: 600 });
  });

  it('turns the page with the photo and keeps the photo whole inside it', () => {
    const land = fitOnPage(1800, 1200);
    expect(land.orientation).toBe('landscape');
    const port = fitOnPage(1200, 1800);
    expect(port.orientation).toBe('portrait');
    for (const [p, w, h] of [
      [land, 297, 210],
      [port, 210, 297],
    ] as const) {
      expect(p.x).toBeGreaterThanOrEqual(0);
      expect(p.x + p.w).toBeLessThanOrEqual(w + 0.01);
      expect(p.y + p.h).toBeLessThanOrEqual(h + 0.01);
    }
  });

  it('lowers the quality only until the PDF fits', async () => {
    const make = vi.fn(async (l: { side: number }) => new Blob(['x'.repeat(l.side)]));
    const out = await pdfUnder(1500, make);
    expect(out?.size).toBeLessThanOrEqual(1500);
    expect(make.mock.calls.length).toBeGreaterThan(1);
  });

  it('gives up honestly when even the lightest version is too heavy', async () => {
    expect(await pdfUnder(10, async () => new Blob(['x'.repeat(50)]))).toBeNull();
  });

  it('reorders pages without losing any', () => {
    expect(moveItem(['a', 'b', 'c'], 2, -1)).toEqual(['a', 'c', 'b']);
    expect(moveItem(['a', 'b'], 0, -1)).toEqual(['a', 'b']);
  });
});
