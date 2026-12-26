import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const get = vi.hoisted(() => vi.fn());
vi.mock('./redis', () => ({ redis: { get } }));

import { getMaintenanceEnabled } from './maintenance';

beforeEach(() => {
  get.mockReset();
  vi.spyOn(console, 'warn').mockImplementation(() => {});
});
afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
});

describe('getMaintenanceEnabled', () => {
  it('follows the stored flag', async () => {
    get.mockResolvedValueOnce(true);
    expect(await getMaintenanceEnabled()).toBe(true);
    get.mockResolvedValueOnce(null);
    expect(await getMaintenanceEnabled()).toBe(false);
  });

  it('keeps the site open when Redis fails', async () => {
    get.mockRejectedValueOnce(new Error('fetch failed'));
    expect(await getMaintenanceEnabled()).toBe(false);
  });

  it('does not keep visitors waiting when Redis hangs', async () => {
    vi.useFakeTimers();
    get.mockReturnValueOnce(new Promise(() => {}));
    const result = getMaintenanceEnabled();
    await vi.advanceTimersByTimeAsync(1000);
    expect(await result).toBe(false);
  });
});
