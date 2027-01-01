import { useEffect, useMemo, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { BookOpen, Building2, Calendar } from "lucide-react";
import { Link, useNavigate, useParams, useSearchParams } from "react-router-dom";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { useAuth } from "@/features/auth/AuthContext";
import { normalizeSearchText } from "@/features/concursos/studyHelpers";
import { StudyWorkspace } from "@/features/estudo/StudyWorkspace";
import {
  buildAssuntoSlugMap,
  buildMateriaSlugMap,
  CONCURSO_RESERVED_SLUGS,
  resolveItemBySlugOrId,
} from "@/lib/slug";
import { supabase } from "@/lib/supabase";
import {
  ALL_ATIVIDADE_TIPOS,
  type Assunto,
  type Concurso,
  type ConteudoProgramatico,
  type Flashcard,
  type Flipcard,
  type Materia,
  type Profile,
  type Questao,
} from "@/types/database";

function formatDate(dateStr: string | null) {
  if (!dateStr) return "A definir";
  const [y, m, d] = dateStr.split("-");
  if (!y || !m || !d) return dateStr;
  return `${d}/${m}/${y}`;
}

export function ConcursoEstudoPage() {
  const { concursoSlug, assuntoSlug } = useParams<{
    concursoSlug?: string;
    assuntoSlug?: string;
  }>();
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { user } = useAuth();

  const [togglingConteudoId, setTogglingConteudoId] = useState<string | null>(
    null,
  );
  const [preparingAllIa, setPreparingAllIa] = useState(false);

  const legacyAssuntoParam = searchParams.get("assunto") ?? "";

  const { data: allConcursos = [], isLoading: loadingConcursos } = useQuery({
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

  const { data: allMaterias = [] } = useQuery({
    queryKey: ["materias"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("materias")
        .select("*")
        .order("created_at", { ascending: false });
      if (error) throw error;
      return data as Materia[];
    },
  });

  const allMateriaSlugMap = useMemo(
    () => buildMateriaSlugMap(allMaterias),
    [allMaterias],
  );

  const { data: conteudos = [], isLoading: loadingConteudos } = useQuery({
    queryKey: ["concurso-estudo-conteudos", id],
    enabled: Boolean(id),
    queryFn: async () => {
      const { data, error } = await supabase
        .from("conteudos_programaticos")
        .select("*")
        .eq("concurso_id", id!)
        .order("ordem", { ascending: true });
      if (error) throw error;
      return data as ConteudoProgramatico[];
    },
  });

  const linkedMateriaIdsFromConteudos = useMemo(
    () =>
      Array.from(
        new Set(
          conteudos
            .map((c) => c.materia_id)
            .filter((mid): mid is string => Boolean(mid)),
        ),
      ),
    [conteudos],
  );

  const { data: materias = [], isLoading: loadingMaterias } = useQuery({
    queryKey: [
      "concurso-estudo-materias",
      id,
      linkedMateriaIdsFromConteudos.join(","),
    ],
    enabled: Boolean(id) && !loadingConteudos,
    queryFn: async () => {
      let query = supabase
        .from("materias")
        .select("*")
        .order("created_at", { ascending: true });

      if (linkedMateriaIdsFromConteudos.length > 0) {
        query = query.or(
          `concurso_id.eq.${id!},id.in.(${linkedMateriaIdsFromConteudos.join(",")})`,
        );
      } else {
        query = query.eq("concurso_id", id!);
      }

      const { data, error } = await query;
      if (error) throw error;
      return data as Materia[];
    },
  });

  const materiaIds = useMemo(() => materias.map((m) => m.id), [materias]);

  const { data: assuntos = [], isLoading: loadingAssuntos } = useQuery({
    queryKey: ["concurso-estudo-assuntos", id, materiaIds.join(",")],
    enabled: materiaIds.length > 0,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("assuntos")
        .select("*")
        .in("materia_id", materiaIds)
        .order("ordem", { ascending: true });
      if (error) throw error;
      return data as Assunto[];
    },
  });

  const { data: activityData } = useQuery({
    queryKey: ["concurso-estudo-atividades", id, materiaIds.join(",")],
    enabled: materiaIds.length > 0,
    queryFn: async () => {
      const [fcRes, flRes, qRes] = await Promise.all([
        supabase
          .from("flashcards")
          .select("id, materia_id, assunto_id, nivel, topicos")
          .in("materia_id", materiaIds),
        supabase
          .from("flipcards")
          .select("id, materia_id, assunto_id, nivel, pergunta")
          .in("materia_id", materiaIds),
        supabase
          .from("questoes")
          .select("id, materia_id, assunto_id, tipo, nivel, enunciado")
          .in("materia_id", materiaIds),
      ]);

      return {
        flashcards: (fcRes.data ?? []) as Pick<
          Flashcard,
          "id" | "materia_id" | "assunto_id" | "nivel" | "topicos"
        >[],
        flipcards: (flRes.data ?? []) as Pick<
          Flipcard,
          "id" | "materia_id" | "assunto_id" | "nivel" | "pergunta"
        >[],
        questoes: (qRes.data ?? []) as Pick<
          Questao,
          "id" | "materia_id" | "assunto_id" | "tipo" | "nivel" | "enunciado"
        >[],
      };
    },
  });

  const { data: profile } = useQuery({
    queryKey: ["profile", user?.id],
    enabled: Boolean(user?.id),
    queryFn: async () => {
      const { data, error } = await supabase
        .from("profiles")
        .select("enabled_activities")
        .eq("id", user!.id)
        .single();
      if (error) throw error;
      return data as Pick<Profile, "enabled_activities">;
    },
  });

  const enabledActivities =
    profile?.enabled_activities && profile.enabled_activities.length > 0
      ? profile.enabled_activities
      : ALL_ATIVIDADE_TIPOS;

  const unlinkedConteudos = useMemo(() => {
    const linkedIds = new Set(materias.map((m) => m.id));
    const linkedNames = new Set(
      materias.map((m) => normalizeSearchText(m.nome)),
    );
    return conteudos.filter((c) => {
      if (c.materia_id && linkedIds.has(c.materia_id)) return false;
      if (linkedNames.has(normalizeSearchText(c.titulo))) return false;
      return true;
    });
  }, [conteudos, materias]);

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
    if (loadingConcursos || loadingAssuntos || !canonicalConcursoSlug) return;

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
    loadingAssuntos,
    canonicalConcursoSlug,
    concursoSlug,
    assuntoSlug,
    legacyAssuntoParam,
    selectedAssunto,
    assuntos.length,
    assuntoSlugMap,
    navigate,
  ]);

  const handleTogglePrepararIa = async (item: ConteudoProgramatico) => {
    const nextValue = !item.preparar_ia;
    setTogglingConteudoId(item.id);
    try {
      const { error } = await supabase
        .from("conteudos_programaticos")
        .update({
          preparar_ia: nextValue,
          preparar_ia_solicitado_em: nextValue ? new Date().toISOString() : null,
        })
        .eq("id", item.id);
      if (error) throw error;

      await queryClient.invalidateQueries({
        queryKey: ["concurso-estudo-conteudos", id],
      });
      toast.success(
        nextValue
          ? `"${item.titulo}" sinalizado para a IA (Antigravity) preparar!`
          : `Solicitação de preparo removida para "${item.titulo}".`,
      );
    } catch (err) {
      toast.error(
        err instanceof Error
          ? err.message
          : "Erro ao atualizar flag de preparo para IA.",
      );
    } finally {
      setTogglingConteudoId(null);
    }
  };

  const handlePrepararTodosIa = async () => {
    const pendingIds = unlinkedConteudos
      .filter((c) => !c.preparar_ia)
      .map((c) => c.id);
    if (pendingIds.length === 0) return;

    setPreparingAllIa(true);
    try {
      const { error } = await supabase
        .from("conteudos_programaticos")
        .update({
          preparar_ia: true,
          preparar_ia_solicitado_em: new Date().toISOString(),
        })
        .in("id", pendingIds);
      if (error) throw error;

      await queryClient.invalidateQueries({
        queryKey: ["concurso-estudo-conteudos", id],
      });
      toast.success(
        `${pendingIds.length} conteúdo(s) sinalizado(s) para a IA (Antigravity) preparar!`,
      );
    } catch (err) {
      toast.error(
        err instanceof Error
          ? err.message
          : "Erro ao sinalizar conteúdos para a IA.",
      );
    } finally {
      setPreparingAllIa(false);
    }
  };

  const handleSelectAssunto = (assuntoId: string) => {
    const nextSlug = assuntoSlugMap.get(assuntoId) ?? assuntoId;
    navigate(
      `/concursos/${canonicalConcursoSlug ?? concursoSlug}/estudar/${nextSlug}`,
    );
  };

  if (loadingConcursos || loadingConteudos || loadingMaterias) {
    return (
      <div className="space-y-4">
        <div className="h-14 animate-pulse rounded-xl bg-muted/40" />
        <div className="grid gap-6 lg:grid-cols-12">
          <div className="h-96 animate-pulse rounded-xl bg-muted/40 lg:col-span-8" />
          <div className="h-96 animate-pulse rounded-xl bg-muted/40 lg:col-span-4" />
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
              Prova: {formatDate(concurso.data_prova)}
            </Badge>
          )}
        </>
      }
      headerActions={
        <Button variant="outline" size="sm" asChild>
          <Link to={`/concursos/${canonicalConcursoSlug ?? concurso.id}`}>
            Editar Concurso
          </Link>
        </Button>
      }
      concursoTitulo={concurso.titulo}
      bancaExaminadora={concurso.banca_examinadora ?? ""}
      materias={materias}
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
      invalidateKeysOnAssuntoChange={[["concurso-estudo-assuntos", id]]}
      invalidateKeysOnActivityChange={[["concurso-estudo-atividades", id]]}
      emptyStateExtraActions={
        <>
          <Button variant="outline" asChild>
            <Link to={`/concursos/${canonicalConcursoSlug ?? concurso.id}`}>
              Editar Concurso
            </Link>
          </Button>
          <Button variant="outline" asChild>
            <Link to="/estudo">Ir para Estudo</Link>
          </Button>
        </>
      }
      unlinkedConteudos={unlinkedConteudos}
      onTogglePrepararIa={handleTogglePrepararIa}
      onPrepararTodosIa={handlePrepararTodosIa}
      togglingConteudoId={togglingConteudoId}
      preparingAllIa={preparingAllIa}
    />
  );
}
