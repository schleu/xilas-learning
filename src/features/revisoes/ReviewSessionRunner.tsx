import { useState } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { ActivityLayout } from "@/features/atividades/shared/ActivityLayout";
import { ActivitySummaryScreen } from "@/features/atividades/shared/ActivitySummaryScreen";
import { getQuestaoOptions } from "@/features/atividades/shared/questaoOptions";
import type { useActivitySession } from "@/features/atividades/shared/useActivitySession";
import type { ItemTipo, Questao, QuizOpcao } from "@/types/database";

interface ReviewSessionRunnerProps {
  activeTipo: ItemTipo;
  materiaNome: string;
  quizSession: ReturnType<typeof useActivitySession<Questao, QuizOpcao>>;
  fcSession: ReturnType<typeof useActivitySession<never, boolean>>;
  flSession: ReturnType<typeof useActivitySession<never, boolean>>;
  onDone: () => void;
}

export function ReviewSessionRunner({
  activeTipo,
  materiaNome,
  quizSession,
  fcSession,
  flSession,
  onDone,
}: ReviewSessionRunnerProps) {
  const [selectedOpt, setSelectedOpt] = useState<QuizOpcao | null>(null);
  const [revealed, setRevealed] = useState(false);

  if (activeTipo === "questao") {
    if (quizSession.phase === "summary" && quizSession.summary) {
      return (
        <ActivitySummaryScreen
          activityName="Revisão Espaçada"
          materiaNome={materiaNome}
          nivel="iniciante"
          pontuacaoModo="sem_tempo"
          totalItens={quizSession.summary.totalItens}
          totalAcertos={quizSession.summary.totalAcertos}
          pontuacaoTotal={quizSession.summary.pontuacaoTotal}
          duracaoSegundos={quizSession.summary.duracaoSegundos}
          encerramentoMotivo={quizSession.summary.motivo}
          reviewEntries={quizSession.summary.reviewEntries}
          onRetry={() => {
            quizSession.actions.resetToSetup();
            onDone();
          }}
        />
      );
    }

    const q = quizSession.currentItem;
    if (!q) return null;

    return (
      <ActivityLayout
        title="Revisão Espaçada"
        materiaNome={materiaNome}
        progressCurrent={quizSession.progress.current}
        progressTotal={quizSession.progress.total}
        onRequestExit={() => void quizSession.actions.abandon()}
      >
        <Card>
          <CardHeader>
            <CardTitle className="text-lg">{q.enunciado}</CardTitle>
          </CardHeader>
          <CardContent className="space-y-2">
            {getQuestaoOptions(q).map((opt) => (
              <button
                key={opt.key}
                type="button"
                onClick={() => setSelectedOpt(opt.key)}
                className={`flex w-full items-start gap-3 rounded-lg border p-3 text-left text-sm cursor-pointer ${
                  selectedOpt === opt.key
                    ? "border-primary bg-primary/10"
                    : "hover:bg-accent"
                }`}
              >
                <Badge variant="outline">{opt.label}</Badge>
                <span>{opt.text}</span>
              </button>
            ))}
            <Button
              className="mt-3 w-full"
              disabled={!selectedOpt}
              onClick={async () => {
                if (!selectedOpt) return;
                const rec = await quizSession.actions.submitAnswer(selectedOpt);
                setSelectedOpt(null);
                if (!rec) return;
                if (quizSession.currentIndex + 1 < quizSession.items.length) {
                  quizSession.actions.goNext();
                } else {
                  await quizSession.actions.finish("concluido", {
                    ...quizSession.answersMap,
                    [rec.item.id]: rec,
                  });
                }
              }}
            >
              Confirmar e avançar
            </Button>
          </CardContent>
        </Card>
      </ActivityLayout>
    );
  }

  const isFlash = activeTipo === "flashcard";
  const s = isFlash ? fcSession : flSession;
  if (s.phase === "summary" && s.summary) {
    return (
      <ActivitySummaryScreen
        activityName="Revisão Espaçada"
        materiaNome={materiaNome}
        nivel="iniciante"
        pontuacaoModo="sem_tempo"
        totalItens={s.summary.totalItens}
        totalAcertos={s.summary.totalAcertos}
        pontuacaoTotal={s.summary.pontuacaoTotal}
        duracaoSegundos={s.summary.duracaoSegundos}
        encerramentoMotivo={s.summary.motivo}
        reviewEntries={s.summary.reviewEntries}
        onRetry={() => {
          s.actions.resetToSetup();
          onDone();
        }}
      />
    );
  }

  const item = s.currentItem as
    | { id: string; assunto_titulo?: string; topicos?: string[]; pergunta?: string; resposta?: string }
    | null;
  if (!item) return null;

  const handleCardAnswer = async (acertou: boolean) => {
    const rec = await s.actions.submitAnswer(acertou);
    setRevealed(false);
    if (!rec) return;
    if (s.currentIndex + 1 < s.items.length) {
      s.actions.goNext();
    } else {
      const recItem = rec.item as { id: string };
      await s.actions.finish("concluido", {
        ...s.answersMap,
        [recItem.id]: rec,
      } as never);
    }
  };

  return (
    <ActivityLayout
      title="Revisão Espaçada"
      materiaNome={materiaNome}
      progressCurrent={s.progress.current}
      progressTotal={s.progress.total}
      onRequestExit={() => void s.actions.abandon()}
    >
      <Card>
        <CardHeader>
          <CardTitle className="text-lg">
            {isFlash ? item.assunto_titulo : item.pergunta}
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          {revealed ? (
            <div className="rounded-lg border bg-muted/40 p-4 text-sm">
              {isFlash ? (item.topicos ?? []).join(" • ") : item.resposta}
            </div>
          ) : (
            <Button
              variant="outline"
              className="w-full py-6"
              onClick={() => setRevealed(true)}
            >
              Mostrar resposta
            </Button>
          )}
          <div className="grid grid-cols-2 gap-3">
            <Button
              variant="outline"
              disabled={!revealed}
              onClick={() => void handleCardAnswer(false)}
            >
              Revisar
            </Button>
            <Button
              disabled={!revealed}
              onClick={() => void handleCardAnswer(true)}
            >
              Acertei
            </Button>
          </div>
        </CardContent>
      </Card>
    </ActivityLayout>
  );
}
