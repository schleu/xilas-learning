import { useEffect, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Check, Eye, RotateCcw } from "lucide-react";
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
import {
  flashcardAdapter,
  type FlashcardSessionItem,
} from "@/features/atividades/flashcards/flashcardAdapter";
import { ActivityLayout } from "@/features/atividades/shared/ActivityLayout";
import { ActivitySetupCard } from "@/features/atividades/shared/ActivitySetupCard";
import { ActivitySummaryScreen } from "@/features/atividades/shared/ActivitySummaryScreen";
import { useFocusMode } from "@/features/atividades/shared/FocusModeContext";
import { LEVEL_LABELS } from "@/features/atividades/shared/scoring";
import { useActivityHotkeys } from "@/features/atividades/shared/useActivityHotkeys";
import {
  useActivitySession,
  type PriorizacaoModo,
} from "@/features/atividades/shared/useActivitySession";
import { usePostSessionInvalidation } from "@/features/atividades/shared/usePostSessionInvalidation";
import { ActivityLeaveGuard } from "@/features/atividades/shared/useSafeBlocker";
import { useAuth } from "@/features/auth/AuthContext";
import { useLocalStorageState } from "@/hooks/useLocalStorageState";
import { parseNiveisParam } from "@/lib/activityCatalog";
import type { AtividadeNivel, PontuacaoModo } from "@/types/database";

const SHORTCUTS = [
  { keys: "Espaço", label: "Revelar tópicos" },
  { keys: "1", label: "Preciso revisar" },
  { keys: "2", label: "Dominei / Acertei" },
  { keys: "Esc", label: "Encerrar sessão" },
  { keys: "?", label: "Mostrar atalhos" },
];

export function FlashcardsPage() {
  const [searchParams] = useSearchParams();
  const { user } = useAuth();
  const confirm = useConfirm();
  const { setFocusMode } = useFocusMode();
  const invalidateAfterSave = usePostSessionInvalidation();

  const [savedSetup, setSavedSetup] = useLocalStorageState<{
    quantidade: number | "todos";
    embaralhar: boolean;
    priorizar: PriorizacaoModo;
  }>("xilas_setup_flashcard", {
    quantidade: 10,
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
  const [revealed, setRevealed] = useState(false);
  const [helpOpen, setHelpOpen] = useState(false);

  const session = useActivitySession<FlashcardSessionItem, boolean>(
    flashcardAdapter,
    { enableOfflineRetry: true, onSaved: invalidateAfterSave },
  );

  const { data: materia } = useQuery({
    queryKey: queryKeys.materias.detail(materiaId),
    enabled: Boolean(materiaId),
    queryFn: () => getMateriaById(materiaId),
  });

  useEffect(() => {
    setRevealed(false);
  }, [session.currentIndex, session.phase]);

  useEffect(() => {
    if (session.phase === "summary" || session.phase === "setup") {
      setFocusMode(false);
    }
  }, [session.phase, setFocusMode]);

  const handleRequestExit = async () => {
    const ok = await confirm({
      title: "Encerrar sessão agora?",
      description: "Suas respostas até aqui serão salvas.",
      confirmLabel: "Encerrar",
      variant: "destructive",
    });
    if (ok) void session.actions.abandon();
  };

  const handleAnswer = async (acertou: boolean) => {
    const recorded = await session.actions.submitAnswer(acertou);
    if (!recorded) return;
    if (session.currentIndex + 1 < session.items.length) {
      session.actions.goNext();
    } else {
      const nextMap = { ...session.answersMap, [recorded.item.id]: recorded };
      await session.actions.finish("concluido", nextMap);
    }
  };

  useActivityHotkeys(
    {
      " ": () => setRevealed(true),
      "1": () => revealed && void handleAnswer(false),
      "2": () => revealed && void handleAnswer(true),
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
        <h1 className="text-2xl font-bold tracking-tight">Flashcards</h1>
        <ActivitySetupCard
          activityType="flashcard"
          title="Configurar Sessão de Flashcards"
          description="Revise assuntos por tópicos em poucas palavras."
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
        activityName="Flashcards"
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
        title="Flashcards"
        materiaNome={materia?.nome}
        badges={<Badge variant="secondary">{LEVEL_LABELS[current.nivel]}</Badge>}
        progressCurrent={session.progress.current}
        progressTotal={session.progress.total}
        shortcuts={SHORTCUTS}
        showFocusToggle
        helpOpen={helpOpen}
        onHelpOpenChange={setHelpOpen}
        onRequestExit={() => void handleRequestExit()}
      >
        <Card className="flex min-h-[300px] flex-col justify-between">
          <CardHeader>
            <span className="text-xs font-semibold uppercase tracking-wider text-primary">
              Assunto
            </span>
            <CardTitle className="text-xl">{current.assunto_titulo}</CardTitle>
          </CardHeader>
          <CardContent>
            {revealed ? (
              <ul className="space-y-2.5">
                {current.topicos.map((topico, idx) => (
                  <li
                    key={idx}
                    className="flex items-center gap-2.5 rounded-lg border bg-muted/40 px-3.5 py-2.5 text-sm font-medium"
                  >
                    <span className="h-2 w-2 rounded-full bg-primary" />
                    {topico}
                  </li>
                ))}
              </ul>
            ) : (
              <Button
                type="button"
                variant="outline"
                className="w-full py-10"
                onClick={() => setRevealed(true)}
              >
                <Eye className="mr-2 h-4 w-4" />
                Revelar tópicos
                <kbd className="ml-2 hidden rounded border bg-muted px-1.5 py-0.5 font-mono text-[10px] sm:inline">
                  Espaço
                </kbd>
              </Button>
            )}
          </CardContent>
          <CardFooter className="grid grid-cols-2 gap-3 border-t pt-4">
            <Button
              type="button"
              variant="outline"
              disabled={!revealed || session.phase === "saving"}
              onClick={() => void handleAnswer(false)}
            >
              <RotateCcw className="h-4 w-4" />
              Preciso Revisar
              <kbd className="ml-1 hidden rounded border bg-muted px-1 font-mono text-[10px] sm:inline">
                1
              </kbd>
            </Button>
            <Button
              type="button"
              disabled={!revealed || session.phase === "saving"}
              onClick={() => void handleAnswer(true)}
            >
              <Check className="h-4 w-4" />
              Dominei / Acertei
              <kbd className="ml-1 hidden rounded border bg-primary-foreground/20 px-1 font-mono text-[10px] sm:inline">
                2
              </kbd>
            </Button>
          </CardFooter>
        </Card>
      </ActivityLayout>
    </>
  );
}
