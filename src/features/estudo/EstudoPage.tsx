import { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { BookOpen, Layers, Search } from "lucide-react";
import { Link, useNavigate } from "react-router-dom";
import { CardSkeleton } from "@/components/feedback/CardSkeleton";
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
import { Input } from "@/components/ui/input";
import { NativeSelect } from "@/components/ui/native-select";
import { Progress } from "@/components/ui/progress";
import { listConcursoOptions } from "@/data/concursos";
import { listEstudoCounts } from "@/data/itens";
import { listMaterias } from "@/data/materias";
import { getStudiedCountByMateria } from "@/data/progresso";
import { queryKeys } from "@/data/queryKeys";
import { useAuth } from "@/features/auth/AuthContext";
import { buildMateriaSlugMap } from "@/lib/slug";
import { normalizeSearchText } from "@/lib/text";

export function EstudoPage() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [search, setSearch] = useState("");
  const [concursoFilter, setConcursoFilter] = useState("");

  const materiasQuery = useQuery({
    queryKey: queryKeys.materias.all,
    queryFn: listMaterias,
  });

  const { data: concursos = [] } = useQuery({
    queryKey: queryKeys.concursos.options,
    queryFn: listConcursoOptions,
  });

  const { data: counts } = useQuery({
    queryKey: queryKeys.estudo.counts,
    queryFn: listEstudoCounts,
  });

  const { data: studiedByMateria = {} } = useQuery({
    queryKey: queryKeys.progresso.summaryByMateria(user?.id),
    enabled: Boolean(user?.id),
    queryFn: () => getStudiedCountByMateria(user!.id),
  });

  const materias = materiasQuery.data ?? [];
  const materiaSlugMap = useMemo(
    () => buildMateriaSlugMap(materias),
    [materias],
  );

  const filteredMaterias = useMemo(() => {
    const query = normalizeSearchText(search);
    return materias.filter((m) => {
      if (concursoFilter && m.concurso_id !== concursoFilter) return false;
      if (!query) return true;
      return (
        normalizeSearchText(m.nome).includes(query) ||
        normalizeSearchText(m.descricao ?? "").includes(query)
      );
    });
  }, [materias, search, concursoFilter]);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Estudo — Matérias</h1>
        <p className="text-sm text-muted-foreground">
          Navegue pelas matérias do catálogo geral para estudar os assuntos e
          acompanhar seu progresso.
        </p>
      </div>

      {materias.length > 0 && (
        <div className="flex flex-col gap-3 sm:flex-row">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Pesquisar matéria..."
              className="pl-8"
              aria-label="Pesquisar matéria"
            />
          </div>
          {concursos.length > 0 && (
            <div className="sm:w-64">
              <NativeSelect
                value={concursoFilter}
                onChange={(e) => setConcursoFilter(e.target.value)}
                aria-label="Filtrar por concurso"
              >
                <option value="">Todos os concursos</option>
                {concursos.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.titulo}
                  </option>
                ))}
              </NativeSelect>
            </div>
          )}
        </div>
      )}

      <QueryState
        isLoading={materiasQuery.isLoading}
        isError={materiasQuery.isError}
        isEmpty={filteredMaterias.length === 0}
        error={materiasQuery.error}
        onRetry={() => void materiasQuery.refetch()}
        skeleton={
          <div className="grid gap-4 md:grid-cols-3">
            <CardSkeleton lines={2} />
            <CardSkeleton lines={2} />
            <CardSkeleton lines={2} />
          </div>
        }
        emptyIcon={<BookOpen className="h-10 w-10 text-primary/70" />}
        emptyTitle={
          materias.length === 0
            ? "Nenhuma matéria disponível ainda"
            : "Nenhuma matéria encontrada"
        }
        emptyDescription={
          materias.length === 0
            ? "As matérias publicadas no catálogo geral aparecerão aqui automaticamente."
            : "Tente ajustar sua busca ou remover o filtro de concurso."
        }
      >
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {filteredMaterias.map((m) => {
            const qtdAssuntos = counts?.assuntosByMateria[m.id] ?? 0;
            const qtdAtividades = counts?.atividadesByMateria[m.id] ?? 0;
            const estudados = studiedByMateria[m.id] ?? 0;
            const pct =
              qtdAssuntos > 0
                ? Math.min(100, Math.round((estudados / qtdAssuntos) * 100))
                : 0;
            const materiaSlug = materiaSlugMap.get(m.id) ?? m.id;

            return (
              <Card
                key={m.id}
                role="button"
                tabIndex={0}
                onClick={() => navigate(`/estudo/${materiaSlug}`)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" || e.key === " ") {
                    e.preventDefault();
                    navigate(`/estudo/${materiaSlug}`);
                  }
                }}
                className="flex cursor-pointer flex-col justify-between transition-all hover:border-primary/60 hover:shadow-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                <CardHeader className="pb-3">
                  <div className="flex min-w-0 items-center gap-2.5">
                    <span
                      className="h-3.5 w-3.5 shrink-0 rounded-full"
                      style={{ backgroundColor: m.cor }}
                    />
                    <CardTitle className="truncate text-base">
                      {m.nome}
                    </CardTitle>
                  </div>
                  {m.descricao && (
                    <CardDescription className="line-clamp-2 pt-1">
                      {m.descricao}
                    </CardDescription>
                  )}
                </CardHeader>
                <CardContent className="space-y-3 pt-0">
                  {user && qtdAssuntos > 0 && (
                    <div className="space-y-1">
                      <div className="flex justify-between text-[11px] text-muted-foreground">
                        <span>
                          {estudados} de {qtdAssuntos} estudados
                        </span>
                        <span className="font-medium">{pct}%</span>
                      </div>
                      <Progress value={pct} className="h-1.5" />
                    </div>
                  )}
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
                      <Badge variant="secondary" className="gap-1 font-normal">
                        <BookOpen className="h-3 w-3" />
                        {qtdAssuntos}{" "}
                        {qtdAssuntos === 1 ? "assunto" : "assuntos"}
                      </Badge>
                      <Badge variant="outline" className="gap-1 font-normal">
                        <Layers className="h-3 w-3" />
                        {qtdAtividades}{" "}
                        {qtdAtividades === 1 ? "atividade" : "atividades"}
                      </Badge>
                    </div>
                    <Button
                      size="sm"
                      variant="outline"
                      asChild
                      onClick={(e) => e.stopPropagation()}
                    >
                      <Link to={`/estudo/${materiaSlug}/estudar`}>Estudar</Link>
                    </Button>
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      </QueryState>
    </div>
  );
}
