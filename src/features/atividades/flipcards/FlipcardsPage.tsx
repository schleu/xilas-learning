import { useEffect, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Check, Clock, RotateCw, Settings, X } from "lucide-react";
import { useSearchParams } from "react-router-dom";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardFooter,
  CardHeader,
} from "@/components/ui/card";
import { useConfirm } from "@/components/ui/confirm-dialog";
import { Progress } from "@/components/ui/progress";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { getMateriaById } from "@/data/materias";
import { queryKeys } from "@/data/queryKeys";
import { flipcardAdapter } from "@/features/atividades/flipcards/flipcardAdapter";
import { FlipcardConfigTab } from "@/features/atividades/flipcards/FlipcardConfigTab";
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
import { useCountdown } from "@/features/atividades/shared/useCountdown";
import { usePostSessionInvalidation } from "@/features/atividades/shared/usePostSessionInvalidation";
import { ActivityLeaveGuard } from "@/features/atividades/shared/useSafeBlocker";
import { useAuth } from "@/features/auth/AuthContext";
import { useLocalStorageState } from "@/hooks/useLocalStorageState";
import { parseNiveisParam } from "@/lib/activityCatalog";
import type { AtividadeNivel, Flipcard, PontuacaoModo } from "@/types/database";

const SHORTCUTS = [
  { keys: "Espaço", label: "Virar cartão" },
  { keys: "1", label: "Errei" },
  { keys: "2", label: "Acertei" },
  { keys: "→", label: "Virar / avançar" },
  { keys: "Esc", label: "Encerrar sessão" },
  { keys: "?", label: "Mostrar atalhos" },
];

export function FlipcardsPage() {
  const [searchParams] = useSearchParams();
  const { user } = useAuth();
  const confirm = useConfirm();
  const { setFocusMode } = useFocusMode();
  const invalidateAfterSave = usePostSessionInvalidation();

  const [flipConfig, setFlipConfig] = useLocalStorageState<{
    autoFlip: boolean;
    flipSeconds: number;
  }>("xilas_flipcard_config", { autoFlip: true, flipSeconds: 8 });
  const [savedSetup, setSavedSetup] = useLocalStorageState<{
    quantidade: number | "todos";
    embaralhar: boolean;
    priorizar: PriorizacaoModo;
  }>("xilas_setup_flipcard", {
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
  const [flipped, setFlipped] = useState(false);
  const [helpOpen, setHelpOpen] = useState(false);

  const session = useActivitySession<Flipcard, boolean>(flipcardAdapter, {
    enableOfflineRetry: true,
    onSaved: invalidateAfterSave,
  });

  const { data: materia } = useQuery({
    queryKey: queryKeys.materias.detail(materiaId),
    enabled: Boolean(materiaId),
    queryFn: () => getMateriaById(materiaId),
  });

  const countdown = useCountdown({
    initialSeconds: flipConfig.flipSeconds,
    running: session.phase === "running" && flipConfig.autoFlip && !flipped,
    onExpire: () => setFlipped(true),
  });

  useEffect(() => {
    setFlipped(false);
    countdown.reset(flipConfig.flipSeconds);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [session.currentIndex, session.phase, flipConfig.flipSeconds]);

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
      " ": () => setFlipped((v) => !v),
      arrowright: () => {
        if (!flipped) setFlipped(true);
      },
      "1": () => flipped && void handleAnswer(false),
      "2": () => flipped && void handleAnswer(true),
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
      extra: {
        autoFlip: flipConfig.autoFlip,
        flipSeconds: flipConfig.flipSeconds,
      },
    });
  };

  if (session.phase === "setup" || session.phase === "loading") {
    return (
      <div className="space-y-4">
        <h1 className="text-2xl font-bold tracking-tight">Flipcards</h1>
        <Tabs defaultValue="praticar" className="space-y-4">
          <TabsList>
            <TabsTrigger value="praticar">Praticar</TabsTrigger>
            <TabsTrigger value="config">
              <Settings className="mr-1.5 h-3.5 w-3.5" />
              Configuração
            </TabsTrigger>
          </TabsList>
          <TabsContent value="praticar">
            <ActivitySetupCard
              activityType="flipcard"
              title="Configurar Sessão de Flipcards"
              description="Pergunta e resposta com giro automático configurável."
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
          </TabsContent>
          <TabsContent value="config">
            <FlipcardConfigTab
              autoFlip={flipConfig.autoFlip}
              onAutoFlipChange={(v) => setFlipConfig((p) => ({ ...p, autoFlip: v }))}
              flipSeconds={flipConfig.flipSeconds}
              onFlipSecondsChange={(v) => setFlipConfig((p) => ({ ...p, flipSeconds: v }))}
            />
          </TabsContent>
        </Tabs>
      </div>
    );
  }

  if (session.phase === "summary" && session.summary) {
    return (
      <ActivitySummaryScreen
        activityName="Flipcards"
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
        title="Flipcards"
        materiaNome={materia?.nome}
        badges={<Badge variant="secondary">{LEVEL_LABELS[current.nivel]}</Badge>}
        progressCurrent={session.progress.current}
        progressTotal={session.progress.total}
        timerNode={
          flipConfig.autoFlip && !flipped ? (
            <Badge variant="outline" className="gap-1 tabular-nums">
              <Clock className="h-3 w-3" />
              {countdown.secondsLeft}s
            </Badge>
          ) : undefined
        }
        shortcuts={SHORTCUTS}
        showFocusToggle
        helpOpen={helpOpen}
        onHelpOpenChange={setHelpOpen}
        onRequestExit={() => void handleRequestExit()}
      >
        <Card className="flex min-h-[300px] flex-col justify-between">
          <CardHeader className="space-y-2 pb-2">
            <div className="flex items-center justify-between text-xs uppercase tracking-wider text-primary">
              <span>{flipped ? "Resposta (Verso)" : "Pergunta (Frente)"}</span>
              <Button
                type="button"
                variant="ghost"
                size="sm"
                className="h-7 gap-1 text-xs"
                onClick={() => setFlipped((v) => !v)}
              >
                <RotateCw className="h-3.5 w-3.5" />
                Virar
              </Button>
            </div>
            {flipConfig.autoFlip && !flipped && (
              <Progress
                value={(countdown.secondsLeft / Math.max(1, flipConfig.flipSeconds)) * 100}
                className="h-1.5"
              />
            )}
          </CardHeader>
          <CardContent className="flex flex-1 items-center justify-center py-8 text-center">
            <p className="text-lg font-medium leading-relaxed">
              {flipped ? current.resposta : current.pergunta}
            </p>
          </CardContent>
          <CardFooter className="grid grid-cols-2 gap-3 border-t pt-4">
            <Button
              type="button"
              variant="outline"
              disabled={!flipped || session.phase === "saving"}
              onClick={() => void handleAnswer(false)}
            >
              <X className="h-4 w-4" />
              Errei
            </Button>
            <Button
              type="button"
              disabled={!flipped || session.phase === "saving"}
              onClick={() => void handleAnswer(true)}
            >
              <Check className="h-4 w-4" />
              Acertei
            </Button>
          </CardFooter>
        </Card>
      </ActivityLayout>
    </>
  );
}
