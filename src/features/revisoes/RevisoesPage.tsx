import { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { CheckCircle2, Play, RefreshCw } from "lucide-react";
import { Link } from "react-router-dom";
import { ListSkeleton } from "@/components/feedback/ListSkeleton";
import { QueryState } from "@/components/feedback/QueryState";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { listMaterias } from "@/data/materias";
import { queryKeys } from "@/data/queryKeys";
import { listDueReviews } from "@/data/revisoes";
import { flashcardAdapter } from "@/features/atividades/flashcards/flashcardAdapter";
import { flipcardAdapter } from "@/features/atividades/flipcards/flipcardAdapter";
import { quizAdapter } from "@/features/atividades/quiz/quizAdapter";
import { useActivitySession } from "@/features/atividades/shared/useActivitySession";
import { usePostSessionInvalidation } from "@/features/atividades/shared/usePostSessionInvalidation";
import { useAuth } from "@/features/auth/AuthContext";
import { ReviewSessionRunner } from "@/features/revisoes/ReviewSessionRunner";
import type { ItemTipo, Questao, QuizOpcao } from "@/types/database";

const MAX_ITEMS_PER_REVIEW = 30;

export function RevisoesPage() {
  const { user } = useAuth();
  const invalidateAfterSave = usePostSessionInvalidation();
  const [activeMateriaNome, setActiveMateriaNome] = useState("");
  const [activeTipo, setActiveTipo] = useState<ItemTipo | null>(null);

  const dueQuery = useQuery({
    queryKey: queryKeys.revisoes.dueByMateria(user?.id),
    enabled: Boolean(user?.id),
    queryFn: () => listDueReviews(user!.id),
  });

  const { data: materias = [] } = useQuery({
    queryKey: queryKeys.materias.all,
    queryFn: listMaterias,
  });

  const quizSession = useActivitySession<Questao, QuizOpcao>(quizAdapter, {
    enableOfflineRetry: true,
    onSaved: invalidateAfterSave,
  });
  const fcSession = useActivitySession(flashcardAdapter, {
    enableOfflineRetry: true,
    onSaved: invalidateAfterSave,
  });
  const flSession = useActivitySession(flipcardAdapter, {
    enableOfflineRetry: true,
    onSaved: invalidateAfterSave,
  });

  const materiaMap = useMemo(
    () => new Map(materias.map((m) => [m.id, m])),
    [materias],
  );

  const grouped = useMemo(() => {
    const map = new Map<
      string,
      {
        materiaId: string;
        nome: string;
        cor: string;
        questoes: string[];
        flashcards: string[];
        flipcards: string[];
      }
    >();

    for (const row of dueQuery.data ?? []) {
      const m = materiaMap.get(row.materia_id);
      const entry = map.get(row.materia_id) ?? {
        materiaId: row.materia_id,
        nome: m?.nome ?? "Matéria",
        cor: m?.cor ?? "#3b82f6",
        questoes: [],
        flashcards: [],
        flipcards: [],
      };
      if (row.item_tipo === "flashcard") entry.flashcards.push(row.item_ref_id);
      else if (row.item_tipo === "flipcard") entry.flipcards.push(row.item_ref_id);
      else entry.questoes.push(row.item_ref_id);
      map.set(row.materia_id, entry);
    }

    return Array.from(map.values());
  }, [dueQuery.data, materiaMap]);

  const startGroupReview = (
    materiaId: string,
    materiaNome: string,
    itemTipo: ItemTipo,
    ids: string[],
  ) => {
    setActiveMateriaNome(materiaNome);
    setActiveTipo(itemTipo);

    const cfg = {
      userId: user?.id ?? "",
      materiaId,
      niveis: ["iniciante" as const],
      pontuacaoModo: "sem_tempo" as const,
      origem: "revisao_srs" as const,
      extra: { itemIds: ids.slice(0, MAX_ITEMS_PER_REVIEW) },
    };

    if (itemTipo === "questao") void quizSession.actions.start(cfg);
    else if (itemTipo === "flashcard") void fcSession.actions.start(cfg);
    else void flSession.actions.start(cfg);
  };

  const runnerActive =
    (activeTipo === "questao" && quizSession.phase !== "setup") ||
    (activeTipo === "flashcard" && fcSession.phase !== "setup") ||
    (activeTipo === "flipcard" && flSession.phase !== "setup");

  if (activeTipo && runnerActive) {
    return (
      <ReviewSessionRunner
        activeTipo={activeTipo}
        materiaNome={activeMateriaNome}
        quizSession={quizSession}
        fcSession={fcSession as never}
        flSession={flSession as never}
        onDone={() => setActiveTipo(null)}
      />
    );
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="flex items-center gap-2 text-2xl font-bold tracking-tight">
          <RefreshCw className="h-6 w-6 text-primary" />
          Revisões de Hoje
        </h1>
        <p className="text-sm text-muted-foreground">
          Itens agendados pelo sistema de Leitner (5 caixas: 1, 3, 7, 14 e 30
          dias). Máximo de 30 itens por sessão.
        </p>
      </div>

      <QueryState
        isLoading={dueQuery.isLoading}
        isError={dueQuery.isError}
        isEmpty={grouped.length === 0}
        error={dueQuery.error}
        onRetry={() => void dueQuery.refetch()}
        skeleton={<ListSkeleton rows={4} />}
        emptyIcon={<CheckCircle2 className="h-10 w-10 text-emerald-600" />}
        emptyTitle="Tudo em dia por hoje!"
        emptyDescription="Você não tem revisões espaçadas pendentes no momento."
        emptyAction={
          <Button asChild>
            <Link to="/atividades">Praticar atividades</Link>
          </Button>
        }
      >
        <div className="grid gap-4 md:grid-cols-2">
          {grouped.map((g) => {
            const total =
              g.questoes.length + g.flashcards.length + g.flipcards.length;
            return (
              <Card key={g.materiaId}>
                <CardHeader className="pb-3">
                  <CardTitle className="flex items-center justify-between text-base">
                    <span className="flex items-center gap-2">
                      <span
                        className="h-3 w-3 rounded-full"
                        style={{ backgroundColor: g.cor }}
                      />
                      {g.nome}
                    </span>
                    <Badge variant="secondary">{total} devidos</Badge>
                  </CardTitle>
                  <CardDescription>
                    {g.questoes.length} questões • {g.flashcards.length}{" "}
                    flashcards • {g.flipcards.length} flipcards
                  </CardDescription>
                </CardHeader>
                <CardContent className="flex flex-wrap gap-2">
                  {g.questoes.length > 0 && (
                    <Button
                      size="sm"
                      onClick={() =>
                        startGroupReview(
                          g.materiaId,
                          g.nome,
                          "questao",
                          g.questoes,
                        )
                      }
                    >
                      <Play className="h-3.5 w-3.5" />
                      Revisar Questões ({g.questoes.length})
                    </Button>
                  )}
                  {g.flashcards.length > 0 && (
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() =>
                        startGroupReview(
                          g.materiaId,
                          g.nome,
                          "flashcard",
                          g.flashcards,
                        )
                      }
                    >
                      <Play className="h-3.5 w-3.5" />
                      Flashcards ({g.flashcards.length})
                    </Button>
                  )}
                  {g.flipcards.length > 0 && (
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() =>
                        startGroupReview(
                          g.materiaId,
                          g.nome,
                          "flipcard",
                          g.flipcards,
                        )
                      }
                    >
                      <Play className="h-3.5 w-3.5" />
                      Flipcards ({g.flipcards.length})
                    </Button>
                  )}
                </CardContent>
              </Card>
            );
          })}
        </div>
      </QueryState>
    </div>
  );
}
