// Admin notification fan-out for dossier events (new dossier, auth-diplome
// form submitted). Two channels, both best-effort — neither may ever throw,
// since callers (dossier create, auth-form submit) must not fail the
// candidate's request over a notification problem:
//   1. In-app Notification rows (every active admin allowed to read
//      dossiers — see dossierRecipientIds — regardless of
//      whether they've installed the PWA) — this is what drives the unread
//      badge on the "Dossiers" nav item (see lib/notification-types.ts +
//      lib/useDossiersUnreadCount.ts).
//   2. Web Push (only devices subscribed via components/pwa/PushSetup.tsx,
//      which only offers to subscribe while running the installed PWA).
//      Lazy-configures VAPID the same way cloudinary-client.ts/
//      supabase-storage-client.ts gate on their own required env vars —
//      missing keys just skip this channel, in-app rows are unaffected.
import 'server-only';
import webpush from 'web-push';
import { prisma } from '@/lib/server/prisma';
import { log } from '@/lib/server/observability/log';
import { createNotification } from '@/lib/server/notifications';
import { hasDossierLevel } from '@/lib/server/middleware/require-dossier-permission';

export interface NotifyAdminsInput {
  title: string;
  body: string;
  /** Path to focus/open when the notification is clicked, e.g. "/admin/dossiers". */
  url: string;
  /** Notification.type — see lib/notification-types.ts. Drives per-menu unread badges. */
  type: string;
  /** Deterministic dedup base, WITHOUT the recipient suffix — `:${adminId}` is appended per admin. */
  dedupeKeyBase: string;
  data?: Record<string, unknown>;
}

let _configured = false;

function configureOnce(): boolean {
  if (_configured) return true;
  const publicKey = process.env.VAPID_PUBLIC_KEY ?? '';
  const privateKey = process.env.VAPID_PRIVATE_KEY ?? '';
  const subject = process.env.VAPID_SUBJECT ?? '';
  if (!publicKey || !privateKey || !subject) return false;
  webpush.setVapidDetails(subject, publicKey, privateKey);
  _configured = true;
  return true;
}

// Every notifyAdmins() event is about a dossier and names the candidate, so
// it only goes to active accounts that may read dossiers.
async function dossierRecipientIds(): Promise<string[]> {
  const admins = await prisma.user.findMany({
    where: { role: { in: ['ADMIN', 'SUPERADMIN'] }, status: 'ACTIVE' },
    select: { id: true, role: true, modulePermissions: true },
  });
  return admins
    .filter((a) => hasDossierLevel(a.role, a.modulePermissions, 'dossiers', 'read'))
    .map((a) => a.id);
}

async function createInAppNotifications(
  input: NotifyAdminsInput,
  recipientIds: string[],
): Promise<void> {
  await Promise.all(
    recipientIds.map(async (adminId) => {
      try {
        await createNotification(prisma, {
          userId: adminId,
          type: input.type,
          title: input.title,
          body: input.body,
          ...(input.data ? { data: input.data } : {}),
          dedupeKey: `${input.dedupeKeyBase}:${adminId}`,
        });
      } catch (err) {
        log.warn('notifyAdmins: createNotification failed', {
          adminId,
          err: String(err),
        });
      }
    }),
  );
}

async function sendWebPush(input: NotifyAdminsInput, recipientIds: string[]): Promise<void> {
  if (!configureOnce()) return;

  const subscriptions = await prisma.pushSubscription.findMany({
    where: { userId: { in: recipientIds } },
    select: { id: true, endpoint: true, p256dh: true, auth: true },
  });
  if (subscriptions.length === 0) return;

  const body = JSON.stringify({ title: input.title, body: input.body, url: input.url });
  const staleIds: string[] = [];

  await Promise.all(
    subscriptions.map(async (sub) => {
      try {
        await webpush.sendNotification(
          {
            endpoint: sub.endpoint,
            keys: { p256dh: sub.p256dh, auth: sub.auth },
          },
          body,
        );
      } catch (err) {
        const statusCode = (err as { statusCode?: number }).statusCode;
        if (statusCode === 404 || statusCode === 410) {
          staleIds.push(sub.id);
        } else {
          log.warn('push: send failed', { subscriptionId: sub.id, err: String(err) });
        }
      }
    }),
  );

  if (staleIds.length > 0) {
    await prisma.pushSubscription.deleteMany({ where: { id: { in: staleIds } } });
  }
}

/** Best-effort — never throws. See module doc for the two channels this fans out to. */
export async function notifyAdmins(input: NotifyAdminsInput): Promise<void> {
  const recipientIds = await dossierRecipientIds();
  await createInAppNotifications(input, recipientIds);
  await sendWebPush(input, recipientIds);
}

export interface NotifySuperadminsInput extends NotifyAdminsInput {
  /** Skip this user in the fan-out (e.g. don't notify an actor about their own action). */
  excludeUserId?: string;
}

async function createSuperadminInAppNotifications(input: NotifySuperadminsInput): Promise<void> {
  const superadmins = await prisma.user.findMany({
    where: {
      role: 'SUPERADMIN',
      ...(input.excludeUserId ? { id: { not: input.excludeUserId } } : {}),
    },
    select: { id: true },
  });

  await Promise.all(
    superadmins.map(async (admin) => {
      try {
        await createNotification(prisma, {
          userId: admin.id,
          type: input.type,
          title: input.title,
          body: input.body,
          ...(input.data ? { data: input.data } : {}),
          dedupeKey: `${input.dedupeKeyBase}:${admin.id}`,
        });
      } catch (err) {
        log.warn('notifySuperadmins: createNotification failed', {
          adminId: admin.id,
          err: String(err),
        });
      }
    }),
  );
}

async function sendWebPushToSuperadmins(input: NotifySuperadminsInput): Promise<void> {
  if (!configureOnce()) return;

  const subscriptions = await prisma.pushSubscription.findMany({
    where: {
      user: {
        role: 'SUPERADMIN',
        status: 'ACTIVE',
        ...(input.excludeUserId ? { id: { not: input.excludeUserId } } : {}),
      },
    },
    select: { id: true, endpoint: true, p256dh: true, auth: true },
  });
  if (subscriptions.length === 0) return;

  const body = JSON.stringify({ title: input.title, body: input.body, url: input.url });
  const staleIds: string[] = [];

  await Promise.all(
    subscriptions.map(async (sub) => {
      try {
        await webpush.sendNotification(
          {
            endpoint: sub.endpoint,
            keys: { p256dh: sub.p256dh, auth: sub.auth },
          },
          body,
        );
      } catch (err) {
        const statusCode = (err as { statusCode?: number }).statusCode;
        if (statusCode === 404 || statusCode === 410) {
          staleIds.push(sub.id);
        } else {
          log.warn('push: send failed', { subscriptionId: sub.id, err: String(err) });
        }
      }
    }),
  );

  if (staleIds.length > 0) {
    await prisma.pushSubscription.deleteMany({ where: { id: { in: staleIds } } });
  }
}

/**
 * Best-effort — never throws. SUPERADMIN-only fan-out (vs `notifyAdmins`'s
 * ADMIN+SUPERADMIN) — used for admin login/logout alerts, where only
 * SUPERADMIN should be watching other back-office accounts' activity.
 */
export async function notifySuperadmins(input: NotifySuperadminsInput): Promise<void> {
  await createSuperadminInAppNotifications(input);
  await sendWebPushToSuperadmins(input);
}
