// Runs the real public/sw.js in a sandbox: public pages must come from the
// network first (a returning visitor used to see the previous price), and a
// maintenance page must never be kept on the device.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import vm from 'node:vm';
import { describe, it, expect, vi } from 'vitest';

function load(network: () => Promise<Response>, cached: Record<string, string>) {
  const handlers: Record<string, (e: unknown) => void> = {};
  const store = new Map(Object.entries(cached).map(([k, v]) => [k, new Response(v)]));
  const cache = {
    match: async (k: string) => store.get(k)?.clone(),
    put: async (k: string, r: Response) => void store.set(k, r),
    keys: async () => [],
    delete: async (k: string) => store.delete(k),
  };
  const self = {
    location: { origin: 'https://site.test' },
    addEventListener: (n: string, h: (e: unknown) => void) => (handlers[n] = h),
  };
  vm.runInNewContext(readFileSync(join(process.cwd(), 'public/sw.js'), 'utf8'), {
    self,
    caches: { open: async () => cache, keys: async () => [] },
    fetch: vi.fn(network),
    URL,
    Response,
    Set,
    setTimeout,
    clearTimeout,
  });
  return async (path: string) => {
    let out: Promise<Response> | undefined;
    const waits: Promise<unknown>[] = [];
    handlers.fetch!({
      request: {
        method: 'GET',
        url: `https://site.test${path}`,
        mode: 'navigate',
        headers: new Headers(),
      },
      respondWith: (p: Promise<Response>) => (out = p),
      waitUntil: (p: Promise<unknown>) => waits.push(p),
    });
    const text = await (await out!).text();
    await Promise.all(waits);
    return { text, store };
  };
}
const html = (body: string, headers: Record<string, string> = {}) => {
  const r = new Response(body, { headers: { 'content-type': 'text/html', ...headers } });
  Object.defineProperty(r, 'type', { value: 'basic' });
  return r;
};
const KEY = 'https://site.test/fss/des';

describe('service worker pages', () => {
  it('shows the fresh public page, not the stored one', async () => {
    const visit = load(async () => html('61 000'), { [KEY]: '50 000' });
    expect((await visit('/fss/des')).text).toBe('61 000');
  });
  it('falls back to the stored page offline', async () => {
    const visit = load(async () => Promise.reject(new Error('offline')), { [KEY]: '50 000' });
    expect((await visit('/fss/des')).text).toBe('50 000');
  });
  it('never stores the maintenance page', async () => {
    const visit = load(async () => html('Maintenance', { 'x-eb-maintenance': '1' }), {});
    expect((await visit('/fss/des')).store.has(KEY)).toBe(false);
  });
  it('keeps the instant opening of the back-office', async () => {
    const visit = load(async () => html('new'), { 'https://site.test/admin/dossiers': 'stored' });
    expect((await visit('/admin/dossiers')).text).toBe('stored');
  });
});
