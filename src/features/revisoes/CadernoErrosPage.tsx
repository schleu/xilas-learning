import { useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Archive, NotebookPen, Play } from "lucide-react";
import { Link, useNavigate } from "react-router-dom";
import { toast } from "sonner";
import { ListSkeleton } from "@/components/feedback/ListSkeleton";
import { QueryState } from "@/components/feedback/QueryState";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { NativeSelect } from "@/components/ui/native-select";
import { StudyMarkdown } from "@/components/ui/study-markdown";
import { listAssuntosByMateria } from "@/data/assuntos";
import { listMaterias } from "@/data/materias";
import { queryKeys } from "@/data/queryKeys";
import { archiveCadernoErro, listCadernoErros } from "@/data/revisoes";
import { useAuth } from "@/features/auth/AuthContext";
import type { ItemTipo } from "@/types/database";

export function CadernoErrosPage() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  const [materiaId, setMateriaId] = useState("");
  const [assuntoId, setAssuntoId] = useState("");
  const [itemTipo, setItemTipo] = useState<ItemTipo | "">("");
  const [periodDays, setPeriodDays] = useState<number>(0);

  const filterObj = useMemo(
    () => ({
      materiaId: materiaId || undefined,
      assuntoId: assuntoId || undefined,
      itemTipo: (itemTipo || undefined) as ItemTipo | undefined,
      periodDays: periodDays || undefined,
    }),
    [assuntoId, itemTipo, materiaId, periodDays],
  );

  const { data: materias = [] } = useQuery({
    queryKey: queryKeys.materias.all,
    queryFn: listMaterias,
  });

  const { data: assuntos = [] } = useQuery({
    queryKey: queryKeys.assuntos.byMateria(materiaId),
    enabled: Boolean(materiaId),
    queryFn: () => listAssuntosByMateria(materiaId),
  });

  const errorsQuery = useQuery({
    queryKey: queryKeys.cadernoErros.list(user?.id, filterObj),
    enabled: Boolean(user?.id),
    queryFn: () => listCadernoErros(user!.id, filterObj),
  });

  const archiveMutation = useMutation({
    mutationFn: (itemRefId: string) => archiveCadernoErro(user!.id, itemRefId),
    onSuccess: async () => {
      await queryClient.invalidateQueries({
        queryKey: queryKeys.cadernoErros.root(user?.id),
      });
      toast.success("Erro arquivado.");
    },
    onError: (err) =>
      toast.error(err instanceof Error ? err.message : "Erro ao arquivar."),
  });

  const items = errorsQuery.data ?? [];

  const handlePracticeErrors = () => {
    const first = items[0];
    if (!first?.materia_id) return;
    const params = new URLSearchParams({ materia: first.materia_id });
    if (assuntoId) params.set("assunto", assuntoId);
    const route =
      itemTipo === "flashcard"
        ? "flashcards"
        : itemTipo === "flipcard"
          ? "flipcards"
          : "quiz";
    navigate(`/atividades/${route}?${params.toString()}`);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="flex items-center gap-2 text-2xl font-bold tracking-tight">
            <NotebookPen className="h-6 w-6 text-primary" />
            Caderno de Erros
          </h1>
          <p className="text-sm text-muted-foreground">
            Itens cuja última resposta foi incorreta. Ao acertar o item
            novamente, ele sai automaticamente do caderno.
          </p>
        </div>
        {items.length > 0 && (
          <Button onClick={handlePracticeErrors}>
            <Play className="h-4 w-4" />
            Praticar meus erros ({items.length})
          </Button>
        )}
      </div>

      <Card>
        <CardContent className="grid gap-3 pt-4 sm:grid-cols-4">
          <div className="space-y-1">
            <Label htmlFor="ce-materia" className="text-xs">
              Matéria
            </Label>
            <NativeSelect
              id="ce-materia"
              value={materiaId}
              onChange={(e) => {
                setMateriaId(e.target.value);
                setAssuntoId("");
              }}
            >
              <option value="">Todas</option>
              {materias.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.nome}
                </option>
              ))}
            </NativeSelect>
          </div>
          <div className="space-y-1">
            <Label htmlFor="ce-assunto" className="text-xs">
              Assunto
            </Label>
            <NativeSelect
              id="ce-assunto"
              value={assuntoId}
              disabled={!materiaId}
              onChange={(e) => setAssuntoId(e.target.value)}
            >
              <option value="">Todos</option>
              {assuntos.map((a) => (
                <option key={a.id} value={a.id}>
                  {a.titulo}
                </option>
              ))}
            </NativeSelect>
          </div>
          <div className="space-y-1">
            <Label htmlFor="ce-tipo" className="text-xs">
              Tipo
            </Label>
            <NativeSelect
              id="ce-tipo"
              value={itemTipo}
              onChange={(e) => setItemTipo(e.target.value as ItemTipo | "")}
            >
              <option value="">Todos</option>
              <option value="questao">Questões</option>
              <option value="flashcard">Flashcards</option>
              <option value="flipcard">Flipcards</option>
            </NativeSelect>
          </div>
          <div className="space-y-1">
            <Label htmlFor="ce-periodo" className="text-xs">
              Período
            </Label>
            <NativeSelect
              id="ce-periodo"
              value={String(periodDays)}
              onChange={(e) => setPeriodDays(Number(e.target.value))}
            >
              <option value="0">Todo período</option>
              <option value="7">Últimos 7 dias</option>
              <option value="30">Últimos 30 dias</option>
              <option value="90">Últimos 90 dias</option>
            </NativeSelect>
          </div>
        </CardContent>
      </Card>

      <QueryState
        isLoading={errorsQuery.isLoading}
        isError={errorsQuery.isError}
        isEmpty={items.length === 0}
        error={errorsQuery.error}
        onRetry={() => void errorsQuery.refetch()}
        skeleton={<ListSkeleton rows={4} />}
        emptyTitle="Nenhum erro pendente 🎉"
        emptyDescription="Continue praticando para reforçar seus pontos fracos."
        emptyAction={
          <Button asChild>
            <Link to="/atividades">Ir para Atividades</Link>
          </Button>
        }
      >
        <div className="space-y-3">
          {items.map((item) => (
            <Card key={item.answer_id}>
              <CardHeader className="pb-2">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-1.5">
                    {item.materia_nome && (
                      <Badge variant="outline">{item.materia_nome}</Badge>
                    )}
                    {item.assunto_titulo && (
                      <Badge variant="secondary">{item.assunto_titulo}</Badge>
                    )}
                    <Badge variant="outline" className="text-[11px]">
                      {item.total_erros}{" "}
                      {item.total_erros === 1 ? "erro" : "erros"}
                    </Badge>
                  </div>
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    className="h-7 text-xs"
                    disabled={archiveMutation.isPending}
                    onClick={() => archiveMutation.mutate(item.item_ref_id)}
                  >
                    <Archive className="h-3.5 w-3.5" />
                    Arquivar
                  </Button>
                </div>
                <CardTitle className="pt-1 text-base leading-snug">
                  {item.enunciado}
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-2 text-xs">
                <div className="grid gap-2 sm:grid-cols-2">
                  <div className="rounded-md border border-destructive/30 bg-destructive/5 p-2.5">
                    <span className="font-semibold text-destructive">
                      Sua resposta:{" "}
                    </span>
                    <span>{item.resposta_usuario || "—"}</span>
                  </div>
                  <div className="rounded-md border border-emerald-500/30 bg-emerald-500/5 p-2.5">
                    <span className="font-semibold text-emerald-700 dark:text-emerald-400">
                      Gabarito:{" "}
                    </span>
                    <span>{item.gabarito || "—"}</span>
                  </div>
                </div>
                {item.explicacao && (
                  <div className="rounded-md border bg-muted/30 p-3">
                    <StudyMarkdown content={item.explicacao} compact />
                  </div>
                )}
              </CardContent>
            </Card>
          ))}
        </div>
      </QueryState>
    </div>
  );
}
