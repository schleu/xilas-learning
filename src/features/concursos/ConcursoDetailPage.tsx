import { useEffect, useMemo, useRef, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  ArrowLeft,
  BookOpen,
  Building2,
  CheckCircle2,
  Circle,
  Loader2,
} from "lucide-react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { CardSkeleton } from "@/components/feedback/CardSkeleton";
import { usePageTitle } from "@/hooks/usePageTitle";
import { listAssuntosCatalogIndex } from "@/data/assuntos";
import {
  getConcursoById,
  listConcursos,
  listConteudosByConcurso,
  listProvasByConcurso,
} from "@/data/concursos";
import { listMaterias } from "@/data/materias";
import { queryKeys } from "@/data/queryKeys";
import {
  listUserConcursos,
  upsertUserConcursoInscricao,
} from "@/data/userConcursos";
import {
  listUserConteudoProgress,
  upsertUserConteudoConcluido,
} from "@/data/userConteudoProgress";
import { useAuth } from "@/features/auth/AuthContext";
import { ConcursoConteudosCard } from "@/features/concursos/ConcursoConteudosCard";
import { ConcursoInfoCards } from "@/features/concursos/ConcursoInfoCards";
import { ConcursoProvasCard } from "@/features/concursos/ConcursoProvasCard";
import { ConcursoStatusBadge } from "@/features/concursos/ConcursoStatusBadge";
import {
  resolveConcursoStudyCatalog,
  type AssuntoMatchSource,
} from "@/features/concursos/conteudoMatcher";
import {
  buildAssuntoSlugMap,
  buildMateriaSlugMap,
  CONCURSO_RESERVED_SLUGS,
  resolveItemBySlugOrId,
} from "@/lib/slug";
import type { Concurso, ConteudoProgramatico, Materia, Prova } from "@/types/database";

export function ConcursoDetailPage() {
  const { concursoSlug } = useParams<{ concursoSlug: string }>();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { user } = useAuth();
  const pendingRef = useRef(false);
  const [isUpdatingInscricao, setIsUpdatingInscricao] = useState(false);
  const [pendingConteudoId, setPendingConteudoId] = useState<string | null>(
    null,
  );

  const { data: allConcursos = [], isLoading: loadingConcursos } = useQuery({
    queryKey: queryKeys.concursos.all,
    queryFn: listConcursos,
  });

  const { data: userConcursos = [] } = useQuery({
    queryKey: queryKeys.userConcursos(user?.id),
    enabled: Boolean(user?.id),
    queryFn: () => listUserConcursos(user!.id),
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
  usePageTitle(resolved.item?.titulo);

  useEffect(() => {
    if (resolved.matchedById && canonicalSlug) {
      navigate(`/concursos/${canonicalSlug}`, { replace: true });
    }
  }, [resolved.matchedById, canonicalSlug, navigate]);

  const { data: detailData, isLoading: loadingDetail } = useQuery({
    queryKey: queryKeys.concursos.detail(id ?? ""),
    enabled: Boolean(id),
    queryFn: async () => {
      const [concurso, conteudos, allMaterias, allAssuntos, provas] =
        await Promise.all([
          getConcursoById(id!),
          listConteudosByConcurso(id!),
          listMaterias(),
          listAssuntosCatalogIndex(),
          listProvasByConcurso(id!),
        ]);
      if (!concurso) throw new Error("Concurso não encontrado.");
      return {
        concurso: concurso as Concurso,
        conteudos: conteudos as ConteudoProgramatico[],
        allMaterias: allMaterias as Materia[],
        allAssuntos: allAssuntos as AssuntoMatchSource[],
        provas: provas as Prova[],
      };
    },
  });

  const conteudos = detailData?.conteudos ?? [];
  const conteudoIds = useMemo(() => conteudos.map((c) => c.id), [conteudos]);

  const { data: conteudoProgress = [] } = useQuery({
    queryKey: ["user-conteudo-progress", user?.id, id, conteudoIds.join(",")],
    enabled: Boolean(user?.id) && conteudoIds.length > 0,
    queryFn: () => listUserConteudoProgress(user!.id, conteudoIds),
  });

  const concluidoByConteudoId = useMemo(
    () =>
      new Map(conteudoProgress.map((row) => [row.conteudo_id, row.concluido])),
    [conteudoProgress],
  );

  const inscricaoFeita = useMemo(() => {
    if (!id) return false;
    return Boolean(
      userConcursos.find((uc) => uc.concurso_id === id)?.inscricao_feita,
    );
  }, [userConcursos, id]);

  const toggleInscricao = useMutation({
    mutationFn: async (nextValue: boolean) => {
      if (!user || !id) throw new Error("Usuário ou concurso inválido.");
      await upsertUserConcursoInscricao(user.id, id, nextValue);
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({
        queryKey: ["user-concursos", user?.id],
      });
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

  const toggleConteudoProgress = useMutation({
    mutationFn: async ({
      conteudoId,
      concluido,
    }: {
      conteudoId: string;
      concluido: boolean;
    }) => {
      if (!user) throw new Error("Usuário não autenticado.");
      await upsertUserConteudoConcluido(user.id, conteudoId, concluido);
    },
    onMutate: ({ conteudoId }) => {
      setPendingConteudoId(conteudoId);
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({
        queryKey: ["user-conteudo-progress", user?.id, id],
      });
    },
    onError: (err) => {
      toast.error(
        err instanceof Error ? err.message : "Erro ao atualizar progresso.",
      );
    },
    onSettled: () => {
      setPendingConteudoId(null);
    },
  });

  const handleToggleInscricao = () => {
    if (!user || !concurso || pendingRef.current || isUpdatingInscricao) return;
    pendingRef.current = true;
    setIsUpdatingInscricao(true);
    toggleInscricao.mutate(!inscricaoFeita);
  };

  const concurso = detailData?.concurso ?? resolved.item ?? null;
  const allMaterias = detailData?.allMaterias ?? [];
  const allAssuntos = detailData?.allAssuntos ?? [];
  const provas = detailData?.provas ?? [];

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
  const materiaSlugMap = useMemo(
    () => buildMateriaSlugMap(allMaterias),
    [allMaterias],
  );
  const workspaceAssuntoSlugMap = useMemo(
    () => buildAssuntoSlugMap(studyCatalog.workspaceAssuntos),
    [studyCatalog.workspaceAssuntos],
  );

  if (loadingConcursos || (Boolean(id) && loadingDetail && !detailData)) {
    return (
      <div className="space-y-4">
        <CardSkeleton lines={1} />
        <CardSkeleton lines={2} />
        <CardSkeleton lines={4} />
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
          <Button
            variant="ghost"
            size="icon"
            asChild
            className="mt-0.5 shrink-0"
          >
            <Link to="/concursos" aria-label="Voltar para Concursos">
              <ArrowLeft className="h-4 w-4" />
            </Link>
          </Button>
          <div className="min-w-0 space-y-1.5">
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-2xl font-bold tracking-tight">
                {concurso.titulo}
              </h1>
              <ConcursoStatusBadge status={concurso.status} />
              <Badge variant={inscricaoFeita ? "default" : "secondary"}>
                {inscricaoFeita ? "Inscrito" : "Inscrição pendente"}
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
            disabled={isUpdatingInscricao || !user}
            onClick={handleToggleInscricao}
          >
            {isUpdatingInscricao ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : inscricaoFeita ? (
              <CheckCircle2 className="h-4 w-4 text-emerald-600" />
            ) : (
              <Circle className="h-4 w-4" />
            )}
            {inscricaoFeita ? "Inscrição feita" : "Marcar inscrito"}
          </Button>
          <Button size="sm" asChild>
            <Link to={`/concursos/${slugOrId}/estudar`}>
              <BookOpen className="h-4 w-4" />
              Estudar
            </Link>
          </Button>
        </div>
      </div>

      <ConcursoInfoCards concurso={concurso} />

      <ConcursoProvasCard provas={provas} />

      {studyCatalog.workspaceMaterias.length > 0 && (
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-base">
              Matérias Vinculadas ({studyCatalog.workspaceMaterias.length})
            </CardTitle>
          </CardHeader>
          <CardContent className="flex flex-wrap gap-2">
            {studyCatalog.workspaceMaterias.map((materia) => (
              <Button key={materia.id} variant="outline" size="sm" asChild>
                <Link
                  to={`/estudo/${materiaSlugMap.get(materia.id) ?? materia.id}`}
                >
                  <span
                    className="h-2.5 w-2.5 rounded-full"
                    style={{ backgroundColor: materia.cor }}
                  />
                  {materia.nome}
                  {studyCatalog.catalogMatchedMateriaIds.has(materia.id) && (
                    <Badge
                      variant="secondary"
                      className="ml-0.5 px-1.5 py-0 text-[10px] font-normal"
                    >
                      Catálogo
                    </Badge>
                  )}
                </Link>
              </Button>
            ))}
          </CardContent>
        </Card>
      )}

      <ConcursoConteudosCard
        concursoSlug={slugOrId}
        conteudos={conteudos}
        matchByConteudoId={studyCatalog.matchByConteudoId}
        materiaSlugMap={materiaSlugMap}
        workspaceAssuntoSlugMap={workspaceAssuntoSlugMap}
        concluidoByConteudoId={concluidoByConteudoId}
        pendingConteudoId={pendingConteudoId}
        onToggleConcluido={
          user
            ? (conteudoId, nextValue) =>
                toggleConteudoProgress.mutate({
                  conteudoId,
                  concluido: nextValue,
                })
            : undefined
        }
      />
    </div>
  );
}
