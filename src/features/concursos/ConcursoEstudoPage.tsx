import { useEffect, useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import { BookOpen, Building2, Calendar } from "lucide-react";
import { Link, useNavigate, useParams, useSearchParams } from "react-router-dom";
import { CardSkeleton } from "@/components/feedback/CardSkeleton";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { listAssuntosByIds, listAssuntosCatalogIndex } from "@/data/assuntos";
import { listConcursos, listConteudosByConcurso } from "@/data/concursos";
import { listActivityItemsByMaterias } from "@/data/itens";
import { listMaterias } from "@/data/materias";
import { queryKeys } from "@/data/queryKeys";
import { useAuth } from "@/features/auth/AuthContext";
import { formatConcursoDate } from "@/features/concursos/concursoFormat";
import { resolveConcursoStudyCatalog } from "@/features/concursos/conteudoMatcher";
import { StudyWorkspace } from "@/features/estudo/StudyWorkspace";
import { useAssuntoProgress } from "@/features/estudo/useAssuntoProgress";
import { ConcursoCronogramaTab } from "@/features/plano/ConcursoCronogramaTab";
import { usePageTitle } from "@/hooks/usePageTitle";
import { useEnabledActivities } from "@/hooks/useUserProfile";
import {
  buildAssuntoSlugMap,
  buildMateriaSlugMap,
  CONCURSO_RESERVED_SLUGS,
  resolveItemBySlugOrId,
} from "@/lib/slug";

export function ConcursoEstudoPage() {
  const { concursoSlug, assuntoSlug } = useParams<{
    concursoSlug?: string;
    assuntoSlug?: string;
  }>();
  const [searchParams, setSearchParams] = useSearchParams();
  const navigate = useNavigate();
  const { user } = useAuth();
  const enabledActivities = useEnabledActivities();

  const legacyAssuntoParam = searchParams.get("assunto") ?? "";
  const activeTab =
    searchParams.get("tab") === "cronograma" ? "cronograma" : "estudar";

  const { data: allConcursos = [], isLoading: loadingConcursos } = useQuery({
    queryKey: queryKeys.concursos.all,
    queryFn: listConcursos,
  });

  const resolvedConcurso = useMemo(
    () =>
      resolveItemBySlugOrId(allConcursos, concursoSlug, (c) => c.titulo, {
        reserved: CONCURSO_RESERVED_SLUGS,
        fallbackPrefix: "concurso",
      }),
    [allConcursos, concursoSlug],
  );

  const concurso = resolvedConcurso.item;
  const id = concurso?.id;
  const canonicalConcursoSlug = resolvedConcurso.slug;
  usePageTitle(concurso ? `Estudar — ${concurso.titulo}` : null);

  const { data: allMaterias = [], isLoading: loadingAllMaterias } = useQuery({
    queryKey: queryKeys.materias.all,
    queryFn: listMaterias,
  });

  const { data: allAssuntos = [], isLoading: loadingAllAssuntos } = useQuery({
    queryKey: queryKeys.assuntos.catalogIndex,
    queryFn: listAssuntosCatalogIndex,
  });

  const allMateriaSlugMap = useMemo(
    () => buildMateriaSlugMap(allMaterias),
    [allMaterias],
  );

  const { data: conteudos = [], isLoading: loadingConteudos } = useQuery({
    queryKey: queryKeys.concursos.conteudos(id ?? ""),
    enabled: Boolean(id),
    queryFn: () => listConteudosByConcurso(id!),
  });

  const catalogReady =
    Boolean(id) &&
    !loadingConteudos &&
    !loadingAllMaterias &&
    !loadingAllAssuntos;

  const studyCatalog = useMemo(
    () =>
      resolveConcursoStudyCatalog({
        concursoId: id ?? "",
        conteudos,
        allMaterias,
        allAssuntos,
      }),
    [id, conteudos, allMaterias, allAssuntos],
  );

  const materias = studyCatalog.workspaceMaterias;
  const materiaIds = useMemo(() => materias.map((m) => m.id), [materias]);
  const workspaceAssuntoIds = useMemo(
    () => studyCatalog.workspaceAssuntos.map((a) => a.id),
    [studyCatalog.workspaceAssuntos],
  );
  const idsKey = workspaceAssuntoIds.join(",");

  const progressHook = useAssuntoProgress(user?.id, workspaceAssuntoIds);

  const { data: assuntos = [], isLoading: loadingAssuntos } = useQuery({
    queryKey: queryKeys.assuntos.byIds(idsKey),
    enabled: catalogReady && workspaceAssuntoIds.length > 0,
    queryFn: () => listAssuntosByIds(workspaceAssuntoIds),
  });

  const { data: activityData } = useQuery({
    queryKey: queryKeys.questoes.byMaterias(materiaIds.join(",")),
    enabled: materiaIds.length > 0,
    queryFn: () => listActivityItemsByMaterias(materiaIds),
  });

  const assuntoSlugMap = useMemo(
    () => buildAssuntoSlugMap(assuntos),
    [assuntos],
  );

  const selectedAssunto = useMemo(() => {
    if (assuntos.length === 0) return null;
    if (assuntoSlug) {
      const byRoute = resolveItemBySlugOrId(
        assuntos,
        assuntoSlug,
        (a) => a.titulo,
        { fallbackPrefix: "assunto" },
      );
      if (byRoute.item) return byRoute.item;
    }
    if (legacyAssuntoParam) {
      const byLegacy = resolveItemBySlugOrId(
        assuntos,
        legacyAssuntoParam,
        (a) => a.titulo,
        { fallbackPrefix: "assunto" },
      );
      if (byLegacy.item) return byLegacy.item;
    }
    return assuntos[0] ?? null;
  }, [assuntos, assuntoSlug, legacyAssuntoParam]);

  useEffect(() => {
    if (
      loadingConcursos ||
      !catalogReady ||
      loadingAssuntos ||
      !canonicalConcursoSlug ||
      activeTab === "cronograma"
    ) {
      return;
    }

    if (selectedAssunto) {
      const targetAssuntoSlug = assuntoSlugMap.get(selectedAssunto.id);
      if (
        targetAssuntoSlug &&
        (concursoSlug !== canonicalConcursoSlug ||
          assuntoSlug !== targetAssuntoSlug ||
          Boolean(legacyAssuntoParam))
      ) {
        navigate(
          `/concursos/${canonicalConcursoSlug}/estudar/${targetAssuntoSlug}`,
          { replace: true },
        );
      }
      return;
    }

    if (
      assuntos.length === 0 &&
      (concursoSlug !== canonicalConcursoSlug ||
        Boolean(assuntoSlug) ||
        Boolean(legacyAssuntoParam))
    ) {
      navigate(`/concursos/${canonicalConcursoSlug}/estudar`, {
        replace: true,
      });
    }
  }, [
    loadingConcursos,
    catalogReady,
    loadingAssuntos,
    canonicalConcursoSlug,
    concursoSlug,
    assuntoSlug,
    legacyAssuntoParam,
    selectedAssunto,
    assuntos.length,
    assuntoSlugMap,
    navigate,
    activeTab,
  ]);

  const handleSelectAssunto = (assuntoId: string) => {
    const nextSlug = assuntoSlugMap.get(assuntoId) ?? assuntoId;
    navigate(
      `/concursos/${canonicalConcursoSlug ?? concursoSlug}/estudar/${nextSlug}`,
    );
  };

  if (loadingConcursos || (Boolean(id) && !catalogReady)) {
    return (
      <div className="grid gap-6 lg:grid-cols-12">
        <div className="lg:col-span-8">
          <CardSkeleton lines={6} />
        </div>
        <div className="lg:col-span-4">
          <CardSkeleton lines={6} />
        </div>
      </div>
    );
  }

  if (!concurso) {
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

  return (
    <Tabs
      value={activeTab}
      onValueChange={(next) => {
        const nextParams = new URLSearchParams(searchParams);
        if (next === "cronograma") nextParams.set("tab", "cronograma");
        else nextParams.delete("tab");
        setSearchParams(nextParams, { replace: true });
      }}
      className="space-y-4"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <TabsList>
          <TabsTrigger value="estudar">Estudar</TabsTrigger>
          <TabsTrigger value="cronograma">Cronograma</TabsTrigger>
        </TabsList>
      </div>

      <TabsContent value="estudar" className="mt-0">
        <StudyWorkspace
          backTo="/concursos"
          backLabel="Voltar para Concursos"
          title={concurso.titulo}
          headerBadges={
            <>
              {concurso.banca_examinadora && (
                <Badge variant="secondary" className="gap-1 font-normal">
                  <Building2 className="h-3 w-3" />
                  Banca: {concurso.banca_examinadora}
                </Badge>
              )}
              {concurso.data_prova && (
                <Badge variant="outline" className="gap-1 font-normal">
                  <Calendar className="h-3 w-3" />
                  Prova: {formatConcursoDate(concurso.data_prova)}
                </Badge>
              )}
            </>
          }
          headerActions={
            <Button variant="outline" size="sm" asChild>
              <Link to={`/concursos/${canonicalConcursoSlug ?? id}`}>
                Ver Concurso
              </Link>
            </Button>
          }
          materias={materias}
          catalogMateriaIds={studyCatalog.catalogMatchedMateriaIds}
          assuntos={assuntos}
          flashcards={activityData?.flashcards ?? []}
          flipcards={activityData?.flipcards ?? []}
          questoes={activityData?.questoes ?? []}
          enabledActivities={enabledActivities}
          selectedAssunto={selectedAssunto}
          onSelectAssunto={handleSelectAssunto}
          getMateriaHref={(mid) =>
            `/estudo/${allMateriaSlugMap.get(mid) ?? mid}`
          }
          unlinkedConteudos={studyCatalog.unlinkedConteudos}
          estudadoByAssuntoId={progressHook.estudadoByAssuntoId}
          progressByAssuntoId={progressHook.progressByAssuntoId}
          pendingAssuntoProgressId={progressHook.pendingAssuntoId}
          onToggleAssuntoEstudado={
            user ? progressHook.toggleAssuntoEstudado : undefined
          }
          onTransitionAssunto={user ? progressHook.transitionAssunto : undefined}
          emptyStateExtraActions={
            <Button variant="outline" asChild>
              <Link to="/estudo">Ir para Estudo</Link>
            </Button>
          }
        />
      </TabsContent>

      <TabsContent value="cronograma" className="mt-0">
        <ConcursoCronogramaTab
          concursoId={concurso.id}
          concursoSlug={canonicalConcursoSlug ?? concurso.id}
          dataProva={concurso.data_prova}
          assuntos={assuntos}
          materias={materias}
          assuntoSlugMap={assuntoSlugMap}
          estudadoByAssuntoId={progressHook.estudadoByAssuntoId}
          onMarkAssuntoStudied={(aid) =>
            progressHook.transitionAssunto(aid, { type: "mark_studied" })
          }
        />
      </TabsContent>
    </Tabs>
  );
}
