import { useMemo } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  BookOpen,
  Calendar,
  CheckCircle2,
  Circle,
  ExternalLink,
  Plus,
  Sparkles,
  Trash2,
  Building2,
  Banknote,
} from "lucide-react";
import { Link } from "react-router-dom";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { sortConcursosByUpcoming } from "@/features/concursos/concursoSort";
import { buildConcursoSlugMap } from "@/lib/slug";
import { supabase } from "@/lib/supabase";
import type { Concurso } from "@/types/database";

function formatCurrency(value: number | null) {
  if (value === null || value === undefined) return "Não informado";
  return new Intl.NumberFormat("pt-BR", {
    style: "currency",
    currency: "BRL",
  }).format(value);
}

function formatDate(dateStr: string | null) {
  if (!dateStr) return "A definir";
  const [y, m, d] = dateStr.split("-");
  if (!y || !m || !d) return dateStr;
  return `${d}/${m}/${y}`;
}

export function ConcursosPage() {
  const queryClient = useQueryClient();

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
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["concursos"] });
      toast.success("Status de inscrição atualizado!");
    },
    onError: (err) => {
      toast.error(
        err instanceof Error ? err.message : "Erro ao atualizar inscrição.",
      );
    },
  });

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
            <Card key={i} className="h-52 animate-pulse bg-muted/40" />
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
          {sortedConcursos.map((c) => (
            <Card key={c.id} className="flex flex-col">
              <CardHeader className="pb-3">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0 flex-1">
                    <CardTitle
                      className="line-clamp-2 text-lg leading-snug"
                      title={c.titulo}
                    >
                      {c.titulo}
                    </CardTitle>
                    {c.banca_examinadora && (
                      <CardDescription className="mt-1 flex items-center gap-1.5">
                        <Building2 className="h-3.5 w-3.5 shrink-0" />
                        <span className="truncate">
                          Banca: {c.banca_examinadora}
                        </span>
                      </CardDescription>
                    )}
                  </div>
                  <Badge
                    variant={c.inscricao_feita ? "default" : "secondary"}
                    className="shrink-0"
                  >
                    {c.inscricao_feita ? "Inscrito" : "Inscrição pendente"}
                  </Badge>
                </div>
              </CardHeader>

              <CardContent className="flex flex-1 flex-col justify-between gap-4 text-sm">
                {c.descricao ? (
                  <p className="line-clamp-2 text-muted-foreground">
                    {c.descricao}
                  </p>
                ) : (
                  <div />
                )}

                <div className="grid grid-cols-2 gap-2 text-xs">
                  <div className="flex items-center gap-1.5 rounded-md bg-muted/50 px-2.5 py-1.5">
                    <Calendar className="h-3.5 w-3.5 text-primary" />
                    <span>
                      Prova: {formatDate(c.data_prova)}
                      {c.horario_prova ? ` (${c.horario_prova})` : ""}
                    </span>
                  </div>
                  <div className="flex items-center gap-1.5 rounded-md bg-muted/50 px-2.5 py-1.5">
                    <Calendar className="h-3.5 w-3.5 text-amber-500" />
                    <span>
                      {c.tempo_prova
                        ? `Duração: ${c.tempo_prova}`
                        : `Inscrição: ${formatDate(c.data_inscricao_fim)}`}
                    </span>
                  </div>
                  <div className="flex items-center gap-1.5 rounded-md bg-muted/50 px-2.5 py-1.5">
                    <Banknote className="h-3.5 w-3.5 text-emerald-600" />
                    <span>{formatCurrency(c.valor)}</span>
                  </div>
                  {c.edital_url && (
                    <a
                      href={c.edital_url}
                      target="_blank"
                      rel="noreferrer"
                      className="flex items-center gap-1.5 rounded-md bg-muted/50 px-2.5 py-1.5 text-primary hover:underline"
                    >
                      <ExternalLink className="h-3.5 w-3.5" />
                      Ver Edital
                    </a>
                  )}
                </div>
              </CardContent>

              <CardFooter className="flex flex-wrap items-center justify-between gap-2 border-t pt-4">
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() =>
                    toggleInscricao.mutate({
                      id: c.id,
                      inscricao_feita: !c.inscricao_feita,
                    })
                  }
                >
                  {c.inscricao_feita ? (
                    <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                  ) : (
                    <Circle className="h-4 w-4" />
                  )}
                  {c.inscricao_feita ? "Inscrição feita" : "Marcar inscrito"}
                </Button>

                <div className="flex flex-wrap items-center gap-1.5">
                  <Button size="sm" asChild>
                    <Link
                      to={`/concursos/${concursoSlugMap.get(c.id) ?? c.id}/estudar`}
                    >
                      <BookOpen className="h-4 w-4" />
                      Estudar
                    </Link>
                  </Button>
                  <Button variant="outline" size="sm" asChild>
                    <Link
                      to={`/concursos/${concursoSlugMap.get(c.id) ?? c.id}`}
                    >
                      Abrir / Editar
                    </Link>
                  </Button>
                  <Button
                    variant="ghost"
                    size="icon"
                    className="text-destructive hover:text-destructive"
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
                </div>
              </CardFooter>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
