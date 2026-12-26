// A suspended account must lose access on its very next request, whatever
// valid token it still holds.
import { prismaMock } from '@/test-utils/prisma-mock';
import { mockNextCookies, __cookieStore } from '@/test-utils/mock-cookies';
import { describe, it, expect, beforeEach } from 'vitest';
import { NextResponse } from 'next/server';

mockNextCookies();

import { cookies } from 'next/headers';
import { COOKIE_NAME, createAccessToken } from '../auth';
import { optionalAuth, requireAuth } from './index';

const row = { id: 'u1', email: 'u1@test.local', tokenVersion: 0 };

beforeEach(async () => {
  __cookieStore.clear();
  const token = await createAccessToken({ sub: 'u1', email: row.email, tokenVersion: 0 });
  (await cookies()).set(COOKIE_NAME, token);
});

describe('account status', () => {
  it('requireAuth accepts an ACTIVE account', async () => {
    prismaMock.user.findUnique.mockResolvedValue({ ...row, status: 'ACTIVE' } as never);
    expect(await requireAuth()).toEqual({ user: { sub: 'u1', email: row.email } });
  });

  it('requireAuth refuses a SUSPENDED account with 401', async () => {
    prismaMock.user.findUnique.mockResolvedValue({ ...row, status: 'SUSPENDED' } as never);
    const res = await requireAuth();
    expect(res).toBeInstanceOf(NextResponse);
    expect((res as NextResponse).status).toBe(401);
    expect(prismaMock.user.findUnique.mock.calls[0]?.[0]?.select).toMatchObject({ status: true });
  });

  it('optionalAuth treats a SUSPENDED account as a guest', async () => {
    prismaMock.user.findUnique.mockResolvedValue({ ...row, status: 'SUSPENDED' } as never);
    expect(await optionalAuth()).toBeNull();
    expect(prismaMock.user.findUnique.mock.calls[0]?.[0]?.select).toMatchObject({ status: true });
  });
});
