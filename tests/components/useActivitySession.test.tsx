import { act, renderHook } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import {
  useActivitySession,
  type ActivityAdapter,
  type SessionConfig,
} from "@/features/atividades/shared/useActivitySession";
import type { AtividadeNivel } from "@/types/database";

interface FakeItem {
  id: string;
  nivel: AtividadeNivel;
  pergunta: string;
  correta: string;
}

const FAKE_ITEMS: FakeItem[] = [
  { id: "q1", nivel: "iniciante", pergunta: "P1", correta: "a" },
  { id: "q2", nivel: "especialista", pergunta: "P2", correta: "b" },
];

const BASE_CONFIG: SessionConfig = {
  userId: "user-1",
  materiaId: "mat-1",
  niveis: ["iniciante", "especialista"],
  pontuacaoModo: "sem_tempo",
  embaralhar: false,
};

function createAdapter(items: FakeItem[] = FAKE_ITEMS): ActivityAdapter<FakeItem, string> {
  return {
    tipo: "quiz",
    itemTipo: "questao",
    loadItems: async () => items,
    evaluate: async (item, answer) => ({
      acertou: answer === item.correta,
      respostaUsuario: answer,
    }),
    toReviewEntry: (item, _answer, evaluated, pontosGanhos) => ({
      itemId: item.id,
      titulo: item.pergunta,
      respostaUsuario: evaluated.respostaUsuario,
      gabarito: item.correta,
      acertou: evaluated.acertou,
      pontosGanhos,
    }),
  };
}

describe("useActivitySession", () => {
  it("percorre setup -> running -> summary e calcula pontos por nivel de cada item", async () => {
    const saveSession = vi.fn().mockResolvedValue("sess-123");
    const adapter = createAdapter();
    const { result } = renderHook(() =>
      useActivitySession(adapter, { saveSession }),
    );

    expect(result.current.phase).toBe("setup");

    await act(async () => {
      await result.current.actions.start(BASE_CONFIG);
    });
    expect(result.current.phase).toBe("running");
    expect(result.current.currentItem?.id).toBe("q1");

    await act(async () => {
      await result.current.actions.submitAnswer("a"); // iniciante acerto = 100
    });
    act(() => {
      result.current.actions.goNext();
    });
    await act(async () => {
      await result.current.actions.submitAnswer("b"); // especialista acerto = 300
    });
    await act(async () => {
      await result.current.actions.finish("concluido");
    });

    expect(result.current.phase).toBe("summary");
    expect(result.current.summary?.sessionId).toBe("sess-123");
    expect(result.current.summary?.totalAcertos).toBe(2);
    expect(result.current.summary?.pontuacaoTotal).toBe(400);
    expect(saveSession).toHaveBeenCalledTimes(1);
  });

  it("abandon grava encerramento_motivo='abandonado' e retryErrors filtra apenas os errados", async () => {
    const saveSession = vi.fn().mockResolvedValue("sess-1");
    const adapter = createAdapter();
    const { result } = renderHook(() =>
      useActivitySession(adapter, { saveSession }),
    );

    await act(async () => {
      await result.current.actions.start(BASE_CONFIG);
    });
    await act(async () => {
      await result.current.actions.submitAnswer("a"); // certa
    });
    act(() => {
      result.current.actions.goNext();
    });
    await act(async () => {
      await result.current.actions.submitAnswer("x"); // errada
    });
    await act(async () => {
      await result.current.actions.abandon();
    });

    expect(saveSession).toHaveBeenCalledWith(
      expect.objectContaining({
        encerramento_motivo: "abandonado",
        total_acertos: 1,
        itens_respondidos: 2,
      }),
    );

    act(() => {
      result.current.actions.retryErrors();
    });

    expect(result.current.phase).toBe("running");
    expect(result.current.items).toHaveLength(1);
    expect(result.current.items[0].id).toBe("q2");
  });

  it("exibe erro ao falhar save e permite retrySave com sucesso", async () => {
    const saveSession = vi
      .fn()
      .mockRejectedValueOnce(new Error("Sem conexão"))
      .mockResolvedValueOnce("sess-retry");
    const adapter = createAdapter([FAKE_ITEMS[0]]);
    const { result } = renderHook(() =>
      useActivitySession(adapter, { saveSession }),
    );

    await act(async () => {
      await result.current.actions.start(BASE_CONFIG);
    });
    await act(async () => {
      await result.current.actions.submitAnswer("a");
    });
    await act(async () => {
      await result.current.actions.finish("concluido");
    });

    expect(result.current.phase).toBe("summary");
    expect(result.current.summary?.saveError).toBe("Sem conexão");
    expect(result.current.summary?.sessionId).toBeNull();

    await act(async () => {
      await result.current.actions.retrySave();
    });

    expect(result.current.summary?.saveError).toBeNull();
    expect(result.current.summary?.sessionId).toBe("sess-retry");
    expect(saveSession).toHaveBeenCalledTimes(2);
  });
});
