import { useMemo, useRef, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Banknote,
  BookOpen,
  Building2,
  Calendar,
  CalendarClock,
  Check,
  Circle,
  ExternalLink,
  Eye,
  Loader2,
  Users,
} from "lucide-react";
import { Link } from "react-router-dom";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Tooltip } from "@/components/ui/tooltip";
import { CardSkeleton } from "@/components/feedback/CardSkeleton";
import { listConcursos } from "@/data/concursos";
import { queryKeys } from "@/data/queryKeys";
import {
  listUserConcursos,
  upsertUserConcursoInscricao,
} from "@/data/userConcursos";
import { useAuth } from "@/features/auth/AuthContext";
import { ConcursoStatusBadge } from "@/features/concursos/ConcursoStatusBadge";
import {
  formatConcursoCurrency as formatCurrency,
  formatConcursoDate as formatDate,
  formatConcursoVagas,
  isConcursoArquivado,
} from "@/features/concursos/concursoFormat";
import { sortConcursosByUpcoming } from "@/features/concursos/concursoSort";
import { buildConcursoSlugMap } from "@/lib/slug";
import { isSafeHttpUrl } from "@/lib/url";
import { cn } from "@/lib/utils";

export function ConcursosPage() {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const pendingInscricaoRef = useRef<Set<string>>(new Set());
  const [viewMode, setViewMode] = useState<"ativos" | "arquivados">("ativos");
  const [pendingInscricaoIds, setPendingInscricaoIds] = useState<Set<string>>(
    () => new Set(),
  );

  const { data: concursos = [], isLoading } = useQuery({
    queryKey: queryKeys.concursos.all,
    queryFn: listConcursos,
  });

  const { data: userConcursos = [] } = useQuery({
    queryKey: queryKeys.userConcursos(user?.id),
    enabled: Boolean(user?.id),
    queryFn: () => listUserConcursos(user!.id),
  });

  const inscricaoByConcursoId = useMemo(
    () =>
      new Map(userConcursos.map((uc) => [uc.concurso_id, uc.inscricao_feita])),
    [userConcursos],
  );

  const activeConcursos = useMemo(
    () => concursos.filter((c) => !isConcursoArquivado(c)),
    [concursos],
  );
  const archivedConcursos = useMemo(
    () => concursos.filter((c) => isConcursoArquivado(c)),
    [concursos],
  );
  const displayedConcursos = useMemo(
    () =>
      sortConcursosByUpcoming(
        viewMode === "arquivados" ? archivedConcursos : activeConcursos,
      ),
    [viewMode, archivedConcursos, activeConcursos],
  );

  const concursoSlugMap = useMemo(
    () => buildConcursoSlugMap(concursos),
    [concursos],
  );

  const toggleInscricao = useMutation({
    mutationFn: async ({
      id,
      inscricao_feita,
    }: {
      id: string;
      inscricao_feita: boolean;
    }) => {
      if (!user) throw new Error("Usuário não autenticado.");
      await upsertUserConcursoInscricao(user.id, id, inscricao_feita);
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({
        queryKey: ["user-concursos", user?.id],
      });
      toast.success("Status de inscrição atualizado!");
    },
    onError: (err) => {
      toast.error(
        err instanceof Error ? err.message : "Erro ao atualizar inscrição.",
      );
    },
    onSettled: (_data, _error, variables) => {
      pendingInscricaoRef.current.delete(variables.id);
      setPendingInscricaoIds(new Set(pendingInscricaoRef.current));
    },
  });

  const handleToggleInscricao = (concursoId: string, currentValue: boolean) => {
    if (!user) {
      toast.error("Faça login para registrar sua inscrição.");
      return;
    }
    if (pendingInscricaoRef.current.has(concursoId)) return;
    pendingInscricaoRef.current.add(concursoId);
    setPendingInscricaoIds(new Set(pendingInscricaoRef.current));
    toggleInscricao.mutate({
      id: concursoId,
      inscricao_feita: !currentValue,
    });
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Concursos</h1>
          <p className="text-sm text-muted-foreground">
            Explore os concursos disponíveis no catálogo geral, acompanhe suas
            inscrições e acesse o material de estudo.
          </p>
        </div>
        {archivedConcursos.length > 0 && (
          <div className="inline-flex rounded-lg border bg-muted/40 p-1 text-xs">
            <button
              type="button"
              onClick={() => setViewMode("ativos")}
              className={cn(
                "cursor-pointer rounded-md px-3 py-1 font-medium transition-colors",
                viewMode === "ativos"
                  ? "bg-background text-foreground shadow-sm"
                  : "text-muted-foreground hover:text-foreground",
              )}
            >
              Ativos ({activeConcursos.length})
            </button>
            <button
              type="button"
              onClick={() => setViewMode("arquivados")}
              className={cn(
                "cursor-pointer rounded-md px-3 py-1 font-medium transition-colors",
                viewMode === "arquivados"
                  ? "bg-background text-foreground shadow-sm"
                  : "text-muted-foreground hover:text-foreground",
              )}
            >
              Arquivados ({archivedConcursos.length})
            </button>
          </div>
        )}
      </div>

      {isLoading ? (
        <div className="grid gap-4 md:grid-cols-2">
          <CardSkeleton lines={3} />
          <CardSkeleton lines={3} />
        </div>
      ) : displayedConcursos.length === 0 ? (
        <Card className="border-dashed">
          <CardContent className="flex flex-col items-center justify-center py-12 text-center">
            <BookOpen className="mb-3 h-10 w-10 text-primary/70" />
            <h2 className="text-lg font-semibold">
              {viewMode === "arquivados"
                ? "Nenhum concurso arquivado"
                : "Nenhum concurso disponível"}
            </h2>
            <p className="mt-1 max-w-md text-sm text-muted-foreground">
              {viewMode === "arquivados"
                ? "Os concursos arquivados com provas anteriores aparecerão aqui."
                : "Os concursos publicados no catálogo geral aparecerão aqui automaticamente."}
            </p>
          </CardContent>
        </Card>
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {displayedConcursos.map((c) => {
            const slug = concursoSlugMap.get(c.id) ?? c.id;
            const inscricaoFeita = Boolean(inscricaoByConcursoId.get(c.id));
            const isUpdatingInscricao = pendingInscricaoIds.has(c.id);
            const provaLabel = formatDate(c.data_prova);
            const inscricaoLabel = formatDate(
              c.data_inscricao_fim ?? c.data_inscricao_inicio,
            );
            const valorLabel = formatCurrency(c.valor);
            const vagasLabel = formatConcursoVagas(c);

            return (
              <Card
                key={c.id}
                className={cn(
                  "flex flex-col justify-between gap-3.5 border-l-[3px] p-4 transition-colors",
                  inscricaoFeita ? "border-l-emerald-500" : "border-l-border",
                )}
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-start gap-2">
                      <h2
                        className="line-clamp-2 text-base font-semibold leading-snug"
                        title={c.titulo}
                      >
                        <Link
                          to={`/concursos/${slug}`}
                          className="hover:text-primary hover:underline"
                        >
                          {c.titulo}
                        </Link>
                      </h2>
                      <ConcursoStatusBadge status={c.status} className="mt-0.5" />
                    </div>
                    {c.banca_examinadora && (
                      <p className="mt-0.5 flex items-center gap-1.5 text-xs text-muted-foreground">
                        <Building2 className="h-3.5 w-3.5 shrink-0" />
                        <span className="truncate">{c.banca_examinadora}</span>
                      </p>
                    )}
                  </div>

                  <div className="flex shrink-0 items-center gap-1">
                    <Tooltip content="Visualizar">
                      <Button
                        variant="ghost"
                        size="icon"
                        className="h-8 w-8 text-muted-foreground hover:text-foreground"
                        asChild
                      >
                        <Link to={`/concursos/${slug}`} aria-label="Visualizar">
                          <Eye className="h-4 w-4" />
                        </Link>
                      </Button>
                    </Tooltip>

                    <Tooltip content="Estudar">
                      <Button size="icon" className="h-8 w-8" asChild>
                        <Link
                          to={`/concursos/${slug}/estudar`}
                          aria-label="Estudar"
                        >
                          <BookOpen className="h-4 w-4" />
                        </Link>
                      </Button>
                    </Tooltip>
                  </div>
                </div>

                {c.descricao && (
                  <p className="line-clamp-2 text-xs leading-relaxed text-muted-foreground">
                    {c.descricao}
                  </p>
                )}

                <div className="flex flex-wrap items-center justify-between gap-2 border-t pt-2.5 text-xs">
                  <div className="flex min-w-0 flex-wrap items-center gap-x-3.5 gap-y-1.5">
                    <Tooltip
                      content={`Prova: ${provaLabel}${c.horario_prova ? ` (${c.horario_prova})` : ""}`}
                    >
                      <span className="inline-flex items-center gap-1 text-muted-foreground">
                        <Calendar className="h-3.5 w-3.5 shrink-0 text-primary" />
                        <span
                          className={cn(
                            provaLabel !== "-" && "font-medium text-foreground",
                          )}
                        >
                          {provaLabel}
                        </span>
                      </span>
                    </Tooltip>

                    <Tooltip content={`Inscrição: ${inscricaoLabel}`}>
                      <span className="inline-flex items-center gap-1 text-muted-foreground">
                        <CalendarClock className="h-3.5 w-3.5 shrink-0 text-amber-500" />
                        <span
                          className={cn(
                            inscricaoLabel !== "-" &&
                              "font-medium text-foreground",
                          )}
                        >
                          {inscricaoLabel}
                        </span>
                      </span>
                    </Tooltip>

                    <Tooltip
                      content={
                        c.edital_url && isSafeHttpUrl(c.edital_url)
                          ? "Abrir edital"
                          : "Edital: -"
                      }
                    >
                      {c.edital_url && isSafeHttpUrl(c.edital_url) ? (
                        <a
                          href={c.edital_url}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center gap-1 font-medium text-primary hover:underline"
                        >
                          <ExternalLink className="h-3.5 w-3.5 shrink-0" />
                          Ver edital
                        </a>
                      ) : (
                        <span className="inline-flex items-center gap-1 text-muted-foreground">
                          <ExternalLink className="h-3.5 w-3.5 shrink-0" />-
                        </span>
                      )}
                    </Tooltip>

                    <Tooltip content={`Valor: ${valorLabel}`}>
                      <span className="inline-flex items-center gap-1 text-muted-foreground">
                        <Banknote className="h-3.5 w-3.5 shrink-0 text-emerald-600" />
                        <span
                          className={cn(
                            valorLabel !== "-" && "font-medium text-foreground",
                          )}
                        >
                          {valorLabel}
                        </span>
                      </span>
                    </Tooltip>

                    {vagasLabel !== "-" && (
                      <Tooltip content={`Vagas: ${vagasLabel}`}>
                        <span className="inline-flex items-center gap-1 text-muted-foreground">
                          <Users className="h-3.5 w-3.5 shrink-0 text-sky-600" />
                          <span className="font-medium text-foreground">
                            {vagasLabel}
                          </span>
                        </span>
                      </Tooltip>
                    )}
                  </div>

                  <Tooltip
                    content={
                      inscricaoFeita
                        ? "Desmarcar inscrição"
                        : "Marcar inscrito"
                    }
                  >
                    <button
                      type="button"
                      disabled={isUpdatingInscricao}
                      aria-label={
                        inscricaoFeita ? "Inscrição feita" : "Marcar inscrito"
                      }
                      onClick={() => handleToggleInscricao(c.id, inscricaoFeita)}
                      className={cn(
                        "inline-flex shrink-0 cursor-pointer items-center gap-1 rounded-full border px-2.5 py-0.5 text-xs font-medium transition-opacity hover:opacity-85 disabled:cursor-wait disabled:opacity-60",
                        inscricaoFeita
                          ? "border-emerald-500/35 bg-emerald-500/10 text-emerald-700 dark:text-emerald-400"
                          : "border-amber-500/30 bg-amber-500/10 text-amber-700 dark:text-amber-400",
                      )}
                    >
                      {isUpdatingInscricao ? (
                        <Loader2 className="h-3 w-3 animate-spin" />
                      ) : inscricaoFeita ? (
                        <Check className="h-3 w-3" />
                      ) : (
                        <Circle className="h-3 w-3" />
                      )}
                      {inscricaoFeita ? "Inscrito" : "Pendente"}
                    </button>
                  </Tooltip>
                </div>
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}
