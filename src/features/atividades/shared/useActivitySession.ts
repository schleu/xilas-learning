import { useCallback, useMemo, useRef, useState } from "react";
import { saveCompletedSession } from "@/data/sessions";
import {
  enqueuePendingSession,
  removePendingSession,
  saveWithRetry,
} from "@/lib/pendingSessions";
import { shuffle } from "@/lib/shuffle";
import type { SessaoEncerramentoMotivo } from "@/types/database";
import type {
  ActivityAdapter,
  ActivitySessionPhase,
  ActivitySessionSummary,
  RecordedAnswer,
  SessionConfig,
  SessionItemBase,
} from "./activitySessionTypes";
import { calculateItemPoints } from "./scoring";
import { buildSessionPayloadAndDraft } from "./sessionPayload";

export type {
  ActivityAdapter,
  ActivitySessionPhase,
  ActivitySessionSummary,
  EvaluatedAnswer,
  PriorizacaoModo,
  RecordedAnswer,
  ReviewEntry,
  SessionConfig,
  SessionItemBase,
} from "./activitySessionTypes";

export function useActivitySession<TItem extends SessionItemBase, TAnswer>(
  adapter: ActivityAdapter<TItem, TAnswer>,
  options: {
    saveSession?: typeof saveCompletedSession;
    rng?: () => number;
    enableOfflineRetry?: boolean;
    onSaved?: (sessionId: string) => void;
  } = {},
) {
  const saveFn = options.saveSession ?? saveCompletedSession;
  const enableOfflineRetry = options.enableOfflineRetry ?? false;
  const [phase, setPhase] = useState<ActivitySessionPhase>("setup");
  const [config, setConfig] = useState<SessionConfig | null>(null);
  const [items, setItems] = useState<TItem[]>([]);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [answersMap, setAnswersMap] = useState<
    Record<string, RecordedAnswer<TItem, TAnswer>>
  >({});
  const [error, setError] = useState<string | null>(null);
  const [summary, setSummary] = useState<ActivitySessionSummary | null>(null);

  const sessionStartedAtRef = useRef<number>(0);
  const itemStartedAtRef = useRef<number>(0);
  const lastSavePayloadRef = useRef<Parameters<typeof saveCompletedSession>[0] | null>(null);
  const lastSummaryDraftRef = useRef<ActivitySessionSummary | null>(null);
  const finishingRef = useRef(false);

  const beginWithItems = useCallback(
    (nextConfig: SessionConfig, loadedItems: TItem[]) => {
      setConfig(nextConfig);
      setItems(loadedItems);
      setCurrentIndex(0);
      setAnswersMap({});
      setSummary(null);
      setError(null);
      sessionStartedAtRef.current = Date.now();
      itemStartedAtRef.current = Date.now();
      lastSavePayloadRef.current = null;
      lastSummaryDraftRef.current = null;
      finishingRef.current = false;
      setPhase("running");
    },
    [],
  );

  const start = useCallback(
    async (nextConfig: SessionConfig) => {
      setPhase("loading");
      setError(null);
      try {
        let loaded = await adapter.loadItems(nextConfig);
        if (nextConfig.embaralhar) {
          loaded = shuffle(loaded, options.rng);
        }
        if (typeof nextConfig.quantidade === "number" && nextConfig.quantidade > 0) {
          loaded = loaded.slice(0, nextConfig.quantidade);
        }
        if (loaded.length === 0) {
          setError("Nenhum item disponível para os filtros selecionados.");
          setPhase("setup");
          return;
        }
        beginWithItems(nextConfig, loaded);
      } catch (err) {
        setError(
          err instanceof Error
            ? err.message
            : "Não foi possível carregar os itens da atividade.",
        );
        setPhase("setup");
      }
    },
    [adapter, beginWithItems, options.rng],
  );

  const currentItem = items[currentIndex] ?? null;

  const submitAnswer = useCallback(
    async (rawAnswer: TAnswer, itemOverride?: TItem) => {
      const target = itemOverride ?? items[currentIndex];
      if (!target || !config) return null;

      const tempoGastoMs = Math.max(0, Date.now() - itemStartedAtRef.current);
      const evaluated = await adapter.evaluate(target, rawAnswer);

      const pontosGanhos = calculateItemPoints({
        nivel: target.nivel,
        modo: config.pontuacaoModo,
        acertou: evaluated.acertou,
        atividadeTipo: adapter.tipo,
        tempoGastoMs,
        referenceSeconds: config.referenceSeconds,
        writtenScorePercentual: evaluated.scorePercentual ?? undefined,
      });

      const recorded: RecordedAnswer<TItem, TAnswer> = {
        item: target,
        rawAnswer,
        respostaUsuario: evaluated.respostaUsuario,
        acertou: evaluated.acertou,
        scorePercentual: evaluated.scorePercentual ?? null,
        feedback: evaluated.feedback ?? null,
        tempoGastoMs,
        pontosGanhos,
        ordem: items.findIndex((i) => i.id === target.id) + 1,
      };

      setAnswersMap((prev) => ({ ...prev, [target.id]: recorded }));
      return recorded;
    },
    [adapter, config, currentIndex, items],
  );

  const goNext = useCallback(() => {
    setCurrentIndex((prev) => {
      const next = Math.min(items.length - 1, prev + 1);
      if (next !== prev) itemStartedAtRef.current = Date.now();
      return next;
    });
  }, [items.length]);

  const goPrev = useCallback(() => {
    setCurrentIndex((prev) => {
      const next = Math.max(0, prev - 1);
      if (next !== prev) itemStartedAtRef.current = Date.now();
      return next;
    });
  }, []);

  const goToIndex = useCallback(
    (idx: number) => {
      const clamped = Math.max(0, Math.min(items.length - 1, idx));
      setCurrentIndex((prev) => {
        if (clamped !== prev) itemStartedAtRef.current = Date.now();
        return clamped;
      });
    },
    [items.length],
  );

  const persistSummary = useCallback(
    async (
      payload: Parameters<typeof saveCompletedSession>[0],
      draft: ActivitySessionSummary,
      onSavedCb?: (sessionId: string) => void,
    ) => {
      setPhase("saving");
      lastSavePayloadRef.current = payload;
      lastSummaryDraftRef.current = draft;
      try {
        const sessionId = enableOfflineRetry
          ? await saveWithRetry(saveFn, payload, {
              retries: 3,
              delaysMs: [1000, 2000, 4000],
            })
          : await saveFn(payload);
        if (payload.id) removePendingSession(payload.id);
        setSummary({
          ...draft,
          sessionId,
          saveError: null,
          queuedOffline: false,
        });
        onSavedCb?.(sessionId);
        options.onSaved?.(sessionId);
      } catch (err) {
        const message =
          err instanceof Error ? err.message : "Não foi possível salvar a sessão.";
        let queued = false;
        if (enableOfflineRetry) {
          enqueuePendingSession(payload);
          queued = true;
        }
        setSummary({
          ...draft,
          sessionId: null,
          saveError: message,
          queuedOffline: queued,
        });
      } finally {
        setPhase("summary");
        finishingRef.current = false;
      }
    },
    [enableOfflineRetry, options, saveFn],
  );

  const finish = useCallback(
    async (
      motivo: SessaoEncerramentoMotivo = "concluido",
      answersOverride?: Record<string, RecordedAnswer<TItem, TAnswer>>,
    ) => {
      if (!config || finishingRef.current) return;
      finishingRef.current = true;
      const { payload, draft } = buildSessionPayloadAndDraft({
        adapter,
        config,
        items,
        answersMap: answersOverride ?? answersMap,
        motivo,
        startedAtMs: sessionStartedAtRef.current,
      });
      await persistSummary(payload, draft, config.onSaved);
    },
    [adapter, answersMap, config, items, persistSummary],
  );

  const abandon = useCallback(async () => {
    await finish("abandonado");
  }, [finish]);

  const retrySave = useCallback(async () => {
    if (!lastSavePayloadRef.current || !lastSummaryDraftRef.current) return;
    await persistSummary(
      lastSavePayloadRef.current,
      lastSummaryDraftRef.current,
      config?.onSaved,
    );
  }, [config?.onSaved, persistSummary]);

  const restart = useCallback(() => {
    if (!config) {
      setPhase("setup");
      return;
    }
    const nextItems = config.embaralhar ? shuffle(items, options.rng) : items;
    beginWithItems(config, nextItems);
  }, [beginWithItems, config, items, options.rng]);

  const retryErrors = useCallback(() => {
    if (!config) return;
    const wrongItems = items.filter((item) => {
      const rec = answersMap[item.id];
      return rec && !rec.acertou;
    });
    if (wrongItems.length === 0) return;
    beginWithItems({ ...config, origem: "refazer_erros" }, wrongItems);
  }, [answersMap, beginWithItems, config, items]);

  const resetToSetup = useCallback(() => {
    setPhase("setup");
    setError(null);
    setSummary(null);
    finishingRef.current = false;
  }, []);

  const answers = useMemo(() => Object.values(answersMap), [answersMap]);

  const progress = useMemo(
    () => ({
      current: items.length > 0 ? currentIndex + 1 : 0,
      total: items.length,
      answered: answers.length,
      percentage:
        items.length > 0 ? Math.round((answers.length / items.length) * 100) : 0,
    }),
    [answers.length, currentIndex, items.length],
  );

  return {
    phase,
    config,
    items,
    currentIndex,
    currentItem,
    answers,
    answersMap,
    progress,
    error,
    summary,
    actions: {
      start,
      submitAnswer,
      goNext,
      goPrev,
      goToIndex,
      finish,
      abandon,
      restart,
      retryErrors,
      retrySave,
      resetToSetup,
    },
  };
}
