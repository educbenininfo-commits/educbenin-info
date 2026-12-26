import { beforeEach, describe, expect, it, vi } from 'vitest';
import { clearOffline, readOffline, writeOffline } from './offline-cache';

const store = new Map<string, string>();
beforeEach(() => {
  store.clear();
  vi.stubGlobal('localStorage', {
    get length() {
      return store.size;
    },
    key: (i: number) => [...store.keys()][i] ?? null,
    getItem: (k: string) => store.get(k) ?? null,
    setItem: (k: string, v: string) => void store.set(k, v),
    removeItem: (k: string) => void store.delete(k),
  });
});

describe('offline cache', () => {
  it('gives back what it kept', () => {
    writeOffline('/api/admin/x', { a: 1 });
    expect(readOffline('/api/admin/x')).toEqual({ a: 1 });
  });
  it('drops a copy kept by an older release, whose shape the screens no longer know', () => {
    store.set('eb-offline:/api/admin/dossiers/summary', '{"kpis":{}}');
    expect(readOffline('/api/admin/dossiers/summary')).toBeNull();
    expect(store.size).toBe(0);
  });
  it('erases every copy, of any release, on logout', () => {
    store.set('eb-offline:/api/admin/old', '1');
    store.set('theme', 'dark');
    writeOffline('/api/admin/x', 1);
    clearOffline();
    expect([...store.keys()]).toEqual(['theme']);
  });
});
