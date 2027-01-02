import type { SaveCompletedSessionInput } from "@/lib/sessions";

export const PENDING_SESSIONS_STORAGE_KEY = "xilas_pending_sessions";

export function readPendingSessions(): SaveCompletedSessionInput[] {
  try {
    const raw = localStorage.getItem(PENDING_SESSIONS_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as SaveCompletedSessionInput[]) : [];
  } catch {
    return [];
  }
}

export function writePendingSessions(
  sessions: SaveCompletedSessionInput[],
): void {
  try {
    if (sessions.length === 0) {
      localStorage.removeItem(PENDING_SESSIONS_STORAGE_KEY);
    } else {
      localStorage.setItem(
        PENDING_SESSIONS_STORAGE_KEY,
        JSON.stringify(sessions),
      );
    }
  } catch {
    // ignore storage quota errors
  }
}

export function enqueuePendingSession(
  payload: SaveCompletedSessionInput,
): SaveCompletedSessionInput {
  const withId: SaveCompletedSessionInput = {
    ...payload,
    id: payload.id ?? crypto.randomUUID(),
    encerrada_em: payload.encerrada_em ?? new Date().toISOString(),
  };
  const current = readPendingSessions();
  const exists = current.some((s) => s.id === withId.id);
  const next = exists
    ? current.map((s) => (s.id === withId.id ? withId : s))
    : [...current, withId];
  writePendingSessions(next);
  return withId;
}

export function removePendingSession(sessionId: string): void {
  const current = readPendingSessions();
  writePendingSessions(current.filter((s) => s.id !== sessionId));
}

export async function saveWithRetry(
  saveFn: (payload: SaveCompletedSessionInput) => Promise<string>,
  payload: SaveCompletedSessionInput,
  options: {
    retries?: number;
    delaysMs?: number[];
    sleep?: (ms: number) => Promise<void>;
  } = {},
): Promise<string> {
  const retries = options.retries ?? 3;
  const delays = options.delaysMs ?? [1000, 2000, 4000];
  const sleep =
    options.sleep ??
    ((ms: number) => new Promise((resolve) => setTimeout(resolve, ms)));

  let lastError: unknown;
  for (let attempt = 0; attempt <= retries; attempt += 1) {
    try {
      return await saveFn(payload);
    } catch (err) {
      lastError = err;
      if (attempt < retries) {
        const waitMs = delays[attempt] ?? delays[delays.length - 1] ?? 1000;
        await sleep(waitMs);
      }
    }
  }
  throw lastError;
}

export async function flushPendingSessions(
  saveFn: (payload: SaveCompletedSessionInput) => Promise<string>,
): Promise<{ synced: number; remaining: number }> {
  const queue = readPendingSessions();
  if (queue.length === 0) return { synced: 0, remaining: 0 };

  let synced = 0;
  const remaining: SaveCompletedSessionInput[] = [];

  for (const item of queue) {
    try {
      await saveFn(item);
      synced += 1;
    } catch {
      remaining.push(item);
    }
  }

  writePendingSessions(remaining);
  return { synced, remaining: remaining.length };
}
