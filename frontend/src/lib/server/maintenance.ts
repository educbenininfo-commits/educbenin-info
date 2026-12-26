// Site-wide "mode maintenance" flag — toggled by a SUPERADMIN from the
// Tableau de bord, read on every public-page request by middleware.ts.
//
// Stored in Upstash Redis (already wired, HTTP-based so it's readable from
// Edge middleware) rather than Postgres, since this is a hot flag read on
// every request and Edge middleware deliberately avoids Prisma (see
// middleware.ts's own comment). Falls back to an in-memory value when Redis
// isn't configured (e.g. local dev without Upstash creds) — fine for local
// testing since middleware.ts never enforces maintenance mode outside
// NODE_ENV=production anyway.
import 'server-only';
import { redis } from './redis';

const REDIS_KEY = 'site:maintenance:enabled';

// Past this, the visitor gets the page rather than a longer wait.
const READ_TIMEOUT_MS = 1000;

let memoryState = false;

export async function getMaintenanceEnabled(): Promise<boolean> {
  if (!redis) return memoryState;
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    const timeout = new Promise<never>((_, reject) => {
      timer = setTimeout(() => reject(new Error('timeout')), READ_TIMEOUT_MS);
    });
    return (await Promise.race([redis.get<boolean>(REDIS_KEY), timeout])) === true;
  } catch (err) {
    // Runs on every public page: a Redis outage must not take the site down.
    console.warn('maintenance flag unreadable, site stays open', String(err));
    return false;
  } finally {
    clearTimeout(timer);
  }
}

export async function setMaintenanceEnabled(enabled: boolean): Promise<void> {
  if (!redis) {
    memoryState = enabled;
    return;
  }
  if (enabled) {
    await redis.set(REDIS_KEY, true);
  } else {
    await redis.del(REDIS_KEY);
  }
}
