import { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { BookOpen, Layers, Search } from "lucide-react";
import { Link, useNavigate } from "react-router-dom";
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
import { normalizeSearchText } from "@/features/concursos/studyHelpers";
import { buildMateriaSlugMap } from "@/lib/slug";
import { supabase } from "@/lib/supabase";
import type { Concurso, Materia } from "@/types/database";

export function EstudoPage() {
  const navigate = useNavigate();
  const [search, setSearch] = useState("");
  const [concursoFilter, setConcursoFilter] = useState("");

  const { data: materias = [], isLoading } = useQuery({
    queryKey: ["materias"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("materias")
        .select("*")
        .order("nome", { ascending: true });
      if (error) throw error;
      return (data ?? []) as Materia[];
    },
  });

  const { data: concursos = [] } = useQuery({
    queryKey: ["concursos-options"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("concursos")
        .select("id, titulo")
        .order("titulo");
      if (error) throw error;
      return (data ?? []) as Pick<Concurso, "id" | "titulo">[];
    },
  });

  const materiaSlugMap = useMemo(
    () => buildMateriaSlugMap(materias),
    [materias],
  );

  const { data: countsByMateria } = useQuery({
    queryKey: ["estudo-counts"],
    queryFn: async () => {
      const [assuntosRes, flashcardsRes, flipcardsRes, questoesRes] =
        await Promise.all([
          supabase.from("assuntos").select("materia_id"),
          supabase.from("flashcards").select("materia_id"),
          supabase.from("flipcards").select("materia_id"),
          supabase.from("questoes").select("materia_id"),
        ]);

      const assuntosMap = new Map<string, number>();
      const atividadesMap = new Map<string, number>();

      for (const row of assuntosRes.data ?? []) {
        const id = row.materia_id as string;
        assuntosMap.set(id, (assuntosMap.get(id) ?? 0) + 1);
      }

      for (const list of [
        flashcardsRes.data ?? [],
        flipcardsRes.data ?? [],
        questoesRes.data ?? [],
      ]) {
        for (const row of list) {
          const id = row.materia_id as string;
          atividadesMap.set(id, (atividadesMap.get(id) ?? 0) + 1);
        }
      }

      return { assuntosMap, atividadesMap };
    },
  });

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
          praticar atividades.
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

      {isLoading ? (
        <div className="grid gap-4 md:grid-cols-3">
          {[1, 2, 3].map((i) => (
            <Card key={i} className="h-36 animate-pulse bg-muted/40" />
          ))}
        </div>
      ) : filteredMaterias.length === 0 ? (
        <Card className="border-dashed">
          <CardContent className="flex flex-col items-center justify-center py-12 text-center">
            <BookOpen className="mb-3 h-10 w-10 text-primary/70" />
            <h2 className="text-lg font-semibold">
              {materias.length === 0
                ? "Nenhuma matéria disponível ainda"
                : "Nenhuma matéria encontrada"}
            </h2>
            <p className="mt-1 max-w-md text-sm text-muted-foreground">
              {materias.length === 0
                ? "As matérias publicadas no catálogo geral aparecerão aqui automaticamente."
                : "Tente ajustar sua busca ou remover o filtro de concurso."}
            </p>
          </CardContent>
        </Card>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {filteredMaterias.map((m) => {
            const qtdAssuntos = countsByMateria?.assuntosMap.get(m.id) ?? 0;
            const qtdAtividades = countsByMateria?.atividadesMap.get(m.id) ?? 0;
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
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex min-w-0 items-center gap-2.5">
                      <span
                        className="h-3.5 w-3.5 shrink-0 rounded-full"
                        style={{ backgroundColor: m.cor }}
                      />
                      <CardTitle className="truncate text-base">
                        {m.nome}
                      </CardTitle>
                    </div>
                  </div>
                  {m.descricao && (
                    <CardDescription className="line-clamp-2 pt-1">
                      {m.descricao}
                    </CardDescription>
                  )}
                </CardHeader>
                <CardContent className="flex items-center justify-between gap-2 pt-0">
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
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}
