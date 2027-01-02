import { useEffect, useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { ArrowRight, CheckCircle2, Clock, XCircle } from "lucide-react";
import { useSearchParams } from "react-router-dom";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { useConfirm } from "@/components/ui/confirm-dialog";
import { getMateriaById } from "@/data/materias";
import { queryKeys } from "@/data/queryKeys";
import { getLastEquivalentSession } from "@/data/sessions";
import { quizAdapter } from "@/features/atividades/quiz/quizAdapter";
import { ActivityLayout } from "@/features/atividades/shared/ActivityLayout";
import { ActivitySetupCard } from "@/features/atividades/shared/ActivitySetupCard";
import { ActivitySummaryScreen } from "@/features/atividades/shared/ActivitySummaryScreen";
import { useFocusMode } from "@/features/atividades/shared/FocusModeContext";
import {
  formatQuestaoOpcao,
  getQuestaoOptions,
} from "@/features/atividades/shared/questaoOptions";
import {
  calculateAccuracyRate,
  calculateItemPoints,
  LEVEL_LABELS,
} from "@/features/atividades/shared/scoring";
import { useActivityHotkeys } from "@/features/atividades/shared/useActivityHotkeys";
import {
  useActivitySession,
  type PriorizacaoModo,
} from "@/features/atividades/shared/useActivitySession";
import { usePostSessionInvalidation } from "@/features/atividades/shared/usePostSessionInvalidation";
import { ActivityLeaveGuard } from "@/features/atividades/shared/useSafeBlocker";
import { useStopwatch } from "@/features/atividades/shared/useStopwatch";
import { useAuth } from "@/features/auth/AuthContext";
import { useLocalStorageState } from "@/hooks/useLocalStorageState";
import { useFocusModeAuto } from "@/hooks/useUserProfile";
import { parseNiveisParam } from "@/lib/activityCatalog";
import { shuffle } from "@/lib/shuffle";
import type { AtividadeNivel, PontuacaoModo, Questao, QuizOpcao } from "@/types/database";

const SHORTCUTS = [
  { keys: "A–E / 1–5", label: "Selecionar alternativa" },
  { keys: "Enter", label: "Confirmar / próxima pergunta" },
  { keys: "Esc", label: "Encerrar sessão" },
  { keys: "?", label: "Mostrar atalhos" },
];

export function QuizPage() {
  const [searchParams] = useSearchParams();
  const { user } = useAuth();
  const confirm = useConfirm();
  const { setFocusMode } = useFocusMode();
  const focusModeAuto = useFocusModeAuto();
  const invalidateAfterSave = usePostSessionInvalidation();

  const [savedSetup, setSavedSetup] = useLocalStorageState<{
    quantidade: number | "todos";
    embaralhar: boolean;
    embaralharAlternativas: boolean;
    priorizar: PriorizacaoModo;
  }>("xilas_setup_quiz", {
    quantidade: 10,
    embaralhar: true,
    embaralharAlternativas: false,
    priorizar: "nenhum",
  });

  const initialNiveis = parseNiveisParam(
    searchParams.get("niveis") ?? searchParams.get("nivel"),
  );
  const [materiaId, setMateriaId] = useState(searchParams.get("materia") ?? "");
  const [nivel, setNivel] = useState<AtividadeNivel>(initialNiveis[0]!);
  const [niveis, setNiveis] = useState<AtividadeNivel[]>(initialNiveis);
  const [assuntoIds, setAssuntoIds] = useState<string[]>(
    searchParams.get("assunto") ? [searchParams.get("assunto")!] : [],
  );
  const [pontuacaoModo, setPontuacaoModo] =
    useState<PontuacaoModo>("sem_tempo");
  const [selected, setSelected] = useState<QuizOpcao | null>(null);
  const [confirmed, setConfirmed] = useState(false);
  const [lastPoints, setLastPoints] = useState(0);
  const [helpOpen, setHelpOpen] = useState(false);

  const session = useActivitySession<Questao, QuizOpcao>(quizAdapter, {
    enableOfflineRetry: true,
    onSaved: invalidateAfterSave,
  });

  const { data: materia } = useQuery({
    queryKey: queryKeys.materias.detail(materiaId),
    enabled: Boolean(materiaId),
    queryFn: () => getMateriaById(materiaId),
  });

  const { data: prevSession } = useQuery({
    queryKey: queryKeys.sessions.lastEquivalent("quiz", materiaId),
    enabled: Boolean(user?.id && materiaId && session.phase === "summary"),
    queryFn: () =>
      getLastEquivalentSession(
        user!.id,
        "quiz",
        materiaId,
        session.summary?.sessionId,
      ),
  });

  const stopwatch = useStopwatch(
    session.phase === "running" && !confirmed && pontuacaoModo === "com_tempo",
  );

  useEffect(() => {
    setSelected(null);
    setConfirmed(false);
    stopwatch.reset();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [session.currentIndex, session.phase]);

  useEffect(() => {
    if (session.phase === "running" && focusModeAuto) {
      setFocusMode(true);
    } else if (session.phase !== "running") {
      setFocusMode(false);
    }
    return () => setFocusMode(false);
  }, [focusModeAuto, session.phase, setFocusMode]);

  const current = session.currentItem;

  const renderedOptions = useMemo(() => {
    if (!current) return [];
    const base = getQuestaoOptions(current);
    if (
      savedSetup.embaralharAlternativas &&
      current.tipo === "multipla_escolha"
    ) {
      return shuffle(base);
    }
    return base;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [current?.id, savedSetup.embaralharAlternativas]);

  const handleRequestExit = async () => {
    const ok = await confirm({
      title: "Encerrar sessão agora?",
      description: "Suas respostas até aqui serão salvas.",
      confirmLabel: "Encerrar",
      variant: "destructive",
    });
    if (ok) void session.actions.abandon();
  };

  const handleConfirm = async () => {
    if (!selected || confirmed || !current) return;
    const recorded = await session.actions.submitAnswer(selected);
    if (!recorded) return;
    setLastPoints(recorded.pontosGanhos);
    setConfirmed(true);
  };

  const handleNext = async () => {
    if (session.currentIndex + 1 < session.items.length) {
      session.actions.goNext();
    } else {
      await session.actions.finish("concluido");
    }
  };

  useActivityHotkeys(
    {
      a: () => !confirmed && renderedOptions.some((o) => o.key === "a") && setSelected("a"),
      b: () => !confirmed && renderedOptions.some((o) => o.key === "b") && setSelected("b"),
      c: () => !confirmed && renderedOptions.some((o) => o.key === "c") && setSelected("c"),
      d: () => !confirmed && renderedOptions.some((o) => o.key === "d") && setSelected("d"),
      e: () => !confirmed && renderedOptions.some((o) => o.key === "e") && setSelected("e"),
      "1": () => !confirmed && renderedOptions[0] && setSelected(renderedOptions[0].key),
      "2": () => !confirmed && renderedOptions[1] && setSelected(renderedOptions[1].key),
      "3": () => !confirmed && renderedOptions[2] && setSelected(renderedOptions[2].key),
      "4": () => !confirmed && renderedOptions[3] && setSelected(renderedOptions[3].key),
      "5": () => !confirmed && renderedOptions[4] && setSelected(renderedOptions[4].key),
      enter: () => {
        if (!confirmed && selected) void handleConfirm();
        else if (confirmed) void handleNext();
      },
      escape: () => void handleRequestExit(),
      "?": () => setHelpOpen(true),
    },
    { enabled: session.phase === "running" },
  );

  const handleStart = () => {
    void session.actions.start({
      userId: user?.id ?? "",
      materiaId,
      niveis,
      assuntoIds,
      pontuacaoModo,
      quantidade: savedSetup.quantidade,
      embaralhar: savedSetup.embaralhar,
      embaralharAlternativas: savedSetup.embaralharAlternativas,
      priorizar: savedSetup.priorizar,
      origem: assuntoIds.length === 1 ? "assunto" : "livre",
    });
  };

  if (session.phase === "setup" || session.phase === "loading") {
    return (
      <div className="space-y-4">
        <h1 className="text-2xl font-bold tracking-tight">Quiz</h1>
        <ActivitySetupCard
          activityType="quiz"
          title="Configurar Quiz"
          description="1 pergunta por vez de múltipla escolha (4 ou 5 opções) ou Certo/Errado, com pontuação por nível."
          materiaId={materiaId}
          onMateriaChange={setMateriaId}
          nivel={nivel}
          onNivelChange={setNivel}
          niveis={niveis}
          onNiveisChange={setNiveis}
          assuntoIds={assuntoIds}
          onAssuntoIdsChange={setAssuntoIds}
          quantidade={savedSetup.quantidade}
          onQuantidadeChange={(q) => setSavedSetup((p) => ({ ...p, quantidade: q }))}
          embaralhar={savedSetup.embaralhar}
          onEmbaralharChange={(v) => setSavedSetup((p) => ({ ...p, embaralhar: v }))}
          embaralharAlternativas={savedSetup.embaralharAlternativas}
          onEmbaralharAlternativasChange={(v) =>
            setSavedSetup((p) => ({ ...p, embaralharAlternativas: v }))
          }
          priorizar={savedSetup.priorizar}
          onPriorizarChange={(v) => setSavedSetup((p) => ({ ...p, priorizar: v }))}
          showShuffleAlternatives
          pontuacaoModo={pontuacaoModo}
          onPontuacaoModoChange={setPontuacaoModo}
          onStart={handleStart}
          starting={session.phase === "loading"}
          error={session.error}
        />
      </div>
    );
  }

  if (session.phase === "summary" && session.summary) {
    const prevRate = prevSession
      ? calculateAccuracyRate(prevSession.total_acertos, prevSession.total_itens)
      : null;
    return (
      <ActivitySummaryScreen
        activityName="Quiz"
        materiaNome={materia?.nome}
        nivel={nivel}
        pontuacaoModo={pontuacaoModo}
        totalItens={session.summary.totalItens}
        totalAcertos={session.summary.totalAcertos}
        pontuacaoTotal={session.summary.pontuacaoTotal}
        duracaoSegundos={session.summary.duracaoSegundos}
        previousAccuracyRate={prevRate}
        encerramentoMotivo={session.summary.motivo}
        reviewEntries={session.summary.reviewEntries}
        saveError={session.summary.saveError}
        queuedOffline={session.summary.queuedOffline}
        onRetry={session.actions.restart}
        onRetryErrors={session.actions.retryErrors}
        onRetrySave={() => void session.actions.retrySave()}
      />
    );
  }

  if (!current) return null;

  const livePoints = calculateItemPoints({
    atividadeTipo: "quiz",
    nivel: current.nivel,
    modo: pontuacaoModo,
    acertou: true,
    tempoGastoMs: stopwatch.elapsedMs,
  });

  return (
    <>
      <ActivityLeaveGuard when={session.phase === "running"} />
      <ActivityLayout
        title="Quiz"
        materiaNome={materia?.nome}
        badges={<Badge variant="secondary">{LEVEL_LABELS[current.nivel]}</Badge>}
        progressCurrent={session.progress.current}
        progressTotal={session.progress.total}
        timerNode={
          pontuacaoModo === "com_tempo" ? (
            <Badge variant="outline" className="gap-1 tabular-nums">
              <Clock className="h-3 w-3" />
              {Math.floor(stopwatch.elapsedMs / 1000)}s • {livePoints} pts
            </Badge>
          ) : undefined
        }
        shortcuts={SHORTCUTS}
        helpOpen={helpOpen}
        onHelpOpenChange={setHelpOpen}
        onRequestExit={() => void handleRequestExit()}
      >
        <Card>
          <CardHeader>
            <CardTitle className="text-lg leading-relaxed">
              {current.enunciado}
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-2.5">
            {renderedOptions.map((opt, idx) => {
              const isSelected = selected === opt.key;
              const isCorrect = current.gabarito_opcao === opt.key;
              let style = "border hover:bg-accent";
              if (!confirmed && isSelected) style = "border-primary bg-primary/10";
              else if (confirmed && isCorrect)
                style = "border-emerald-500 bg-emerald-500/10";
              else if (confirmed && isSelected && !isCorrect)
                style = "border-destructive bg-destructive/10";

              return (
                <button
                  key={opt.key}
                  type="button"
                  disabled={confirmed}
                  onClick={() => setSelected(opt.key)}
                  className={`flex w-full items-start gap-3 rounded-lg p-3 text-left text-sm transition-colors cursor-pointer disabled:cursor-default ${style}`}
                >
                  <Badge
                    variant={isSelected ? "default" : "outline"}
                    className="mt-0.5 uppercase"
                  >
                    {savedSetup.embaralharAlternativas ? idx + 1 : opt.label}
                  </Badge>
                  <span className="flex-1">{opt.text}</span>
                </button>
              );
            })}

            {confirmed && (
              <div className="mt-4 space-y-1 rounded-lg border bg-muted/40 p-3 text-sm">
                <div className="flex items-center gap-2 font-semibold">
                  {selected === current.gabarito_opcao ? (
                    <>
                      <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                      <span className="text-emerald-600">
                        Resposta correta! (+{lastPoints} pts)
                      </span>
                    </>
                  ) : (
                    <>
                      <XCircle className="h-4 w-4 text-destructive" />
                      <span className="text-destructive">
                        Incorreta. Gabarito:{" "}
                        {formatQuestaoOpcao(current, current.gabarito_opcao)}
                      </span>
                    </>
                  )}
                </div>
                {current.explicacao && (
                  <p className="text-xs text-muted-foreground">
                    {current.explicacao}
                  </p>
                )}
              </div>
            )}
          </CardContent>
          <CardFooter className="border-t pt-4">
            {!confirmed ? (
              <Button
                className="w-full"
                disabled={!selected}
                onClick={() => void handleConfirm()}
              >
                Confirmar Resposta
              </Button>
            ) : (
              <Button className="w-full" onClick={() => void handleNext()}>
                {session.currentIndex + 1 < session.items.length
                  ? "Próxima Pergunta"
                  : "Ver Tela de Encerramento"}
                <ArrowRight className="h-4 w-4" />
              </Button>
            )}
          </CardFooter>
        </Card>
      </ActivityLayout>
    </>
  );
}
