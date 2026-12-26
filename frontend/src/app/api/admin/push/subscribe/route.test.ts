// Dossier notifications carry candidates' names: only back-office accounts may
// register a device, and only for an https endpoint.
import { prismaMock } from '@/test-utils/prisma-mock';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { NextRequest, NextResponse } from 'next/server';

vi.mock('@/lib/server/middleware', () => ({ requireAuth: vi.fn(), requireAdmin: vi.fn() }));
vi.mock('@/lib/server/auth', () => ({ verifyCsrf: vi.fn(() => null) }));

import { requireAdmin, requireAuth } from '@/lib/server/middleware';
import { POST } from './route';

const user = { sub: 'u1', email: 'u1@test.local' };

function makeReq(endpoint = 'https://push.test/device'): NextRequest {
  return new NextRequest('http://test/api/admin/push/subscribe', {
    method: 'POST',
    body: JSON.stringify({ endpoint, keys: { p256dh: 'p', auth: 'a' } }),
  });
}

beforeEach(() => {
  vi.clearAllMocks();
  vi.mocked(requireAuth).mockResolvedValue({ user });
  vi.mocked(requireAdmin).mockResolvedValue({
    user,
    admin: { id: 'u1', email: user.email, role: 'ADMIN' },
  });
});

describe('POST /api/admin/push/subscribe', () => {
  it('refuses an account that is not in the back-office', async () => {
    vi.mocked(requireAdmin).mockResolvedValue(
      NextResponse.json({ error: 'ADMIN_REQUIRED' }, { status: 403 }),
    );
    const res = await POST(makeReq());
    expect(res.status).toBe(403);
    expect(prismaMock.pushSubscription.upsert).not.toHaveBeenCalled();
  });

  it('registers the device of an admin', async () => {
    const res = await POST(makeReq());
    expect(res.status).toBe(200);
    expect(prismaMock.pushSubscription.upsert.mock.calls[0]?.[0]?.create.userId).toBe('u1');
  });

  it('refuses a non-https endpoint', async () => {
    const res = await POST(makeReq('http://127.0.0.1/internal'));
    expect(res.status).toBe(400);
    expect(prismaMock.pushSubscription.upsert).not.toHaveBeenCalled();
  });
});
