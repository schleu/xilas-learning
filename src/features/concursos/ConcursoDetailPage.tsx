import { useEffect, useMemo, useRef, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  ArrowLeft,
  Banknote,
  BookOpen,
  Building2,
  Calendar,
  CalendarClock,
  CheckCircle2,
  Circle,
  Clock,
  ExternalLink,
  Link2,
  Loader2,
  Pencil,
} from "lucide-react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { ConcursoConteudosCard } from "@/features/concursos/ConcursoConteudosCard";
import {
  formatConcursoCurrency as formatCurrency,
  formatConcursoDate as formatDate,
  formatPeriodoInscricao,
} from "@/features/concursos/concursoFormat";
import {
  buildMateriaSlugMap,
  CONCURSO_RESERVED_SLUGS,
  resolveItemBySlugOrId,
} from "@/lib/slug";
import { supabase } from "@/lib/supabase";
import type { Concurso, ConteudoProgramatico, Materia } from "@/types/database";

export function ConcursoDetailPage() {
  const { concursoSlug } = useParams<{ concursoSlug: string }>();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const pendingRef = useRef(false);
  const [isUpdatingInscricao, setIsUpdatingInscricao] = useState(false);

  const { data: allConcursos = [], isLoading: loadingConcursos } = useQuery({
    queryKey: ["concursos"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("concursos")
        .select("*")
        .order("data_prova", { ascending: true, nullsFirst: false });
      if (error) throw error;
      return (data ?? []) as Concurso[];
    },
  });

  const resolved = useMemo(
    () =>
      resolveItemBySlugOrId(allConcursos, concursoSlug, (c) => c.titulo, {
        reserved: CONCURSO_RESERVED_SLUGS,
        fallbackPrefix: "concurso",
      }),
    [allConcursos, concursoSlug],
  );

  const id = resolved.item?.id;
  const canonicalSlug = resolved.slug;

  useEffect(() => {
    if (resolved.matchedById && canonicalSlug) {
      navigate(`/concursos/${canonicalSlug}`, { replace: true });
    }
  }, [resolved.matchedById, canonicalSlug, navigate]);

  const { data: detailData, isLoading: loadingDetail } = useQuery({
    queryKey: ["concurso", id],
    enabled: Boolean(id),
    queryFn: async () => {
      const [
        { data: concurso, error: cErr },
        { data: conteudos, error: iErr },
        { data: allMaterias, error: mErr },
      ] = await Promise.all([
        supabase.from("concursos").select("*").eq("id", id!).single(),
        supabase
          .from("conteudos_programaticos")
          .select("*")
          .eq("concurso_id", id!)
          .order("ordem", { ascending: true }),
        supabase
          .from("materias")
          .select("*")
          .order("nome", { ascending: true }),
      ]);
      if (cErr) throw cErr;
      if (iErr) throw iErr;
      if (mErr) throw mErr;
      return {
        concurso: concurso as Concurso,
        conteudos: (conteudos ?? []) as ConteudoProgramatico[],
        allMaterias: (allMaterias ?? []) as Materia[],
      };
    },
  });

  const toggleInscricao = useMutation({
    mutationFn: async (nextValue: boolean) => {
      if (!id) throw new Error("Concurso inválido.");
      const { error } = await supabase
        .from("concursos")
        .update({ inscricao_feita: nextValue })
        .eq("id", id);
      if (error) throw error;
    },
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["concursos"] }),
        queryClient.invalidateQueries({ queryKey: ["concurso", id] }),
      ]);
      toast.success("Status de inscrição atualizado!");
    },
    onError: (err) => {
      toast.error(
        err instanceof Error ? err.message : "Erro ao atualizar inscrição.",
      );
    },
    onSettled: () => {
      pendingRef.current = false;
      setIsUpdatingInscricao(false);
    },
  });

  const handleToggleInscricao = () => {
    if (!concurso || pendingRef.current || isUpdatingInscricao) return;
    pendingRef.current = true;
    setIsUpdatingInscricao(true);
    toggleInscricao.mutate(!concurso.inscricao_feita);
  };

  const concurso = detailData?.concurso ?? resolved.item ?? null;
  const conteudos = detailData?.conteudos ?? [];
  const allMaterias = detailData?.allMaterias ?? [];

  const linkedMaterias = useMemo(
    () => (id ? allMaterias.filter((m) => m.concurso_id === id) : []),
    [allMaterias, id],
  );
  const materiaSlugMap = useMemo(
    () => buildMateriaSlugMap(allMaterias),
    [allMaterias],
  );
  const materiaById = useMemo(
    () => new Map(allMaterias.map((m) => [m.id, m])),
    [allMaterias],
  );

  if (loadingConcursos || (Boolean(id) && loadingDetail && !detailData)) {
    return (
      <div className="space-y-4">
        <div className="h-14 animate-pulse rounded-xl bg-muted/40" />
        <div className="h-28 animate-pulse rounded-xl bg-muted/40" />
        <div className="h-64 animate-pulse rounded-xl bg-muted/40" />
      </div>
    );
  }

  if (!concurso || !id) {
    return (
      <Card className="border-dashed">
        <CardContent className="flex flex-col items-center justify-center py-12 text-center">
          <BookOpen className="mb-3 h-10 w-10 text-muted-foreground" />
          <h1 className="text-lg font-semibold">Concurso não encontrado</h1>
          <Button asChild className="mt-4">
            <Link to="/concursos">Voltar para Concursos</Link>
          </Button>
        </CardContent>
      </Card>
    );
  }

  const slugOrId = canonicalSlug ?? id;

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
        <div className="flex items-start gap-3">
          <Button variant="ghost" size="icon" asChild className="mt-0.5 shrink-0">
            <Link to="/concursos" aria-label="Voltar para Concursos">
              <ArrowLeft className="h-4 w-4" />
            </Link>
          </Button>
          <div className="min-w-0 space-y-1.5">
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-2xl font-bold tracking-tight">
                {concurso.titulo}
              </h1>
              <Badge variant={concurso.inscricao_feita ? "default" : "secondary"}>
                {concurso.inscricao_feita ? "Inscrito" : "Inscrição pendente"}
              </Badge>
            </div>
            <p className="flex items-center gap-1.5 text-sm text-muted-foreground">
              <Building2 className="h-4 w-4 shrink-0" />
              <span>Banca: {concurso.banca_examinadora || "-"}</span>
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={isUpdatingInscricao}
            onClick={handleToggleInscricao}
          >
            {isUpdatingInscricao ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : concurso.inscricao_feita ? (
              <CheckCircle2 className="h-4 w-4 text-emerald-600" />
            ) : (
              <Circle className="h-4 w-4" />
            )}
            {concurso.inscricao_feita ? "Inscrição feita" : "Marcar inscrito"}
          </Button>
          <Button size="sm" asChild>
            <Link to={`/concursos/${slugOrId}/estudar`}>
              <BookOpen className="h-4 w-4" />
              Estudar
            </Link>
          </Button>
          <Button variant="outline" size="sm" asChild>
            <Link to={`/concursos/${slugOrId}/editar`}>
              <Pencil className="h-4 w-4" />
              Editar
            </Link>
          </Button>
        </div>
      </div>

      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-base">Informações Principais</CardTitle>
        </CardHeader>
        <CardContent className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <div className="rounded-lg border bg-muted/30 p-3">
            <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
              <Calendar className="h-3.5 w-3.5 text-primary" />
              Prova
            </div>
            <p className="mt-1 text-sm font-medium">
              {formatDate(concurso.data_prova)}
              {concurso.horario_prova ? ` (${concurso.horario_prova})` : ""}
            </p>
            {concurso.tempo_prova && (
              <p className="mt-0.5 flex items-center gap-1 text-xs text-muted-foreground">
                <Clock className="h-3 w-3" />
                Duração: {concurso.tempo_prova}
              </p>
            )}
          </div>

          <div className="rounded-lg border bg-muted/30 p-3">
            <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
              <CalendarClock className="h-3.5 w-3.5 text-amber-500" />
              Inscrição
            </div>
            <p className="mt-1 text-sm font-medium">
              {formatPeriodoInscricao(
                concurso.data_inscricao_inicio,
                concurso.data_inscricao_fim,
              )}
            </p>
          </div>

          <div className="rounded-lg border bg-muted/30 p-3">
            <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
              <Banknote className="h-3.5 w-3.5 text-emerald-600" />
              Valor
            </div>
            <p className="mt-1 text-sm font-medium">
              {formatCurrency(concurso.valor)}
            </p>
          </div>

          <div className="rounded-lg border bg-muted/30 p-3">
            <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
              <ExternalLink className="h-3.5 w-3.5 text-primary" />
              Edital
            </div>
            <p className="mt-1 text-sm font-medium">
              {concurso.edital_url ? (
                <a
                  href={concurso.edital_url}
                  target="_blank"
                  rel="noreferrer"
                  className="text-primary hover:underline"
                >
                  Ver edital
                </a>
              ) : (
                "-"
              )}
            </p>
            {concurso.source_url && (
              <a
                href={concurso.source_url}
                target="_blank"
                rel="noreferrer"
                className="mt-0.5 flex items-center gap-1 text-xs text-muted-foreground hover:text-primary hover:underline"
              >
                <Link2 className="h-3 w-3" />
                Página de origem
              </a>
            )}
          </div>
        </CardContent>
      </Card>

      {(concurso.descricao ||
        concurso.criterios_desempate ||
        concurso.edital_resumo) && (
        <div className="grid gap-4 md:grid-cols-2">
          {concurso.descricao && (
            <Card className="md:col-span-2">
              <CardHeader className="pb-2">
                <CardTitle className="text-base">Descrição</CardTitle>
              </CardHeader>
              <CardContent>
                <p className="whitespace-pre-line text-sm text-muted-foreground">
                  {concurso.descricao}
                </p>
              </CardContent>
            </Card>
          )}
          {concurso.criterios_desempate && (
            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-base">Critérios de Desempate</CardTitle>
              </CardHeader>
              <CardContent>
                <p className="whitespace-pre-line text-sm text-muted-foreground">
                  {concurso.criterios_desempate}
                </p>
              </CardContent>
            </Card>
          )}
          {concurso.edital_resumo && (
            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-base">Notas do Edital</CardTitle>
              </CardHeader>
              <CardContent>
                <p className="whitespace-pre-line text-sm text-muted-foreground">
                  {concurso.edital_resumo}
                </p>
              </CardContent>
            </Card>
          )}
        </div>
      )}

      {linkedMaterias.length > 0 && (
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-base">
              Matérias Vinculadas ({linkedMaterias.length})
            </CardTitle>
          </CardHeader>
          <CardContent className="flex flex-wrap gap-2">
            {linkedMaterias.map((materia) => (
              <Button key={materia.id} variant="outline" size="sm" asChild>
                <Link to={`/estudo/${materiaSlugMap.get(materia.id) ?? materia.id}`}>
                  <span
                    className="h-2.5 w-2.5 rounded-full"
                    style={{ backgroundColor: materia.cor }}
                  />
                  {materia.nome}
                </Link>
              </Button>
            ))}
          </CardContent>
        </Card>
      )}

      <ConcursoConteudosCard
        conteudos={conteudos}
        materiaById={materiaById}
        materiaSlugMap={materiaSlugMap}
      />
    </div>
  );
}
