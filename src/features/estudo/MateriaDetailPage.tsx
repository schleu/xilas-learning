import { useEffect, useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import {
  ArrowLeft,
  BookOpen,
  ChevronDown,
  ChevronRight,
  Play,
} from "lucide-react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { ActivityIcon } from "@/components/ui/activity-icons";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { StudyMarkdown } from "@/components/ui/study-markdown";
import { Tooltip } from "@/components/ui/tooltip";
import { LEVEL_LABELS } from "@/features/atividades/shared/scoring";
import { useAuth } from "@/features/auth/AuthContext";
import { buildAssuntoSlugMap, resolveItemBySlugOrId } from "@/lib/slug";
import { supabase } from "@/lib/supabase";
import {
  ALL_ATIVIDADE_TIPOS,
  type Assunto,
  type AtividadeNivel,
  type Flashcard,
  type Flipcard,
  type Materia,
  type Profile,
  type Questao,
} from "@/types/database";

const NIVEIS: AtividadeNivel[] = [
  "iniciante",
  "intermediario",
  "avancado",
  "especialista",
];

type AssuntoAtividadeTipo = "flashcard" | "flipcard" | "quiz" | "quiz_escrito";

const ASSUNTO_ATIVIDADES: Array<{
  tipo: AssuntoAtividadeTipo;
  label: string;
  routeSlug: string;
}> = [
  { tipo: "flashcard", label: "Flashcard", routeSlug: "flashcards" },
  { tipo: "flipcard", label: "Flipcard", routeSlug: "flipcards" },
  { tipo: "quiz", label: "Quiz", routeSlug: "quiz" },
  { tipo: "quiz_escrito", label: "Quiz Escrito", routeSlug: "quiz-escrito" },
];

export function MateriaDetailPage() {
  const { materiaSlug } = useParams<{ materiaSlug?: string }>();
  const navigate = useNavigate();
  const { user } = useAuth();
  const [expandedAssuntos, setExpandedAssuntos] = useState<
    Record<string, boolean>
  >({});

  const toggleAssuntoActivities = (assuntoId: string) => {
    setExpandedAssuntos((prev) => ({ ...prev, [assuntoId]: !prev[assuntoId] }));
  };

  const { data: allMaterias = [], isLoading: loadingMaterias } = useQuery({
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

  const resolvedMateria = useMemo(
    () =>
      resolveItemBySlugOrId(allMaterias, materiaSlug, (m) => m.nome, {
        fallbackPrefix: "materia",
      }),
    [allMaterias, materiaSlug],
  );

  const materia = resolvedMateria.item;
  const materiaId = materia?.id;
  const canonicalSlug = resolvedMateria.slug;

  useEffect(() => {
    if (resolvedMateria.matchedById && canonicalSlug) {
      navigate(`/estudo/${canonicalSlug}`, { replace: true });
    }
  }, [resolvedMateria.matchedById, canonicalSlug, navigate]);

  const { data: assuntos = [] } = useQuery({
    queryKey: ["assuntos", materiaId],
    enabled: Boolean(materiaId),
    queryFn: async () => {
      const { data, error } = await supabase
        .from("assuntos")
        .select("*")
        .eq("materia_id", materiaId!)
        .order("ordem", { ascending: true });
      if (error) throw error;
      return (data ?? []) as Assunto[];
    },
  });

  const { data: flashcards = [] } = useQuery({
    queryKey: ["flashcards", materiaId],
    enabled: Boolean(materiaId),
    queryFn: async () => {
      const { data, error } = await supabase
        .from("flashcards")
        .select("id, materia_id, assunto_id, nivel, topicos")
        .eq("materia_id", materiaId!);
      if (error) throw error;
      return (data ?? []) as Pick<
        Flashcard,
        "id" | "materia_id" | "assunto_id" | "nivel" | "topicos"
      >[];
    },
  });

  const { data: flipcards = [] } = useQuery({
    queryKey: ["flipcards", materiaId],
    enabled: Boolean(materiaId),
    queryFn: async () => {
      const { data, error } = await supabase
        .from("flipcards")
        .select("id, materia_id, assunto_id, nivel, pergunta")
        .eq("materia_id", materiaId!);
      if (error) throw error;
      return (data ?? []) as Pick<
        Flipcard,
        "id" | "materia_id" | "assunto_id" | "nivel" | "pergunta"
      >[];
    },
  });

  const { data: questoes = [] } = useQuery({
    queryKey: ["questoes", materiaId],
    enabled: Boolean(materiaId),
    queryFn: async () => {
      const { data, error } = await supabase
        .from("questoes")
        .select("id, materia_id, assunto_id, tipo, nivel, enunciado")
        .eq("materia_id", materiaId!);
      if (error) throw error;
      return (data ?? []) as Pick<
        Questao,
        "id" | "materia_id" | "assunto_id" | "tipo" | "nivel" | "enunciado"
      >[];
    },
  });

  const { data: profile } = useQuery({
    queryKey: ["profile", user?.id],
    enabled: Boolean(user?.id),
    queryFn: async () => {
      const { data, error } = await supabase
        .from("profiles")
        .select("*")
        .eq("id", user!.id)
        .single();
      if (error) throw error;
      return data as Profile;
    },
  });

  const enabledActivities =
    profile?.enabled_activities && profile.enabled_activities.length > 0
      ? profile.enabled_activities
      : ALL_ATIVIDADE_TIPOS;

  const visibleAssuntoAtividades = useMemo(
    () =>
      ASSUNTO_ATIVIDADES.filter((a) => enabledActivities.includes(a.tipo)),
    [enabledActivities],
  );

  const assuntoSlugMap = useMemo(
    () => buildAssuntoSlugMap(assuntos),
    [assuntos],
  );

  const itemCountsMap = useMemo(() => {
    const map = new Map<string, number>();
    const inc = (
      assuntoId: string | null,
      tipo: AssuntoAtividadeTipo,
      nivel: AtividadeNivel,
    ) => {
      if (!assuntoId) return;
      const key = `${assuntoId}:${tipo}:${nivel}`;
      map.set(key, (map.get(key) ?? 0) + 1);
    };
    for (const fc of flashcards) inc(fc.assunto_id, "flashcard", fc.nivel);
    for (const fl of flipcards) inc(fl.assunto_id, "flipcard", fl.nivel);
    for (const q of questoes) {
      inc(
        q.assunto_id,
        q.tipo === "multipla_escolha" ? "quiz" : "quiz_escrito",
        q.nivel,
      );
    }
    return map;
  }, [flashcards, flipcards, questoes]);

  const buildAssuntoRows = (assuntoId: string) => {
    const rows: Array<{
      tipo: AssuntoAtividadeTipo;
      label: string;
      routeSlug: string;
      nivel: AtividadeNivel;
      quantidade: number;
    }> = [];

    for (const act of visibleAssuntoAtividades) {
      for (const nivel of NIVEIS) {
        const qty = itemCountsMap.get(`${assuntoId}:${act.tipo}:${nivel}`) ?? 0;
        if (qty > 0) {
          rows.push({
            tipo: act.tipo,
            label: act.label,
            routeSlug: act.routeSlug,
            nivel,
            quantidade: qty,
          });
        }
      }
    }
    return rows;
  };

  if (loadingMaterias) {
    return (
      <div className="space-y-4">
        <div className="h-14 animate-pulse rounded-xl bg-muted/40" />
        <div className="h-48 animate-pulse rounded-xl bg-muted/40" />
      </div>
    );
  }

  if (!materia || !materiaId) {
    return (
      <Card className="border-dashed">
        <CardContent className="flex flex-col items-center justify-center py-12 text-center">
          <BookOpen className="mb-3 h-10 w-10 text-muted-foreground" />
          <h1 className="text-lg font-semibold">Matéria não encontrada</h1>
          <Button asChild className="mt-4">
            <Link to="/estudo">Voltar para Estudo</Link>
          </Button>
        </CardContent>
      </Card>
    );
  }

  const slugOrId = canonicalSlug ?? materiaId;

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div className="flex items-start gap-3">
          <Button
            variant="ghost"
            size="icon"
            asChild
            className="mt-0.5 shrink-0"
          >
            <Link to="/estudo" aria-label="Voltar para Estudo">
              <ArrowLeft className="h-4 w-4" />
            </Link>
          </Button>
          <div className="space-y-1">
            <div className="flex items-center gap-2.5">
              <span
                className="h-3.5 w-3.5 shrink-0 rounded-full"
                style={{ backgroundColor: materia.cor }}
              />
              <h1 className="text-2xl font-bold tracking-tight">
                {materia.nome}
              </h1>
            </div>
            {materia.descricao && (
              <p className="text-sm text-muted-foreground">
                {materia.descricao}
              </p>
            )}
            <div className="flex flex-wrap gap-2 pt-1">
              <Badge variant="secondary" className="font-normal">
                {assuntos.length}{" "}
                {assuntos.length === 1 ? "assunto" : "assuntos"}
              </Badge>
              <Badge variant="outline" className="font-normal">
                {flashcards.length} flashcards
              </Badge>
              <Badge variant="outline" className="font-normal">
                {flipcards.length} flipcards
              </Badge>
              <Badge variant="outline" className="font-normal">
                {questoes.length} questões
              </Badge>
            </div>
          </div>
        </div>

        <div className="flex shrink-0 flex-wrap items-center gap-2">
          {enabledActivities.includes("simulado") && (
            <Button variant="outline" asChild>
              <Link to={`/atividades/simulado?materia=${materiaId}`}>
                <ActivityIcon
                  tipo="simulado"
                  className="h-4 w-4"
                  colored={false}
                />
                Simulado
              </Link>
            </Button>
          )}
          <Button asChild>
            <Link to={`/estudo/${slugOrId}/estudar`}>
              <BookOpen className="h-4 w-4" />
              Estudar Matéria
            </Link>
          </Button>
        </div>
      </div>

      <section className="space-y-3">
        <h2 className="text-lg font-semibold">Assuntos ({assuntos.length})</h2>
        {assuntos.length === 0 ? (
          <Card className="border-dashed">
            <CardContent className="flex flex-col items-center justify-center py-10 text-center">
              <p className="text-sm text-muted-foreground">
                Nenhum assunto disponível nesta matéria ainda.
              </p>
            </CardContent>
          </Card>
        ) : (
          <div className="space-y-3">
            {assuntos.map((a) => {
              const rows = buildAssuntoRows(a.id);
              const isExpanded = Boolean(expandedAssuntos[a.id]);
              const totalAtividades = rows.reduce(
                (sum, r) => sum + r.quantidade,
                0,
              );
              const assuntoSlug = assuntoSlugMap.get(a.id) ?? a.id;

              return (
                <Card key={a.id}>
                  <CardHeader className="px-4 py-3">
                    <div className="flex items-start justify-between gap-2">
                      <button
                        type="button"
                        aria-expanded={isExpanded}
                        onClick={() => toggleAssuntoActivities(a.id)}
                        className="group min-w-0 flex-1 cursor-pointer rounded-md text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                      >
                        <div className="flex items-start gap-2">
                          {isExpanded ? (
                            <ChevronDown className="mt-0.5 h-4 w-4 shrink-0 text-muted-foreground transition-colors group-hover:text-foreground" />
                          ) : (
                            <ChevronRight className="mt-0.5 h-4 w-4 shrink-0 text-muted-foreground transition-colors group-hover:text-foreground" />
                          )}
                          <div className="min-w-0 flex-1">
                            <CardTitle className="text-sm font-semibold leading-snug">
                              {a.titulo}
                            </CardTitle>
                            {a.descricao &&
                              a.descricao.trim() !== a.titulo.trim() && (
                                <StudyMarkdown
                                  content={a.descricao}
                                  compact
                                  className="mt-1.5"
                                />
                              )}
                          </div>
                        </div>
                      </button>

                      <div className="flex shrink-0 items-center gap-1">
                        <Tooltip content="Estudar assunto">
                          <Button
                            variant="ghost"
                            size="icon"
                            className="h-7 w-7 shrink-0 text-primary hover:bg-primary/10"
                            asChild
                          >
                            <Link
                              to={`/estudo/${slugOrId}/estudar/${assuntoSlug}`}
                              aria-label={`Estudar ${a.titulo}`}
                            >
                              <BookOpen className="h-3.5 w-3.5" />
                            </Link>
                          </Button>
                        </Tooltip>
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          aria-expanded={isExpanded}
                          onClick={() => toggleAssuntoActivities(a.id)}
                          className="h-7 gap-1 px-2 text-[11px] font-normal text-muted-foreground hover:text-foreground"
                        >
                          <span>Atividades ({totalAtividades})</span>
                          {isExpanded ? (
                            <ChevronDown className="h-3.5 w-3.5" />
                          ) : (
                            <ChevronRight className="h-3.5 w-3.5" />
                          )}
                        </Button>
                      </div>
                    </div>
                  </CardHeader>

                  {isExpanded && (
                    <CardContent className="px-4 pb-3 pt-0">
                      {rows.length === 0 ? (
                        <p className="rounded-lg border border-dashed p-4 text-center text-xs text-muted-foreground">
                          Nenhuma atividade disponível para este assunto ainda.
                        </p>
                      ) : (
                        <div className="overflow-x-auto rounded-lg border">
                          <table className="w-full text-xs">
                            <thead>
                              <tr className="border-b bg-muted/40 text-left text-[11px] text-muted-foreground">
                                <th className="w-12 px-2 py-1.5 text-center font-medium">
                                  Jogar
                                </th>
                                <th className="w-14 px-2 py-1.5 text-center font-medium">
                                  Ativ.
                                </th>
                                <th className="px-2 py-1.5 font-medium">
                                  Nível
                                </th>
                                <th className="w-14 px-2 py-1.5 text-center font-medium">
                                  Qtd
                                </th>
                              </tr>
                            </thead>
                            <tbody className="divide-y">
                              {rows.map((row) => (
                                <tr
                                  key={`${row.tipo}-${row.nivel}`}
                                  className="hover:bg-muted/20"
                                >
                                  <td className="px-2 py-1 text-center">
                                    <Tooltip
                                      content={`Jogar ${row.label} (${LEVEL_LABELS[row.nivel]})`}
                                    >
                                      <Button
                                        type="button"
                                        variant="ghost"
                                        size="icon"
                                        className="h-7 w-7 text-primary"
                                        onClick={() =>
                                          navigate(
                                            `/atividades/${row.routeSlug}?materia=${materiaId}&assunto=${a.id}&nivel=${row.nivel}`,
                                          )
                                        }
                                        aria-label={`Jogar ${row.label}`}
                                      >
                                        <Play className="h-3.5 w-3.5" />
                                      </Button>
                                    </Tooltip>
                                  </td>
                                  <td className="px-2 py-1 text-center">
                                    <Tooltip content={row.label}>
                                      <span
                                        className="inline-flex h-7 w-7 items-center justify-center rounded-md bg-muted/40"
                                        aria-label={row.label}
                                      >
                                        <ActivityIcon
                                          tipo={row.tipo}
                                          className="h-4 w-4"
                                        />
                                      </span>
                                    </Tooltip>
                                  </td>
                                  <td className="px-2 py-1">
                                    <Badge
                                      variant="secondary"
                                      className="px-1.5 py-0 text-[11px] font-normal"
                                    >
                                      {LEVEL_LABELS[row.nivel]}
                                    </Badge>
                                  </td>
                                  <td className="px-2 py-1 text-center font-mono text-xs">
                                    {row.quantidade}
                                  </td>
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </div>
                      )}
                    </CardContent>
                  )}
                </Card>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
