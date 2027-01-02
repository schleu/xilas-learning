import { useQueryClient } from "@tanstack/react-query";
import { useCallback } from "react";
import { queryKeys } from "@/data/queryKeys";
import { useAuth } from "@/features/auth/AuthContext";

/**
 * Invalida caches afetados após concluir e salvar uma sessão de atividade.
 */
export function usePostSessionInvalidation() {
  const queryClient = useQueryClient();
  const { user } = useAuth();

  return useCallback(() => {
    void Promise.all([
      queryClient.invalidateQueries({ queryKey: queryKeys.ranking.personal() }),
      queryClient.invalidateQueries({ queryKey: queryKeys.ranking.globalRoot }),
      ...(user?.id
        ? [
            queryClient.invalidateQueries({
              queryKey: queryKeys.profile(user.id),
            }),
            queryClient.invalidateQueries({
              queryKey: queryKeys.revisoes.root(user.id),
            }),
            queryClient.invalidateQueries({
              queryKey: queryKeys.cadernoErros.root(user.id),
            }),
            queryClient.invalidateQueries({
              queryKey: queryKeys.dashboard.today(user.id),
            }),
            queryClient.invalidateQueries({
              queryKey: queryKeys.progresso.all(user.id),
            }),
          ]
        : []),
    ]);
  }, [queryClient, user?.id]);
}
