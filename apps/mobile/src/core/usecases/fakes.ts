import { vi } from "vitest";
import type { SyncPullData } from "@anekasnack/contracts";
import type { LoginResult, User } from "@anekasnack/types";
import { PermanentDispatchError } from "../errors";
import type {
  AuthApiPort,
  ClockPort,
  IdPort,
  OutboxPort,
  SessionStatePort,
  SyncCachePort,
  SyncTransportPort,
  TokenStoragePort,
} from "../ports";
import type { OutboxEntry, SessionStatus } from "../types";

/** Adapter palsu untuk test usecase — tanpa SQLite, HTTP, maupun RN. */

export function makeEntry(over: Partial<OutboxEntry> = {}): OutboxEntry {
  return {
    clientId: "C1",
    entity: "ACTIVITY",
    endpoint: "/api/activities",
    method: "POST",
    idempotencyKey: "K1",
    payload: JSON.stringify({ total: 10_000 }),
    status: "pending",
    attempts: 0,
    lastError: null,
    createdAt: "2026-07-29T01:00:00.000Z",
    updatedAt: "2026-07-29T01:00:00.000Z",
    ...over,
  };
}

/** Outbox in-memory; `rows` diekspos agar test bisa memeriksa state akhir. */
export function fakeOutbox(seed: OutboxEntry[] = []) {
  const rows = new Map(seed.map((e) => [e.clientId, e]));
  const port: OutboxPort & { rows: Map<string, OutboxEntry> } = {
    rows,
    listAll: () => [...rows.values()],
    enqueue: (entry) => {
      rows.set(entry.clientId, entry);
    },
    update: (entry) => {
      rows.set(entry.clientId, entry);
    },
  };
  return port;
}

/** Transport sukses; `sent` merekam urutan pengiriman. */
export function fakeTransport() {
  const sent: OutboxEntry[] = [];
  const port: SyncTransportPort & { sent: OutboxEntry[] } = {
    sent,
    dispatch: vi.fn(async (entry: OutboxEntry) => {
      sent.push(entry);
    }),
  };
  return port;
}

/** Transport yang selalu gagal dengan pesan tertentu. */
export function failingTransport(message = "network down") {
  const port: SyncTransportPort = {
    dispatch: vi.fn(async () => {
      throw new Error(message);
    }),
  };
  return port;
}

/** Transport yang gagal PERMANEN — mis. payload outbox tak bisa dibaca. */
export function permanentlyFailingTransport(message = "payload rusak") {
  const port: SyncTransportPort = {
    dispatch: vi.fn(async () => {
      throw new PermanentDispatchError(message);
    }),
  };
  return port;
}

/** Gagal hanya untuk clientId tertentu — untuk menguji isolasi kegagalan. */
export function partialTransport(failFor: string[]) {
  const sent: OutboxEntry[] = [];
  const port: SyncTransportPort & { sent: OutboxEntry[] } = {
    sent,
    dispatch: vi.fn(async (entry: OutboxEntry) => {
      if (failFor.includes(entry.clientId)) throw new Error(`gagal ${entry.clientId}`);
      sent.push(entry);
    }),
  };
  return port;
}

export function frozenClock(iso = "2026-07-29T12:00:00.000Z", tz = "Asia/Jakarta"): ClockPort {
  return {
    now: () => new Date(iso),
    // Zona BEKU pula, bukan zona mesin: dokumen membawa `createdTz` dari klien, dan test
    // yang membaca `Intl` akan lulus di laptop WIB lalu gagal di CI yang berjalan UTC.
    timeZone: () => tz,
  };
}

/** Id berurutan & deterministik: ID1, ID2, … */
export function seqId(): IdPort {
  let n = 0;
  return {
    uuid: () => {
      n += 1;
      return `ID${n}`;
    },
  };
}

/* ── Sync pull ─────────────────────────────────────────────────────────── */

/** Payload pull minimal; koleksi kosong kecuali yang di-override test. */
export function makePullData(over: Partial<SyncPullData> = {}): SyncPullData {
  return {
    syncedAt: "2026-07-30T00:00:00.000Z",
    products: [],
    outletsAssigned: [],
    outletProductPrices: [],
    activeTrip: null,
    outstandingInvoices: [],
    receivables: [],
    ...over,
  } as SyncPullData;
}

/**
 * Cache in-memory yang MEREKAM URUTAN pemanggilan (`calls`) — itulah yang membuat
 * invarian "syncedAt ditulis terakhir" bisa diasersi.
 */
export function fakeSyncCache(syncedAt: string | null = null) {
  const calls: string[] = [];
  let current = syncedAt;
  const rec =
    (name: string) =>
    (...args: unknown[]) => {
      calls.push(name);
      if (name === "setSyncedAt") current = args[0] as string;
    };

  const port: SyncCachePort & { calls: string[]; syncedAt: () => string | null } = {
    calls,
    syncedAt: () => current,
    getSyncedAt: () => current,
    upsertProducts: rec("upsertProducts"),
    upsertOutlets: rec("upsertOutlets"),
    upsertPrices: rec("upsertPrices"),
    setActiveTrip: rec("setActiveTrip"),
    upsertInvoices: rec("upsertInvoices"),
    upsertReceivables: rec("upsertReceivables"),
    setSyncedAt: rec("setSyncedAt"),
  };
  return port;
}

export function fakePullTransport(data: SyncPullData) {
  const fetchDelta = vi.fn(async () => data);
  return { fetchDelta } satisfies SyncPullTransportPortLike;
}

type SyncPullTransportPortLike = { fetchDelta: (since: string | null) => Promise<SyncPullData> };

/* ── Sesi ──────────────────────────────────────────────────────────────── */

export function makeUser(over: Partial<User> = {}): User {
  return { id: "U1", fullName: "Sales Satu", email: "sales@anekasnack.com", ...over } as User;
}

/** Storage token in-memory. */
export function fakeTokenStorage(initial: { access?: string; refresh?: string } = {}) {
  const store: { access: string | null; refresh: string | null; userId: string | null } = {
    access: initial.access ?? null,
    refresh: initial.refresh ?? null,
    userId: null,
  };
  const port: TokenStoragePort & { store: typeof store; cleared: () => boolean } = {
    store,
    cleared: () => store.access === null && store.refresh === null,
    getAccessToken: async () => store.access,
    getRefreshToken: async () => store.refresh,
    saveTokens: async (a, r) => {
      if (a) store.access = a;
      if (r) store.refresh = r;
    },
    saveUserId: async (id) => {
      store.userId = id;
    },
    clearAll: async () => {
      store.access = null;
      store.refresh = null;
      store.userId = null;
    },
  };
  return port;
}

/** State sesi in-memory. */
export function fakeSessionState() {
  const seen: { user: User | null; status: SessionStatus | null; resets: number } = {
    user: null,
    status: null,
    resets: 0,
  };
  const port: SessionStatePort & { seen: typeof seen } = {
    seen,
    setUser: (u) => {
      seen.user = u;
      seen.status = u ? "authenticated" : "unauthenticated";
    },
    setStatus: (s) => {
      seen.status = s;
    },
    resetAll: () => {
      seen.resets += 1;
    },
  };
  return port;
}

/** Auth API palsu; tiap method bisa dibuat gagal lewat `over`. */
export function fakeAuthApi(over: Partial<AuthApiPort> = {}) {
  const base: AuthApiPort = {
    login: vi.fn(
      async () =>
        ({
          accessToken: "AT1",
          refreshToken: "RT1",
          user: makeUser(),
        }) as LoginResult,
    ),
    refresh: vi.fn(async () => ({ accessToken: "AT2", refreshToken: "RT2" })),
    me: vi.fn(async () => makeUser()),
    logout: vi.fn(async () => {}),
  };
  return { ...base, ...over };
}
