import { useEffect, useMemo, useState } from "react";
import {
  ArrowLeft,
  BookOpen,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  Play,
} from "lucide-react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { CardSkeleton } from "@/components/feedback/CardSkeleton";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { StudyMarkdown } from "@/components/ui/study-markdown";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { LEVEL_LABELS } from "@/features/atividades/shared/scoring";
import { buildAssuntoActivityRows } from "@/features/estudo/assuntoActivities";
import { AssuntoActivitiesTable } from "@/features/estudo/components/AssuntoActivitiesTable";
import { useMateriaDetailData } from "@/features/estudo/useMateriaDetailData";
import { ASSUNTO_STATUS_META } from "@/features/progresso/assuntoProgress";
import { usePageTitle } from "@/hooks/usePageTitle";
import { buildAssuntoSlugMap } from "@/lib/slug";
import { cn } from "@/lib/utils";

export function MateriaDetailPage() {
  const { materiaSlug } = useParams<{ materiaSlug?: string }>();
  const navigate = useNavigate();
  const [expandedAssuntos, setExpandedAssuntos] = useState<
    Record<string, boolean>
  >({});

  const {
    loadingMaterias,
    resolvedMateria,
    materia,
    assuntos,
    flashcards,
    flipcards,
    questoes,
    enabledActivities,
    countsMap,
    progressHook,
  } = useMateriaDetailData(materiaSlug);

  usePageTitle(materia?.nome ?? null);

  useEffect(() => {
    if (resolvedMateria.matchedById && resolvedMateria.slug) {
      navigate(`/estudo/${resolvedMateria.slug}`, { replace: true });
    }
  }, [resolvedMateria.matchedById, resolvedMateria.slug, navigate]);

  const assuntoSlugMap = useMemo(
    () => buildAssuntoSlugMap(assuntos),
    [assuntos],
  );
  const assuntoTitleMap = useMemo(
    () => new Map(assuntos.map((a) => [a.id, a.titulo])),
    [assuntos],
  );

  if (loadingMaterias) {
    return (
      <div className="space-y-4">
        <CardSkeleton lines={2} />
        <CardSkeleton lines={4} />
      </div>
    );
  }

  if (!materia) {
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

  const studiedCount = assuntos.filter((a) =>
    Boolean(progressHook.estudadoByAssuntoId.get(a.id)),
  ).length;
  const pct =
    assuntos.length > 0
      ? Math.round((studiedCount / assuntos.length) * 100)
      : 0;
  const canonicalSlug = resolvedMateria.slug ?? materia.id;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="space-y-1">
          <Button variant="ghost" size="sm" asChild className="-ml-2">
            <Link to="/estudo">
              <ArrowLeft className="h-4 w-4" />
              Voltar para Matérias
            </Link>
          </Button>
          <div className="flex items-center gap-2.5">
            <span
              className="h-4 w-4 shrink-0 rounded-full"
              style={{ backgroundColor: materia.cor }}
            />
            <h1 className="text-2xl font-bold tracking-tight">{materia.nome}</h1>
          </div>
          {materia.descricao && (
            <p className="max-w-2xl text-sm text-muted-foreground">
              {materia.descricao}
            </p>
          )}
        </div>

        <Button asChild>
          <Link to={`/estudo/${canonicalSlug}/estudar`}>
            <Play className="h-4 w-4" />
            Praticar Matéria
          </Link>
        </Button>
      </div>

      {assuntos.length > 0 && (
        <div className="space-y-1.5 rounded-xl border bg-card p-4">
          <div className="flex items-center justify-between text-xs">
            <span className="inline-flex items-center gap-1.5 font-medium">
              <CheckCircle2 className="h-4 w-4 text-emerald-600" />
              Progresso: {studiedCount} de {assuntos.length} estudados
            </span>
            <span className="font-semibold tabular-nums">{pct}%</span>
          </div>
          <Progress value={pct} className="h-2" />
        </div>
      )}

      <Tabs defaultValue="assuntos" className="space-y-4">
        <TabsList>
          <TabsTrigger value="assuntos">
            Assuntos ({assuntos.length})
          </TabsTrigger>
          <TabsTrigger value="flashcards">
            Flashcards ({flashcards.length})
          </TabsTrigger>
          <TabsTrigger value="flipcards">
            Flipcards ({flipcards.length})
          </TabsTrigger>
          <TabsTrigger value="questoes">
            Questões ({questoes.length})
          </TabsTrigger>
        </TabsList>

        <TabsContent value="assuntos" className="space-y-3">
          {assuntos.length === 0 ? (
            <Card className="border-dashed">
              <CardContent className="py-10 text-center text-sm text-muted-foreground">
                Nenhum assunto cadastrado para esta matéria ainda.
              </CardContent>
            </Card>
          ) : (
            assuntos.map((assunto) => {
              const isOpen = Boolean(expandedAssuntos[assunto.id]);
              const { rows, totalCount } = buildAssuntoActivityRows(
                assunto.id,
                countsMap,
                enabledActivities,
              );
              const prog = progressHook.progressByAssuntoId.get(assunto.id);
              const status = prog?.status ?? "pendente";

              return (
                <Card key={assunto.id}>
                  <CardHeader className="pb-2">
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div className="space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <Link
                            to={`/estudo/${canonicalSlug}/estudar/${
                              assuntoSlugMap.get(assunto.id) ?? assunto.id
                            }`}
                            className="font-semibold hover:text-primary hover:underline"
                          >
                            {assunto.titulo}
                          </Link>
                          <Badge
                            variant="outline"
                            className={cn(ASSUNTO_STATUS_META[status].badgeClass)}
                          >
                            {ASSUNTO_STATUS_META[status].label}
                          </Badge>
                        </div>
                        {assunto.descricao && (
                          <div className="text-xs text-muted-foreground">
                            <StudyMarkdown content={assunto.descricao} compact />
                          </div>
                        )}
                      </div>

                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        className="h-8 text-xs"
                        onClick={() =>
                          setExpandedAssuntos((p) => ({
                            ...p,
                            [assunto.id]: !isOpen,
                          }))
                        }
                      >
                        {isOpen ? (
                          <ChevronDown className="h-4 w-4" />
                        ) : (
                          <ChevronRight className="h-4 w-4" />
                        )}
                        Atividades ({totalCount})
                      </Button>
                    </div>
                  </CardHeader>
                  {isOpen && (
                    <CardContent className="pt-0">
                      <AssuntoActivitiesTable
                        materiaId={materia.id}
                        assuntoId={assunto.id}
                        rows={rows}
                      />
                    </CardContent>
                  )}
                </Card>
              );
            })
          )}
        </TabsContent>

        <TabsContent value="flashcards">
          <ItemSummaryTable
            rows={flashcards.map((fc) => ({
              id: fc.id,
              assunto: assuntoTitleMap.get(fc.assunto_id) ?? "Geral",
              preview: fc.topicos.join(" • "),
              nivel: fc.nivel,
            }))}
          />
        </TabsContent>

        <TabsContent value="flipcards">
          <ItemSummaryTable
            rows={flipcards.map((fl) => ({
              id: fl.id,
              assunto: (fl.assunto_id && assuntoTitleMap.get(fl.assunto_id)) || "Geral",
              preview: fl.pergunta,
              nivel: fl.nivel,
            }))}
          />
        </TabsContent>

        <TabsContent value="questoes">
          <ItemSummaryTable
            rows={questoes.map((q) => ({
              id: q.id,
              assunto: (q.assunto_id && assuntoTitleMap.get(q.assunto_id)) || "Geral",
              preview: q.enunciado,
              nivel: q.nivel,
            }))}
          />
        </TabsContent>
      </Tabs>
    </div>
  );
}

function ItemSummaryTable({
  rows,
}: {
  rows: Array<{ id: string; assunto: string; preview: string; nivel: keyof typeof LEVEL_LABELS }>;
}) {
  if (rows.length === 0) {
    return (
      <Card className="border-dashed">
        <CardContent className="py-8 text-center text-sm text-muted-foreground">
          Nenhum item cadastrado nesta categoria.
        </CardContent>
      </Card>
    );
  }
  return (
    <Card>
      <CardHeader className="sr-only">
        <CardTitle>Lista de itens</CardTitle>
      </CardHeader>
      <CardContent className="overflow-x-auto p-0">
        <table className="w-full text-xs">
          <thead className="border-b bg-muted/40 text-left text-muted-foreground">
            <tr>
              <th className="px-4 py-2.5 font-medium">Assunto</th>
              <th className="px-4 py-2.5 font-medium">Prévia</th>
              <th className="px-4 py-2.5 font-medium">Nível</th>
            </tr>
          </thead>
          <tbody className="divide-y">
            {rows.map((r) => (
              <tr key={r.id} className="hover:bg-muted/20">
                <td className="px-4 py-2.5 font-medium whitespace-nowrap">
                  {r.assunto}
                </td>
                <td className="max-w-md truncate px-4 py-2.5 text-muted-foreground">
                  {r.preview}
                </td>
                <td className="px-4 py-2.5">
                  <Badge variant="secondary" className="font-normal">
                    {LEVEL_LABELS[r.nivel]}
                  </Badge>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </CardContent>
    </Card>
  );
}
