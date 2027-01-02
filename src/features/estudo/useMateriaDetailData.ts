import { useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import { listAssuntosByMateria } from "@/data/assuntos";
import { listFlashcards, listFlipcards, listQuestoes } from "@/data/itens";
import { listMaterias } from "@/data/materias";
import { queryKeys } from "@/data/queryKeys";
import { useAuth } from "@/features/auth/AuthContext";
import { buildItemCountsMap } from "@/features/estudo/assuntoActivities";
import { useAssuntoProgress } from "@/features/estudo/useAssuntoProgress";
import { useEnabledActivities } from "@/hooks/useUserProfile";
import { resolveItemBySlugOrId } from "@/lib/slug";

export function useMateriaDetailData(materiaSlug?: string) {
  const { user } = useAuth();
  const enabledActivities = useEnabledActivities();

  const materiasQuery = useQuery({
    queryKey: queryKeys.materias.all,
    queryFn: listMaterias,
  });

  const resolvedMateria = useMemo(
    () =>
      resolveItemBySlugOrId(materiasQuery.data ?? [], materiaSlug, (m) => m.nome, {
        fallbackPrefix: "materia",
      }),
    [materiasQuery.data, materiaSlug],
  );

  const materia = resolvedMateria.item;
  const materiaId = materia?.id ?? "";

  const assuntosQuery = useQuery({
    queryKey: queryKeys.assuntos.byMateria(materiaId),
    enabled: Boolean(materiaId),
    queryFn: () => listAssuntosByMateria(materiaId),
  });

  const flashcardsQuery = useQuery({
    queryKey: queryKeys.flashcards.byMateria(materiaId),
    enabled: Boolean(materiaId),
    queryFn: () => listFlashcards({ materiaId }),
  });

  const flipcardsQuery = useQuery({
    queryKey: queryKeys.flipcards.byMateria(materiaId),
    enabled: Boolean(materiaId),
    queryFn: () => listFlipcards({ materiaId }),
  });

  const questoesQuery = useQuery({
    queryKey: queryKeys.questoes.byMateria(materiaId),
    enabled: Boolean(materiaId),
    queryFn: () => listQuestoes({ materiaId }),
  });

  const assuntos = assuntosQuery.data ?? [];
  const assuntoIds = useMemo(() => assuntos.map((a) => a.id), [assuntos]);
  const progressHook = useAssuntoProgress(user?.id, assuntoIds);

  const countsMap = useMemo(
    () =>
      buildItemCountsMap({
        flashcards: flashcardsQuery.data ?? [],
        flipcards: flipcardsQuery.data ?? [],
        questoes: questoesQuery.data ?? [],
      }),
    [flashcardsQuery.data, flipcardsQuery.data, questoesQuery.data],
  );

  return {
    loadingMaterias: materiasQuery.isLoading,
    resolvedMateria,
    materia,
    assuntos,
    flashcards: flashcardsQuery.data ?? [],
    flipcards: flipcardsQuery.data ?? [],
    questoes: questoesQuery.data ?? [],
    enabledActivities,
    countsMap,
    progressHook,
  };
}
