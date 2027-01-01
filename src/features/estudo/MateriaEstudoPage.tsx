import { useEffect, useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import { BookOpen } from "lucide-react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { useAuth } from "@/features/auth/AuthContext";
import { StudyWorkspace } from "@/features/estudo/StudyWorkspace";
import { buildAssuntoSlugMap, resolveItemBySlugOrId } from "@/lib/slug";
import { supabase } from "@/lib/supabase";
import {
  ALL_ATIVIDADE_TIPOS,
  type Assunto,
  type Concurso,
  type Flashcard,
  type Flipcard,
  type Materia,
  type Profile,
  type Questao,
} from "@/types/database";

export function MateriaEstudoPage() {
  const { materiaSlug, assuntoSlug } = useParams<{
    materiaSlug?: string;
    assuntoSlug?: string;
  }>();
  const navigate = useNavigate();
  const { user } = useAuth();

  const { data: allMaterias = [], isLoading: loadingMaterias } = useQuery({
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

  const { data: linkedConcurso } = useQuery({
    queryKey: ["concurso-summary", materia?.concurso_id],
    enabled: Boolean(materia?.concurso_id),
    queryFn: async () => {
      const { data, error } = await supabase
        .from("concursos")
        .select("id, titulo, banca_examinadora")
        .eq("id", materia!.concurso_id!)
        .maybeSingle();
      if (error) return null;
      return data as Pick<
        Concurso,
        "id" | "titulo" | "banca_examinadora"
      > | null;
    },
  });

  const { data: assuntos = [], isLoading: loadingAssuntos } = useQuery({
    queryKey: ["assuntos", materiaId],
    enabled: Boolean(materiaId),
    queryFn: async () => {
      const { data, error } = await supabase
        .from("assuntos")
        .select("*")
        .eq("materia_id", materiaId!)
        .order("ordem", { ascending: true });
      if (error) throw error;
      return data as Assunto[];
    },
  });

  const { data: flashcards = [] } = useQuery({
    queryKey: ["flashcards", materiaId],
    enabled: Boolean(materiaId),
    queryFn: async () => {
      const { data, error } = await supabase
        .from("flashcards")
        .select("*")
        .eq("materia_id", materiaId!)
        .order("created_at", { ascending: false });
      if (error) throw error;
      return data as Flashcard[];
    },
  });

  const { data: flipcards = [] } = useQuery({
    queryKey: ["flipcards", materiaId],
    enabled: Boolean(materiaId),
    queryFn: async () => {
      const { data, error } = await supabase
        .from("flipcards")
        .select("*")
        .eq("materia_id", materiaId!)
        .order("created_at", { ascending: false });
      if (error) throw error;
      return data as Flipcard[];
    },
  });

  const { data: questoes = [] } = useQuery({
    queryKey: ["questoes", materiaId],
    enabled: Boolean(materiaId),
    queryFn: async () => {
      const { data, error } = await supabase
        .from("questoes")
        .select("*")
        .eq("materia_id", materiaId!)
        .order("created_at", { ascending: false });
      if (error) throw error;
      return data as Questao[];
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
        (materiaSlug !== canonicalMateriaSlug ||
          assuntoSlug !== targetAssuntoSlug)
      ) {
        navigate(
          `/estudo/${canonicalMateriaSlug}/estudar/${targetAssuntoSlug}`,
          { replace: true },
        );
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

  const handleSelectAssunto = (assuntoId: string) => {
    const nextSlug = assuntoSlugMap.get(assuntoId) ?? assuntoId;
    navigate(
      `/estudo/${canonicalMateriaSlug ?? materiaSlug}/estudar/${nextSlug}`,
    );
  };

  if (loadingMaterias) {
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

  const backHref = `/estudo/${canonicalMateriaSlug ?? materiaId}`;

  return (
    <StudyWorkspace
      backTo={backHref}
      backLabel="Voltar para a Matéria"
      title={materia.nome}
      titleLeading={
        <span
          className="h-3.5 w-3.5 shrink-0 rounded-full"
          style={{ backgroundColor: materia.cor }}
        />
      }
      headerActions={
        <Button variant="outline" size="sm" asChild>
          <Link to={backHref}>Gerenciar Matéria</Link>
        </Button>
      }
      concursoTitulo={linkedConcurso?.titulo ?? ""}
      bancaExaminadora={linkedConcurso?.banca_examinadora ?? ""}
      materias={[materia]}
      assuntos={assuntos}
      flashcards={flashcards}
      flipcards={flipcards}
      questoes={questoes}
      enabledActivities={enabledActivities}
      selectedAssunto={selectedAssunto}
      onSelectAssunto={handleSelectAssunto}
      getMateriaHref={() => backHref}
      invalidateKeysOnAssuntoChange={[["assuntos", materiaId]]}
      invalidateKeysOnActivityChange={[
        ["flashcards", materiaId],
        ["flipcards", materiaId],
        ["questoes", materiaId],
      ]}
      emptyStateExtraActions={
        <Button variant="outline" asChild>
          <Link to={backHref}>Voltar para a Matéria</Link>
        </Button>
      }
    />
  );
}
