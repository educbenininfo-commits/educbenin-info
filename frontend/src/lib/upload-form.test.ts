import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { createDossier, DossierApiError } from './dossiers-public-api';

class FakeXhr {
  static last: FakeXhr;
  upload: { onprogress?: (e: unknown) => void } = {};
  onload?: () => void;
  onerror?: () => void;
  onabort?: () => void;
  status = 0;
  responseText = '';
  open = vi.fn();
  send = vi.fn();
  abort = vi.fn(() => this.onabort?.());
  constructor() {
    FakeXhr.last = this;
  }
  answer(status: number, body: string) {
    this.status = status;
    this.responseText = body;
    this.onload?.();
  }
}

beforeEach(() => {
  vi.useFakeTimers();
  vi.stubGlobal('XMLHttpRequest', FakeXhr);
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe('sending a dossier', () => {
  it('reports real progress, then the reference', async () => {
    const seen: number[] = [];
    const p = createDossier(new FormData(), (v) => seen.push(v));
    FakeXhr.last.upload.onprogress!({ lengthComputable: true, loaded: 50, total: 200 });
    FakeXhr.last.answer(201, '{"reference":"EB-122026-001"}');
    expect(await p).toEqual({ reference: 'EB-122026-001' });
    expect(seen).toEqual([25]);
  });

  it('lets a slow send go on as long as it moves', async () => {
    const p = createDossier(new FormData());
    for (let i = 1; i <= 5; i++) {
      vi.advanceTimersByTime(40_000);
      FakeXhr.last.upload.onprogress!({ lengthComputable: true, loaded: i, total: 5 });
    }
    expect(FakeXhr.last.abort).not.toHaveBeenCalled();
    FakeXhr.last.answer(201, '{"reference":"R"}');
    await p;
  });

  it('stops a send that no longer moves', async () => {
    const p = createDossier(new FormData());
    const check = expect(p).rejects.toMatchObject({ code: 'TIMEOUT' });
    vi.advanceTimersByTime(60_001);
    await check;
  });

  it('keeps the status when the host refuses with a page instead of data', async () => {
    const p = createDossier(new FormData());
    const check = expect(p).rejects.toBeInstanceOf(DossierApiError);
    FakeXhr.last.answer(413, '<html>');
    await check;
    await p.catch((e: DossierApiError) => expect(e.status).toBe(413));
  });
});
