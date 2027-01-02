import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  enqueuePendingSession,
  flushPendingSessions,
  readPendingSessions,
  removePendingSession,
  saveWithRetry,
} from "@/lib/pendingSessions";
import type { SaveCompletedSessionInput } from "@/lib/sessions";

const BASE_PAYLOAD: SaveCompletedSessionInput = {
  id: "sess-1",
  user_id: "u1",
  materia_id: "m1",
  tipo: "quiz",
  nivel: "iniciante",
  pontuacao_modo: "sem_tempo",
  config: {},
  total_itens: 1,
  itens_respondidos: 1,
  total_acertos: 1,
  pontuacao_total: 100,
  duracao_segundos: 10,
  encerramento_motivo: "concluido",
  answers: [],
};

describe("pendingSessions", () => {
  const store = new Map<string, string>();
  beforeEach(() => {
    store.clear();
    vi.stubGlobal("localStorage", {
      getItem: (k: string) => store.get(k) ?? null,
      setItem: (k: string, v: string) => store.set(k, v),
      removeItem: (k: string) => store.delete(k),
    });
  });

  it("deduplica sessões pendentes por id e permite remoção", () => {
    enqueuePendingSession(BASE_PAYLOAD);
    enqueuePendingSession({ ...BASE_PAYLOAD, total_acertos: 2 });
    expect(readPendingSessions()).toHaveLength(1);
    expect(readPendingSessions()[0]?.total_acertos).toBe(2);

    removePendingSession("sess-1");
    expect(readPendingSessions()).toHaveLength(0);
  });

  it("tenta novamente com retry antes de ter sucesso", async () => {
    const saveFn = vi
      .fn()
      .mockRejectedValueOnce(new Error("offline 1"))
      .mockRejectedValueOnce(new Error("offline 2"))
      .mockResolvedValueOnce("sess-1");
    const sleep = vi.fn().mockResolvedValue(undefined);

    const id = await saveWithRetry(saveFn, BASE_PAYLOAD, {
      retries: 3,
      delaysMs: [10, 20, 40],
      sleep,
    });
    expect(id).toBe("sess-1");
    expect(saveFn).toHaveBeenCalledTimes(3);
    expect(sleep).toHaveBeenCalledTimes(2);
  });

  it("sincroniza fila pendente mantendo itens que ainda falham", async () => {
    enqueuePendingSession(BASE_PAYLOAD);
    enqueuePendingSession({ ...BASE_PAYLOAD, id: "sess-2" });

    const saveFn = vi.fn(async (p: SaveCompletedSessionInput) => {
      if (p.id === "sess-2") throw new Error("ainda offline");
      return p.id!;
    });

    const result = await flushPendingSessions(saveFn);
    expect(result).toEqual({ synced: 1, remaining: 1 });
    expect(readPendingSessions().map((x) => x.id)).toEqual(["sess-2"]);
  });
});
