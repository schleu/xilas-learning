import { useCallback, useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import {
  listAssuntoProgressoByIds,
  upsertAssuntoProgresso,
} from "@/data/progresso";
import { queryKeys } from "@/data/queryKeys";
import {
  EMPTY_ASSUNTO_PROGRESS,
  transitionAssuntoProgress,
  type AssuntoProgressEvent,
} from "@/features/progresso/assuntoProgress";
import type { AssuntoProgresso, AssuntoStatus } from "@/types/database";

export function useAssuntoProgress(
  userId: string | undefined,
  assuntoIds: string[],
) {
  const queryClient = useQueryClient();
  const [pendingAssuntoId, setPendingAssuntoId] = useState<string | null>(null);
  const idsKey = assuntoIds.join(",");

  const qKey = queryKeys.progresso.byAssuntos(userId, idsKey);

  const { data: rows = [] } = useQuery({
    queryKey: qKey,
    enabled: Boolean(userId) && assuntoIds.length > 0,
    queryFn: () => listAssuntoProgressoByIds(userId!, assuntoIds),
  });

  const progressByAssuntoId = useMemo(
    () => new Map(rows.map((row) => [row.assunto_id, row])),
    [rows],
  );

  const estudadoByAssuntoId = useMemo(
    () =>
      new Map(
        rows.map((row) => [
          row.assunto_id,
          row.status === "estudado" || row.status === "revisado",
        ]),
      ),
    [rows],
  );

  const mutation = useMutation({
    mutationFn: async ({
      assuntoId,
      event,
    }: {
      assuntoId: string;
      event: AssuntoProgressEvent;
    }) => {
      if (!userId) throw new Error("Usuário não autenticado.");
      const current = progressByAssuntoId.get(assuntoId);
      const next = transitionAssuntoProgress(current, event);
      return upsertAssuntoProgresso({
        userId,
        assuntoId,
        ...next,
      });
    },
    onMutate: async ({ assuntoId, event }) => {
      setPendingAssuntoId(assuntoId);
      await queryClient.cancelQueries({ queryKey: qKey });
      const previous = queryClient.getQueryData<AssuntoProgresso[]>(qKey);
      const current = previous?.find((r) => r.assunto_id === assuntoId);
      const nextState = transitionAssuntoProgress(current, event);
      const optimisticRow: AssuntoProgresso = {
        id: current?.id ?? `temp-${assuntoId}`,
        user_id: userId ?? "",
        assunto_id: assuntoId,
        notas: current?.notas ?? null,
        updated_at: new Date().toISOString(),
        ...nextState,
      };
      queryClient.setQueryData<AssuntoProgresso[]>(qKey, (old = []) => {
        const exists = old.some((r) => r.assunto_id === assuntoId);
        return exists
          ? old.map((r) => (r.assunto_id === assuntoId ? optimisticRow : r))
          : [...old, optimisticRow];
      });
      return { previous };
    },
    onError: (err, _vars, ctx) => {
      if (ctx?.previous) {
        queryClient.setQueryData(qKey, ctx.previous);
      }
      toast.error(
        err instanceof Error
          ? err.message
          : "Erro ao atualizar progresso do assunto.",
      );
    },
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: queryKeys.progresso.all(userId) }),
        queryClient.invalidateQueries({ queryKey: queryKeys.dashboard.today(userId) }),
      ]);
    },
    onSettled: () => {
      setPendingAssuntoId(null);
    },
  });

  const transitionAssunto = useCallback(
    (assuntoId: string, event: AssuntoProgressEvent) => {
      if (!userId) return;
      const currentStatus: AssuntoStatus =
        progressByAssuntoId.get(assuntoId)?.status ??
        EMPTY_ASSUNTO_PROGRESS.status;
      if (event.type === "open_60s" && currentStatus !== "pendente") return;
      mutation.mutate({ assuntoId, event });
    },
    [mutation, progressByAssuntoId, userId],
  );

  const toggleAssuntoEstudado = useCallback(
    (assuntoId: string, nextValue: boolean) => {
      transitionAssunto(
        assuntoId,
        nextValue ? { type: "mark_studied" } : { type: "unmark" },
      );
    },
    [transitionAssunto],
  );

  const registerAssuntoReview = useCallback(
    (assuntoId: string) => {
      transitionAssunto(assuntoId, { type: "register_review" });
    },
    [transitionAssunto],
  );

  return {
    progressByAssuntoId,
    estudadoByAssuntoId,
    pendingAssuntoId,
    transitionAssunto,
    toggleAssuntoEstudado,
    registerAssuntoReview,
  };
}
