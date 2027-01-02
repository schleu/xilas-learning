import { useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Calendar, CheckCircle2, Circle, List, RefreshCw } from "lucide-react";
import { Link } from "react-router-dom";
import { toast } from "sonner";
import { ListSkeleton } from "@/components/feedback/ListSkeleton";
import { QueryState } from "@/components/feedback/QueryState";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  getPlanoByConcurso,
  savePlanoWithItems,
  togglePlanoItemConcluido,
} from "@/data/plano";
import { queryKeys } from "@/data/queryKeys";
import { useAuth } from "@/features/auth/AuthContext";
import { formatConcursoDate } from "@/features/concursos/concursoFormat";
import { PlanoWizard } from "@/features/plano/PlanoWizard";
import { toDateIso } from "@/features/progresso/assuntoProgress";
import type { Assunto, Materia, PlanoItemTipo } from "@/types/database";

const TIPO_LABEL: Record<PlanoItemTipo, string> = {
  estudo: "Estudo",
  revisao: "Revisão",
  simulado: "Simulado",
};

interface ConcursoCronogramaTabProps {
  concursoId: string;
  concursoSlug: string;
  dataProva: string | null;
  assuntos: Assunto[];
  materias: Materia[];
  assuntoSlugMap: ReadonlyMap<string, string>;
  estudadoByAssuntoId: ReadonlyMap<string, boolean>;
  onMarkAssuntoStudied: (assuntoId: string) => void;
}

export function ConcursoCronogramaTab({
  concursoId,
  concursoSlug,
  dataProva,
  assuntos,
  materias,
  assuntoSlugMap,
  estudadoByAssuntoId,
  onMarkAssuntoStudied,
}: ConcursoCronogramaTabProps) {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const [editing, setEditing] = useState(false);
  const [viewMode, setViewMode] = useState<"semana" | "lista">("semana");

  const planoQuery = useQuery({
    queryKey: queryKeys.plano.byConcurso(user?.id, concursoId),
    enabled: Boolean(user?.id && concursoId),
    queryFn: () => getPlanoByConcurso(user!.id, concursoId),
  });

  const studiedIds = useMemo(() => {
    const set = new Set<string>();
    for (const [id, ok] of estudadoByAssuntoId.entries()) {
      if (ok) set.add(id);
    }
    return set;
  }, [estudadoByAssuntoId]);

  const assuntoMap = useMemo(
    () => new Map(assuntos.map((a) => [a.id, a])),
    [assuntos],
  );
  const materiaMap = useMemo(
    () => new Map(materias.map((m) => [m.id, m])),
    [materias],
  );

  const saveMutation = useMutation({
    mutationFn: async (payload: Parameters<typeof savePlanoWithItems>[0]) =>
      savePlanoWithItems(payload),
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({
          queryKey: queryKeys.plano.byConcurso(user?.id, concursoId),
        }),
        queryClient.invalidateQueries({
          queryKey: queryKeys.dashboard.today(user?.id),
        }),
      ]);
      setEditing(false);
      toast.success("Cronograma salvo!");
    },
    onError: (err) =>
      toast.error(err instanceof Error ? err.message : "Erro ao salvar plano."),
  });

  const toggleMutation = useMutation({
    mutationFn: async ({
      itemId,
      concluido,
      tipo,
      assuntoId,
    }: {
      itemId: string;
      concluido: boolean;
      tipo: PlanoItemTipo;
      assuntoId: string | null;
    }) => {
      await togglePlanoItemConcluido(itemId, concluido);
      if (concluido && tipo === "estudo" && assuntoId) {
        onMarkAssuntoStudied(assuntoId);
      }
    },
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({
          queryKey: queryKeys.plano.byConcurso(user?.id, concursoId),
        }),
        queryClient.invalidateQueries({
          queryKey: queryKeys.dashboard.today(user?.id),
        }),
      ]);
    },
  });

  if (!dataProva) {
    return (
      <Card className="border-dashed">
        <CardContent className="flex flex-col items-center justify-center gap-2 py-12 text-center">
          <Calendar className="h-9 w-9 text-muted-foreground" />
          <p className="text-sm font-semibold">Data da prova não definida</p>
          <p className="max-w-md text-xs text-muted-foreground">
            Este concurso ainda não possui data de prova no catálogo para gerar
            o cronograma automático.
          </p>
        </CardContent>
      </Card>
    );
  }

  const plano = planoQuery.data?.plano;
  const items = planoQuery.data?.items ?? [];
  const todayIso = toDateIso(new Date());

  const visibleItems = useMemo(() => {
    if (viewMode === "lista") return items;
    const limit = new Date();
    limit.setUTCDate(limit.getUTCDate() + 7);
    const limitIso = toDateIso(limit);
    return items.filter(
      (i) => (i.data <= limitIso && i.data >= todayIso) || !i.concluido_em,
    );
  }, [items, todayIso, viewMode]);

  if (editing || (!planoQuery.isLoading && !plano)) {
    return (
      <PlanoWizard
        dataProva={dataProva}
        assuntos={assuntos}
        studiedAssuntoIds={studiedIds}
        saving={saveMutation.isPending}
        onCancel={plano ? () => setEditing(false) : undefined}
        onSave={({
          diasSemana,
          minutosPorDia,
          assuntosPorDia,
          reservaRevisaoDias,
          inicio,
          result,
        }) => {
          if (!user) return;
          saveMutation.mutate({
            userId: user.id,
            concursoId,
            diasSemana,
            minutosPorDia,
            assuntosPorDia,
            reservaRevisaoDias,
            inicio,
            items: result.items,
            preserveCompleted: Boolean(plano),
          });
        }}
      />
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex gap-1.5">
          <Button
            type="button"
            variant={viewMode === "semana" ? "default" : "outline"}
            size="sm"
            onClick={() => setViewMode("semana")}
          >
            <Calendar className="h-3.5 w-3.5" />
            Semana
          </Button>
          <Button
            type="button"
            variant={viewMode === "lista" ? "default" : "outline"}
            size="sm"
            onClick={() => setViewMode("lista")}
          >
            <List className="h-3.5 w-3.5" />
            Lista completa ({items.length})
          </Button>
        </div>

        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={() => setEditing(true)}
        >
          <RefreshCw className="h-3.5 w-3.5" />
          Recalcular
        </Button>
      </div>

      <QueryState
        isLoading={planoQuery.isLoading}
        isError={planoQuery.isError}
        isEmpty={visibleItems.length === 0}
        error={planoQuery.error}
        onRetry={() => void planoQuery.refetch()}
        skeleton={<ListSkeleton rows={5} />}
        emptyTitle="Nenhuma tarefa pendente neste período"
      >
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">
              Prova em {formatConcursoDate(dataProva)} •{" "}
              {items.filter((i) => i.concluido_em).length}/{items.length}{" "}
              concluídas
            </CardTitle>
          </CardHeader>
          <CardContent className="divide-y p-0">
            {visibleItems.map((item) => {
              const done = Boolean(item.concluido_em);
              const late = !done && item.data < todayIso;
              const assunto = item.assunto_id
                ? assuntoMap.get(item.assunto_id)
                : undefined;
              const materia = assunto
                ? materiaMap.get(assunto.materia_id)
                : undefined;
              const href =
                item.tipo === "simulado"
                  ? "/atividades/simulado"
                  : assunto
                    ? `/concursos/${concursoSlug}/estudar/${
                        assuntoSlugMap.get(assunto.id) ?? assunto.id
                      }`
                    : "/revisoes";

              return (
                <div
                  key={item.id}
                  className="flex items-center justify-between gap-3 px-4 py-3 text-sm"
                >
                  <div className="flex min-w-0 items-center gap-3">
                    <button
                      type="button"
                      onClick={() =>
                        toggleMutation.mutate({
                          itemId: item.id,
                          concluido: !done,
                          tipo: item.tipo,
                          assuntoId: item.assunto_id,
                        })
                      }
                      aria-label={
                        done ? "Marcar como pendente" : "Marcar como concluído"
                      }
                      className="shrink-0 text-muted-foreground hover:text-primary cursor-pointer"
                    >
                      {done ? (
                        <CheckCircle2 className="h-5 w-5 text-emerald-600" />
                      ) : (
                        <Circle className="h-5 w-5" />
                      )}
                    </button>
                    <div className="min-w-0">
                      <Link
                        to={href}
                        className={`block truncate font-medium hover:underline ${
                          done ? "line-through text-muted-foreground" : ""
                        }`}
                      >
                        {item.tipo === "simulado"
                          ? "Simulado geral"
                          : assunto?.titulo ?? "Revisão"}
                      </Link>
                      <div className="flex flex-wrap items-center gap-1.5 text-xs text-muted-foreground">
                        <span>{formatConcursoDate(item.data)}</span>
                        {materia && <span>• {materia.nome}</span>}
                      </div>
                    </div>
                  </div>
                  <div className="flex shrink-0 items-center gap-1.5">
                    {late && <Badge variant="destructive">Atrasado</Badge>}
                    <Badge variant="outline">{TIPO_LABEL[item.tipo]}</Badge>
                  </div>
                </div>
              );
            })}
          </CardContent>
        </Card>
      </QueryState>
    </div>
  );
}
