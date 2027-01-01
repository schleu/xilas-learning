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
  Pencil,
  Plus,
  Sparkles,
  Trash2,
} from "lucide-react";
import { Link } from "react-router-dom";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Tooltip } from "@/components/ui/tooltip";
import {
  formatConcursoCurrency as formatCurrency,
  formatConcursoDate as formatDate,
} from "@/features/concursos/concursoFormat";
import { sortConcursosByUpcoming } from "@/features/concursos/concursoSort";
import { buildConcursoSlugMap } from "@/lib/slug";
import { supabase } from "@/lib/supabase";
import { cn } from "@/lib/utils";
import type { Concurso } from "@/types/database";

export function ConcursosPage() {
  const queryClient = useQueryClient();
  const pendingInscricaoRef = useRef<Set<string>>(new Set());
  const [pendingInscricaoIds, setPendingInscricaoIds] = useState<Set<string>>(
    () => new Set(),
  );

  const { data: concursos = [], isLoading } = useQuery({
    queryKey: ["concursos"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("concursos")
        .select("*")
        .order("data_prova", { ascending: true, nullsFirst: false });
      if (error) throw error;
      return data as Concurso[];
    },
  });

  const sortedConcursos = useMemo(
    () => sortConcursosByUpcoming(concursos),
    [concursos],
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
      const { error } = await supabase
        .from("concursos")
        .update({ inscricao_feita })
        .eq("id", id);
      if (error) throw error;
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["concursos"] });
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

  const handleToggleInscricao = (concurso: Concurso) => {
    if (pendingInscricaoRef.current.has(concurso.id)) return;
    pendingInscricaoRef.current.add(concurso.id);
    setPendingInscricaoIds(new Set(pendingInscricaoRef.current));
    toggleInscricao.mutate({
      id: concurso.id,
      inscricao_feita: !concurso.inscricao_feita,
    });
  };

  const deleteConcurso = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from("concursos").delete().eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["concursos"] });
      toast.success("Concurso removido.");
    },
    onError: (err) => {
      toast.error(
        err instanceof Error ? err.message : "Erro ao remover concurso.",
      );
    },
  });

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Concursos</h1>
          <p className="text-sm text-muted-foreground">
            Adicione concursos via link com extração por IA ou gerencie seus
            editais manualmente.
          </p>
        </div>
        <Button asChild>
          <Link to="/concursos/novo">
            <Sparkles className="h-4 w-4" />
            Adicionar Concurso
          </Link>
        </Button>
      </div>

      {isLoading ? (
        <div className="grid gap-4 md:grid-cols-2">
          {[1, 2].map((i) => (
            <Card key={i} className="h-36 animate-pulse bg-muted/40" />
          ))}
        </div>
      ) : concursos.length === 0 ? (
        <Card className="border-dashed">
          <CardContent className="flex flex-col items-center justify-center py-12 text-center">
            <Sparkles className="mb-3 h-10 w-10 text-primary/70" />
            <h2 className="text-lg font-semibold">
              Nenhum concurso cadastrado
            </h2>
            <p className="mt-1 max-w-md text-sm text-muted-foreground">
              Cole o link de um concurso para a IA extrair descrição, valor,
              datas, banca e conteúdos programáticos (geral e específico).
            </p>
            <Button asChild className="mt-4">
              <Link to="/concursos/novo">
                <Plus className="h-4 w-4" />
                Cadastrar primeiro concurso
              </Link>
            </Button>
          </CardContent>
        </Card>
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {sortedConcursos.map((c) => {
            const slug = concursoSlugMap.get(c.id) ?? c.id;
            const isUpdatingInscricao = pendingInscricaoIds.has(c.id);
            const provaLabel = formatDate(c.data_prova);
            const inscricaoLabel = formatDate(
              c.data_inscricao_fim ?? c.data_inscricao_inicio,
            );
            const valorLabel = formatCurrency(c.valor);

            return (
              <Card
                key={c.id}
                className={cn(
                  "flex flex-col justify-between gap-3.5 border-l-[3px] p-4 transition-colors",
                  c.inscricao_feita ? "border-l-emerald-500" : "border-l-border",
                )}
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0 flex-1">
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
                    {c.banca_examinadora && (
                      <p className="mt-0.5 flex items-center gap-1.5 text-xs text-muted-foreground">
                        <Building2 className="h-3.5 w-3.5 shrink-0" />
                        <span className="truncate">
                          {c.banca_examinadora}
                        </span>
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

                    <Tooltip content="Editar">
                      <Button
                        variant="ghost"
                        size="icon"
                        className="h-8 w-8 text-muted-foreground hover:text-foreground"
                        asChild
                      >
                        <Link
                          to={`/concursos/${slug}/editar`}
                          aria-label="Editar"
                        >
                          <Pencil className="h-4 w-4" />
                        </Link>
                      </Button>
                    </Tooltip>

                    <Tooltip content="Excluir">
                      <Button
                        variant="ghost"
                        size="icon"
                        aria-label="Excluir"
                        className="h-8 w-8 text-destructive hover:text-destructive"
                        onClick={() => {
                          if (
                            window.confirm(
                              `Deseja excluir o concurso "${c.titulo}"?`,
                            )
                          ) {
                            deleteConcurso.mutate(c.id);
                          }
                        }}
                      >
                        <Trash2 className="h-4 w-4" />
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
                      content={c.edital_url ? "Abrir edital" : "Edital: -"}
                    >
                      {c.edital_url ? (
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
                  </div>

                  <Tooltip
                    content={
                      c.inscricao_feita
                        ? "Desmarcar inscrição"
                        : "Marcar inscrito"
                    }
                  >
                    <button
                      type="button"
                      disabled={isUpdatingInscricao}
                      aria-label={
                        c.inscricao_feita
                          ? "Inscrição feita"
                          : "Marcar inscrito"
                      }
                      onClick={() => handleToggleInscricao(c)}
                      className={cn(
                        "inline-flex shrink-0 cursor-pointer items-center gap-1 rounded-full border px-2.5 py-0.5 text-xs font-medium transition-opacity hover:opacity-85 disabled:cursor-wait disabled:opacity-60",
                        c.inscricao_feita
                          ? "border-emerald-500/35 bg-emerald-500/10 text-emerald-700 dark:text-emerald-400"
                          : "border-amber-500/30 bg-amber-500/10 text-amber-700 dark:text-amber-400",
                      )}
                    >
                      {isUpdatingInscricao ? (
                        <Loader2 className="h-3 w-3 animate-spin" />
                      ) : c.inscricao_feita ? (
                        <Check className="h-3 w-3" />
                      ) : (
                        <Circle className="h-3 w-3" />
                      )}
                      {c.inscricao_feita ? "Inscrito" : "Pendente"}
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
