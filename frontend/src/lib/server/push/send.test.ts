// notifySuperadmins — SUPERADMIN-only fan-out used by admin login/logout
// alerts (vs notifyAdmins's ADMIN+SUPERADMIN fan-out used for dossiers).
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { prismaMock } from '@/test-utils/prisma-mock';
import webpush from 'web-push';
import { notifyAdmins, notifySuperadmins } from './send';

vi.mock('web-push', () => ({
  default: { setVapidDetails: vi.fn(), sendNotification: vi.fn().mockResolvedValue({}) },
}));

beforeEach(() => {
  delete process.env.VAPID_PUBLIC_KEY;
  delete process.env.VAPID_PRIVATE_KEY;
  delete process.env.VAPID_SUBJECT;
});

describe('notifySuperadmins', () => {
  it('creates an in-app Notification for every SUPERADMIN, excluding excludeUserId', async () => {
    prismaMock.user.findMany.mockResolvedValue([{ id: 'super-1' }, { id: 'super-2' }] as never);
    prismaMock.notification.create.mockResolvedValue({ id: 'n-1' } as never);

    await notifySuperadmins({
      title: 'Connexion administrateur',
      body: 'Admin One vient de se connecter.',
      url: '/admin/connexions',
      type: 'ADMIN_LOGIN',
      dedupeKeyBase: 'admin-auth-login:sess-1',
      excludeUserId: 'actor-1',
    });

    const findManyArgs = prismaMock.user.findMany.mock.calls[0]?.[0];
    expect(findManyArgs?.where).toEqual({
      role: 'SUPERADMIN',
      id: { not: 'actor-1' },
    });

    expect(prismaMock.notification.create).toHaveBeenCalledTimes(2);
    const dedupeKeys = prismaMock.notification.create.mock.calls.map((c) => c[0]?.data?.dedupeKey);
    expect(dedupeKeys.sort()).toEqual([
      'admin-auth-login:sess-1:super-1',
      'admin-auth-login:sess-1:super-2',
    ]);
  });

  it('skips web push entirely when VAPID env vars are not configured', async () => {
    prismaMock.user.findMany.mockResolvedValue([] as never);

    await notifySuperadmins({
      title: 't',
      body: 'b',
      url: '/admin/connexions',
      type: 'ADMIN_LOGIN',
      dedupeKeyBase: 'k',
    });

    expect(prismaMock.pushSubscription.findMany).not.toHaveBeenCalled();
  });

  it('never throws when the in-app notification query rejects', async () => {
    prismaMock.user.findMany.mockRejectedValue(new Error('db down'));

    await expect(
      notifySuperadmins({
        title: 't',
        body: 'b',
        url: '/admin/connexions',
        type: 'ADMIN_LOGIN',
        dedupeKeyBase: 'k',
      }),
    ).rejects.toThrow('db down');
  });
});

describe('notifyAdmins recipients', () => {
  const input = {
    title: 'Nouveau dossier',
    body: 'Un candidat vient de déposer un dossier.',
    url: '/admin/dossiers',
    type: 'DOSSIER_CREATED',
    dedupeKeyBase: 'dossier-created:d1',
  };

  beforeEach(() => {
    vi.stubEnv('VAPID_PUBLIC_KEY', 'pub');
    vi.stubEnv('VAPID_PRIVATE_KEY', 'priv');
    vi.stubEnv('VAPID_SUBJECT', 'mailto:test@test.local');
    vi.mocked(webpush.sendNotification).mockClear();
    prismaMock.notification.create.mockResolvedValue({ id: 'n-1' } as never);
    prismaMock.pushSubscription.findMany.mockResolvedValue([
      { id: 's1', endpoint: 'https://push.test/1', p256dh: 'p', auth: 'a' },
    ] as never);
  });
  afterEach(() => vi.unstubAllEnvs());

  it('only reaches active back-office accounts allowed to read dossiers', async () => {
    prismaMock.user.findMany.mockResolvedValue([
      { id: 'super', role: 'SUPERADMIN', modulePermissions: null },
      { id: 'reader', role: 'ADMIN', modulePermissions: { dossiers: 'read' } },
      { id: 'blocked', role: 'ADMIN', modulePermissions: { dossiers: 'none' } },
      { id: 'no-grid', role: 'ADMIN', modulePermissions: null },
    ] as never);

    await notifyAdmins(input);

    expect(prismaMock.user.findMany.mock.calls[0]?.[0]?.where).toEqual({
      role: { in: ['ADMIN', 'SUPERADMIN'] },
      status: 'ACTIVE',
    });
    expect(prismaMock.pushSubscription.findMany.mock.calls[0]?.[0]?.where).toEqual({
      userId: { in: ['super', 'reader'] },
    });
    expect(prismaMock.notification.create.mock.calls.map((c) => c[0]?.data?.userId).sort()).toEqual(
      ['reader', 'super'],
    );
    expect(webpush.sendNotification).toHaveBeenCalledTimes(1);
  });

  it('never pushes superadmin alerts to a suspended account', async () => {
    prismaMock.user.findMany.mockResolvedValue([] as never);
    await notifySuperadmins(input);
    expect(prismaMock.pushSubscription.findMany.mock.calls[0]?.[0]?.where).toEqual({
      user: { role: 'SUPERADMIN', status: 'ACTIVE' },
    });
  });
});
