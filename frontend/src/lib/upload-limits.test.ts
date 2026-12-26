import { describe, it, expect } from 'vitest';
import { checkPdf, checkTotalSize, formatBytes, MAX_UPLOAD_BYTES } from './upload-limits';

const pdf = (size = 20, head = '%PDF-1.4') =>
  new File([head + 'x'.repeat(Math.max(0, size - head.length))], 'd.pdf', {
    type: 'application/pdf',
  });

describe('upload limits', () => {
  it('stays below the 4.5 MB the host accepts for a whole request', () => {
    expect(MAX_UPLOAD_BYTES).toBeLessThan(4.4 * 1024 * 1024);
  });

  it('accepts a real PDF', async () => {
    expect(await checkPdf(pdf())).toBeNull();
  });

  it('names the size and gives a way out when the PDF is too heavy', async () => {
    const msg = await checkPdf(pdf(MAX_UPLOAD_BYTES + 1));
    expect(msg).toContain('4 Mo');
    expect(msg).toMatch(/compressez/i);
  });

  it('refuses an empty file and a file that only pretends to be a PDF', async () => {
    expect(await checkPdf(new File([], 'd.pdf', { type: 'application/pdf' }))).toMatch(/vide/);
    expect(await checkPdf(pdf(20, 'PK-zip'))).toMatch(/PDF/);
  });

  it('checks several files sent together as one total', () => {
    const half = pdf(MAX_UPLOAD_BYTES / 2 + 10);
    expect(checkTotalSize([half, null])).toBeNull();
    expect(checkTotalSize([half, half])).toMatch(/ensemble/);
  });

  it('writes sizes the French way', () => {
    expect(formatBytes(3.2 * 1024 * 1024)).toBe('3,2 Mo');
    expect(formatBytes(300 * 1024)).toBe('300 Ko');
  });
});
