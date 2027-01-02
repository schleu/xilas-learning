import { useEffect, useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import { BookOpen } from "lucide-react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { CardSkeleton } from "@/components/feedback/CardSkeleton";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { listAssuntosByMateria } from "@/data/assuntos";
import { listFlashcards, listFlipcards, listQuestoes } from "@/data/itens";
import { listMaterias } from "@/data/materias";
import { queryKeys } from "@/data/queryKeys";
import { useAuth } from "@/features/auth/AuthContext";
import { StudyWorkspace } from "@/features/estudo/StudyWorkspace";
import { useAssuntoProgress } from "@/features/estudo/useAssuntoProgress";
import { usePageTitle } from "@/hooks/usePageTitle";
import { useEnabledActivities } from "@/hooks/useUserProfile";
import { buildAssuntoSlugMap, resolveItemBySlugOrId } from "@/lib/slug";

export function MateriaEstudoPage() {
  const { materiaSlug, assuntoSlug } = useParams<{
    materiaSlug?: string;
    assuntoSlug?: string;
  }>();
  const navigate = useNavigate();
  const { user } = useAuth();
  const enabledActivities = useEnabledActivities();

  const { data: allMaterias = [], isLoading: loadingMaterias } = useQuery({
    queryKey: queryKeys.materias.all,
    queryFn: listMaterias,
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
  const canonicalMateriaSlug = resolvedMateria.slug;
  usePageTitle(materia ? `Estudar — ${materia.nome}` : null);

  const { data: assuntos = [], isLoading: loadingAssuntos } = useQuery({
    queryKey: queryKeys.assuntos.byMateria(materiaId ?? ""),
    enabled: Boolean(materiaId),
    queryFn: () => listAssuntosByMateria(materiaId!),
  });

  const { data: flashcards = [] } = useQuery({
    queryKey: queryKeys.flashcards.byMateria(materiaId ?? ""),
    enabled: Boolean(materiaId),
    queryFn: () => listFlashcards({ materiaId: materiaId! }),
  });

  const { data: flipcards = [] } = useQuery({
    queryKey: queryKeys.flipcards.byMateria(materiaId ?? ""),
    enabled: Boolean(materiaId),
    queryFn: () => listFlipcards({ materiaId: materiaId! }),
  });

  const { data: questoes = [] } = useQuery({
    queryKey: queryKeys.questoes.byMateria(materiaId ?? ""),
    enabled: Boolean(materiaId),
    queryFn: () => listQuestoes({ materiaId: materiaId! }),
  });

  const assuntoIds = useMemo(() => assuntos.map((a) => a.id), [assuntos]);
  const progressHook = useAssuntoProgress(user?.id, assuntoIds);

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
    return assuntos[0] ?? null;
  }, [assuntos, assuntoSlug]);

  useEffect(() => {
    if (loadingMaterias || loadingAssuntos || !canonicalMateriaSlug) return;
    if (selectedAssunto) {
      const targetAssuntoSlug = assuntoSlugMap.get(selectedAssunto.id);
      if (
        targetAssuntoSlug &&
        (materiaSlug !== canonicalMateriaSlug || assuntoSlug !== targetAssuntoSlug)
      ) {
        navigate(`/estudo/${canonicalMateriaSlug}/estudar/${targetAssuntoSlug}`, {
          replace: true,
        });
      }
      return;
    }
    if (
      assuntos.length === 0 &&
      (materiaSlug !== canonicalMateriaSlug || Boolean(assuntoSlug))
    ) {
      navigate(`/estudo/${canonicalMateriaSlug}/estudar`, { replace: true });
    }
  }, [
    loadingMaterias,
    loadingAssuntos,
    canonicalMateriaSlug,
    materiaSlug,
    assuntoSlug,
    selectedAssunto,
    assuntos.length,
    assuntoSlugMap,
    navigate,
  ]);

  if (loadingMaterias || (Boolean(materiaId) && loadingAssuntos)) {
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

  return (
    <StudyWorkspace
      backTo={`/estudo/${canonicalMateriaSlug ?? materia.id}`}
      backLabel={`Voltar para ${materia.nome}`}
      title={materia.nome}
      titleLeading={
        <span
          className="h-3.5 w-3.5 shrink-0 rounded-full"
          style={{ backgroundColor: materia.cor }}
        />
      }
      materias={[materia]}
      assuntos={assuntos}
      flashcards={flashcards}
      flipcards={flipcards}
      questoes={questoes}
      enabledActivities={enabledActivities}
      selectedAssunto={selectedAssunto}
      onSelectAssunto={(assuntoId) => {
        const nextSlug = assuntoSlugMap.get(assuntoId) ?? assuntoId;
        navigate(`/estudo/${canonicalMateriaSlug ?? materia.id}/estudar/${nextSlug}`);
      }}
      getMateriaHref={(mid) =>
        mid === materia.id ? `/estudo/${canonicalMateriaSlug ?? mid}` : `/estudo/${mid}`
      }
      estudadoByAssuntoId={progressHook.estudadoByAssuntoId}
      progressByAssuntoId={progressHook.progressByAssuntoId}
      pendingAssuntoProgressId={progressHook.pendingAssuntoId}
      onToggleAssuntoEstudado={
        user ? progressHook.toggleAssuntoEstudado : undefined
      }
      onTransitionAssunto={user ? progressHook.transitionAssunto : undefined}
    />
  );
}
