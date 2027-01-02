import { useEffect, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { ArrowRight, CheckCircle2, Loader2, Send, XCircle } from "lucide-react";
import { useSearchParams } from "react-router-dom";
import { toast } from "sonner";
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
import { Textarea } from "@/components/ui/textarea";
import { getMateriaById } from "@/data/materias";
import { queryKeys } from "@/data/queryKeys";
import { quizEscritoAdapter } from "@/features/atividades/quiz-escrito/quizEscritoAdapter";
import { ActivityLayout } from "@/features/atividades/shared/ActivityLayout";
import { ActivitySetupCard } from "@/features/atividades/shared/ActivitySetupCard";
import { ActivitySummaryScreen } from "@/features/atividades/shared/ActivitySummaryScreen";
import { useFocusMode } from "@/features/atividades/shared/FocusModeContext";
import { LEVEL_LABELS } from "@/features/atividades/shared/scoring";
import { useActivityHotkeys } from "@/features/atividades/shared/useActivityHotkeys";
import {
  useActivitySession,
  type PriorizacaoModo,
  type RecordedAnswer,
} from "@/features/atividades/shared/useActivitySession";
import { usePostSessionInvalidation } from "@/features/atividades/shared/usePostSessionInvalidation";
import { ActivityLeaveGuard } from "@/features/atividades/shared/useSafeBlocker";
import { useAuth } from "@/features/auth/AuthContext";
import { useLocalStorageState } from "@/hooks/useLocalStorageState";
import { useFocusModeAuto } from "@/hooks/useUserProfile";
import { parseNiveisParam } from "@/lib/activityCatalog";
import type { AtividadeNivel, PontuacaoModo, Questao } from "@/types/database";

const SHORTCUTS = [
  { keys: "Ctrl+Enter", label: "Enviar resposta" },
  { keys: "Esc", label: "Encerrar sessão" },
  { keys: "?", label: "Mostrar atalhos" },
];

export function QuizEscritoPage() {
  const [searchParams] = useSearchParams();
  const { user } = useAuth();
  const confirm = useConfirm();
  const { setFocusMode } = useFocusMode();
  const focusModeAuto = useFocusModeAuto();
  const invalidateAfterSave = usePostSessionInvalidation();

  const [savedSetup, setSavedSetup] = useLocalStorageState<{
    quantidade: number | "todos";
    embaralhar: boolean;
    priorizar: PriorizacaoModo;
  }>("xilas_setup_quiz_escrito", {
    quantidade: 5,
    embaralhar: true,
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
  const [userAnswer, setUserAnswer] = useState("");
  const [evaluating, setEvaluating] = useState(false);
  const [recordedCurrent, setRecordedCurrent] = useState<RecordedAnswer<
    Questao,
    string
  > | null>(null);
  const [helpOpen, setHelpOpen] = useState(false);

  const session = useActivitySession<Questao, string>(quizEscritoAdapter, {
    enableOfflineRetry: true,
    onSaved: invalidateAfterSave,
  });

  const { data: materia } = useQuery({
    queryKey: queryKeys.materias.detail(materiaId),
    enabled: Boolean(materiaId),
    queryFn: () => getMateriaById(materiaId),
  });

  useEffect(() => {
    setUserAnswer("");
    setRecordedCurrent(null);
  }, [session.currentIndex, session.phase]);

  useEffect(() => {
    if (session.phase === "running" && focusModeAuto) setFocusMode(true);
    else if (session.phase !== "running") setFocusMode(false);
    return () => setFocusMode(false);
  }, [focusModeAuto, session.phase, setFocusMode]);

  const handleRequestExit = async () => {
    const ok = await confirm({
      title: "Encerrar sessão agora?",
      description: "Suas respostas já corrigidas serão salvas.",
      confirmLabel: "Encerrar",
      variant: "destructive",
    });
    if (ok) void session.actions.abandon();
  };

  const handleEvaluate = async () => {
    if (!userAnswer.trim() || evaluating || recordedCurrent) return;
    setEvaluating(true);
    try {
      const rec = await session.actions.submitAnswer(userAnswer.trim());
      if (rec) setRecordedCurrent(rec);
    } catch (err) {
      toast.error(
        err instanceof Error
          ? err.message
          : "Erro ao avaliar resposta via Edge Function.",
      );
    } finally {
      setEvaluating(false);
    }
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
      priorizar: savedSetup.priorizar,
      origem: assuntoIds.length === 1 ? "assunto" : "livre",
    });
  };

  if (session.phase === "setup" || session.phase === "loading") {
    return (
      <div className="space-y-4">
        <h1 className="text-2xl font-bold tracking-tight">Quiz Escrito</h1>
        <ActivitySetupCard
          activityType="quiz_escrito"
          title="Configurar Quiz Escrito"
          description="1 pergunta por vez — escreva sua resposta e receba correção automática pela IA."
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
          priorizar={savedSetup.priorizar}
          onPriorizarChange={(v) => setSavedSetup((p) => ({ ...p, priorizar: v }))}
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
    return (
      <ActivitySummaryScreen
        activityName="Quiz Escrito"
        materiaNome={materia?.nome}
        nivel={nivel}
        pontuacaoModo={pontuacaoModo}
        totalItens={session.summary.totalItens}
        totalAcertos={session.summary.totalAcertos}
        pontuacaoTotal={session.summary.pontuacaoTotal}
        duracaoSegundos={session.summary.duracaoSegundos}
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

  const current = session.currentItem;
  if (!current) return null;

  return (
    <>
      <ActivityLeaveGuard when={session.phase === "running"} />
      <ActivityLayout
        title="Quiz Escrito"
        materiaNome={materia?.nome}
        badges={<Badge variant="secondary">{LEVEL_LABELS[current.nivel]}</Badge>}
        progressCurrent={session.progress.current}
        progressTotal={session.progress.total}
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
          <CardContent className="space-y-4">
            <Textarea
              rows={5}
              disabled={Boolean(recordedCurrent) || evaluating}
              placeholder="Escreva sua resposta completa aqui... (Ctrl+Enter para enviar)"
              value={userAnswer}
              onChange={(e) => setUserAnswer(e.target.value)}
              onKeyDown={(e) => {
                if ((e.ctrlKey || e.metaKey) && e.key === "Enter") {
                  e.preventDefault();
                  void handleEvaluate();
                }
              }}
            />

            {recordedCurrent && (
              <div className="space-y-2 rounded-lg border bg-muted/40 p-4 text-sm">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2 font-semibold">
                    {recordedCurrent.acertou ? (
                      <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                    ) : (
                      <XCircle className="h-4 w-4 text-destructive" />
                    )}
                    <span>
                      {recordedCurrent.acertou ? "Correta" : "Precisa melhorar"} (
                      {recordedCurrent.scorePercentual ?? 0}%)
                    </span>
                  </div>
                  <Badge>+{recordedCurrent.pontosGanhos} pts</Badge>
                </div>
                {recordedCurrent.feedback && (
                  <p className="text-muted-foreground">
                    {recordedCurrent.feedback}
                  </p>
                )}
                {current.resposta_esperada && (
                  <div className="rounded-md bg-background p-2.5 text-xs">
                    <strong>Resposta de referência:</strong>{" "}
                    {current.resposta_esperada}
                  </div>
                )}
              </div>
            )}
          </CardContent>
          <CardFooter className="border-t pt-4">
            {!recordedCurrent ? (
              <Button
                className="w-full"
                disabled={!userAnswer.trim() || evaluating}
                onClick={() => void handleEvaluate()}
              >
                {evaluating ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Send className="h-4 w-4" />
                )}
                {evaluating ? "Avaliando resposta..." : "Enviar Resposta"}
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
