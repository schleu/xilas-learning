import { useCallback, useEffect, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Clock } from "lucide-react";
import { useSearchParams } from "react-router-dom";
import { Badge } from "@/components/ui/badge";
import { useConfirm } from "@/components/ui/confirm-dialog";
import { listConcursoOptions, listConteudosByConcurso } from "@/data/concursos";
import { listActivityAvailability } from "@/data/itens";
import { listMaterias } from "@/data/materias";
import { queryKeys } from "@/data/queryKeys";
import { ActivityLayout } from "@/features/atividades/shared/ActivityLayout";
import { ActivitySummaryScreen } from "@/features/atividades/shared/ActivitySummaryScreen";
import { useFocusMode } from "@/features/atividades/shared/FocusModeContext";
import { getQuestaoOptions } from "@/features/atividades/shared/questaoOptions";
import { LEVEL_LABELS } from "@/features/atividades/shared/scoring";
import { useActivityHotkeys } from "@/features/atividades/shared/useActivityHotkeys";
import { useActivitySession } from "@/features/atividades/shared/useActivitySession";
import { useCountdown } from "@/features/atividades/shared/useCountdown";
import { usePostSessionInvalidation } from "@/features/atividades/shared/usePostSessionInvalidation";
import { ActivityLeaveGuard } from "@/features/atividades/shared/useSafeBlocker";
import { simuladoAdapter } from "@/features/atividades/simulado/simuladoAdapter";
import { SimuladoRunner } from "@/features/atividades/simulado/SimuladoRunner";
import { SimuladoSetupForm } from "@/features/atividades/simulado/SimuladoSetupForm";
import { useFocusGuard } from "@/features/atividades/simulado/useFocusGuard";
import { useAuth } from "@/features/auth/AuthContext";
import { useFocusModeAuto } from "@/hooks/useUserProfile";
import type { AtividadeNivel, Questao, QuizOpcao } from "@/types/database";

const SHORTCUTS = [
  { keys: "A–E / 1–5", label: "Marcar alternativa" },
  { keys: "← / →", label: "Navegar entre questões" },
  { keys: "Esc", label: "Encerrar simulado" },
  { keys: "?", label: "Mostrar atalhos" },
];

function formatTimer(seconds: number): string {
  const mins = Math.floor(seconds / 60);
  const secs = seconds % 60;
  return `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
}

export function SimuladoPage() {
  const [searchParams] = useSearchParams();
  const { user } = useAuth();
  const confirm = useConfirm();
  const { setFocusMode } = useFocusMode();
  const focusModeAuto = useFocusModeAuto();
  const invalidateAfterSave = usePostSessionInvalidation();

  const initialMateria = searchParams.get("materia");
  const [concursoId, setConcursoId] = useState("");
  const [selectedMateriaIds, setSelectedMateriaIds] = useState<string[]>(
    initialMateria ? [initialMateria] : [],
  );
  const [nivel, setNivel] = useState<AtividadeNivel>("iniciante");
  const [qtdPerguntas, setQtdPerguntas] = useState(10);
  const [tempoMinutos, setTempoMinutos] = useState(15);
  const [selectedMap, setSelectedMap] = useState<Record<string, QuizOpcao>>({});
  const [helpOpen, setHelpOpen] = useState(false);

  const session = useActivitySession<Questao, QuizOpcao>(simuladoAdapter, {
    enableOfflineRetry: true,
    onSaved: invalidateAfterSave,
  });

  const { data: concursos = [] } = useQuery({
    queryKey: queryKeys.concursos.options,
    queryFn: listConcursoOptions,
  });

  const { data: materias = [] } = useQuery({
    queryKey: queryKeys.materias.all,
    queryFn: listMaterias,
  });

  const { data: availability = [] } = useQuery({
    queryKey: queryKeys.itens.availabilityDetailed("simulado"),
    queryFn: () => listActivityAvailability("simulado"),
  });

  const handleConcursoChange = async (nextId: string) => {
    setConcursoId(nextId);
    if (!nextId) return;
    const direct = materias
      .filter((m) => m.concurso_id === nextId)
      .map((m) => m.id);
    const conteudos = await listConteudosByConcurso(nextId);
    const linked = conteudos
      .map((c) => c.materia_id)
      .filter((mid): mid is string => Boolean(mid));
    const availableSet = new Set(availability.map((a) => a.materia_id));
    const combined = Array.from(new Set([...direct, ...linked])).filter((id) =>
      availableSet.has(id),
    );
    if (combined.length > 0) setSelectedMateriaIds(combined);
  };

  const handleToggleMateria = (id: string) => {
    setSelectedMateriaIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id],
    );
  };

  const finishWithMotivo = useCallback(
    (motivo: "concluido" | "tempo_esgotado" | "saida_janela" | "abandonado") => {
      void session.actions.finish(motivo);
    },
    [session.actions],
  );

  const countdown = useCountdown({
    initialSeconds: tempoMinutos * 60,
    running: session.phase === "running",
    onExpire: () => finishWithMotivo("tempo_esgotado"),
  });

  useFocusGuard(session.phase === "running", () =>
    finishWithMotivo("saida_janela"),
  );

  useEffect(() => {
    if (session.phase === "running" && focusModeAuto) setFocusMode(true);
    else if (session.phase !== "running") setFocusMode(false);
    return () => setFocusMode(false);
  }, [focusModeAuto, session.phase, setFocusMode]);

  const handleSelectOption = (question: Questao, opt: QuizOpcao) => {
    setSelectedMap((prev) => ({ ...prev, [question.id]: opt }));
    void session.actions.submitAnswer(opt, question);
  };

  const handleRequestExit = async () => {
    const ok = await confirm({
      title: "Encerrar simulado agora?",
      description:
        "Suas respostas marcadas até o momento serão salvas e o simulado será encerrado como abandonado.",
      confirmLabel: "Encerrar",
      variant: "destructive",
    });
    if (ok) finishWithMotivo("abandonado");
  };

  const currentQuestion = session.currentItem;
  const currentOptions = currentQuestion ? getQuestaoOptions(currentQuestion) : [];

  useActivityHotkeys(
    {
      a: () =>
        currentQuestion &&
        currentOptions.some((o) => o.key === "a") &&
        handleSelectOption(currentQuestion, "a"),
      b: () =>
        currentQuestion &&
        currentOptions.some((o) => o.key === "b") &&
        handleSelectOption(currentQuestion, "b"),
      c: () =>
        currentQuestion &&
        currentOptions.some((o) => o.key === "c") &&
        handleSelectOption(currentQuestion, "c"),
      d: () =>
        currentQuestion &&
        currentOptions.some((o) => o.key === "d") &&
        handleSelectOption(currentQuestion, "d"),
      e: () =>
        currentQuestion &&
        currentOptions.some((o) => o.key === "e") &&
        handleSelectOption(currentQuestion, "e"),
      "1": () =>
        currentQuestion &&
        currentOptions[0] &&
        handleSelectOption(currentQuestion, currentOptions[0].key),
      "2": () =>
        currentQuestion &&
        currentOptions[1] &&
        handleSelectOption(currentQuestion, currentOptions[1].key),
      "3": () =>
        currentQuestion &&
        currentOptions[2] &&
        handleSelectOption(currentQuestion, currentOptions[2].key),
      "4": () =>
        currentQuestion &&
        currentOptions[3] &&
        handleSelectOption(currentQuestion, currentOptions[3].key),
      "5": () =>
        currentQuestion &&
        currentOptions[4] &&
        handleSelectOption(currentQuestion, currentOptions[4].key),
      arrowleft: () => session.actions.goPrev(),
      arrowright: () => session.actions.goNext(),
      escape: () => void handleRequestExit(),
      "?": () => setHelpOpen(true),
    },
    { enabled: session.phase === "running" },
  );

  const handleStart = () => {
    setSelectedMap({});
    countdown.reset(tempoMinutos * 60);
    void session.actions.start({
      userId: user?.id ?? "",
      materiaId: selectedMateriaIds[0] ?? "",
      materiaIds: selectedMateriaIds,
      niveis: [nivel],
      pontuacaoModo: "sem_tempo",
      quantidade: qtdPerguntas,
      embaralhar: true,
      origem: "livre",
      extra: { tempoMinutos, concursoId: concursoId || null },
    });
  };

  if (session.phase === "setup" || session.phase === "loading") {
    return (
      <div className="space-y-4">
        <h1 className="text-2xl font-bold tracking-tight">Simulado</h1>
        <SimuladoSetupForm
          concursos={concursos}
          materias={materias}
          availability={availability}
          concursoId={concursoId}
          onConcursoChange={(id) => void handleConcursoChange(id)}
          selectedMateriaIds={selectedMateriaIds}
          onToggleMateria={handleToggleMateria}
          nivel={nivel}
          onNivelChange={setNivel}
          qtdPerguntas={qtdPerguntas}
          onQtdPerguntasChange={setQtdPerguntas}
          tempoMinutos={tempoMinutos}
          onTempoMinutosChange={setTempoMinutos}
          starting={session.phase === "loading"}
          error={session.error}
          onStart={handleStart}
        />
      </div>
    );
  }

  if (session.phase === "summary" && session.summary) {
    return (
      <ActivitySummaryScreen
        activityName="Simulado"
        materiaNome={`${selectedMateriaIds.length} ${
          selectedMateriaIds.length === 1 ? "matéria" : "matérias"
        }`}
        nivel={nivel}
        pontuacaoModo="sem_tempo"
        totalItens={session.summary.totalItens}
        totalAcertos={session.summary.totalAcertos}
        pontuacaoTotal={session.summary.pontuacaoTotal}
        duracaoSegundos={session.summary.duracaoSegundos}
        encerramentoMotivo={session.summary.motivo}
        reviewEntries={session.summary.reviewEntries}
        saveError={session.summary.saveError}
        queuedOffline={session.summary.queuedOffline}
        onRetry={() => {
          setSelectedMap({});
          countdown.reset(tempoMinutos * 60);
          session.actions.restart();
        }}
        onRetryErrors={() => {
          setSelectedMap({});
          countdown.reset(tempoMinutos * 60);
          session.actions.retryErrors();
        }}
        onRetrySave={() => void session.actions.retrySave()}
      />
    );
  }

  return (
    <>
      <ActivityLeaveGuard when={session.phase === "running"} />
      <ActivityLayout
        title="Simulado"
        badges={<Badge variant="secondary">{LEVEL_LABELS[nivel]}</Badge>}
        progressCurrent={session.progress.current}
        progressTotal={session.progress.total}
        timerNode={
          <Badge
            variant={countdown.secondsLeft <= 60 ? "destructive" : "outline"}
            className="gap-1 tabular-nums"
          >
            <Clock className="h-3 w-3" />
            {formatTimer(countdown.secondsLeft)}
          </Badge>
        }
        shortcuts={SHORTCUTS}
        helpOpen={helpOpen}
        onHelpOpenChange={setHelpOpen}
        onRequestExit={() => void handleRequestExit()}
      >
        <SimuladoRunner
          questions={session.items}
          currentIndex={session.currentIndex}
          selectedMap={selectedMap}
          onSelect={handleSelectOption}
          onPrev={session.actions.goPrev}
          onNext={session.actions.goNext}
          onJump={session.actions.goToIndex}
          onFinish={() => finishWithMotivo("concluido")}
        />
      </ActivityLayout>
    </>
  );
}
