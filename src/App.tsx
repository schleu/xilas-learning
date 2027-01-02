import {
  QueryCache,
  QueryClient,
  QueryClientProvider,
} from "@tanstack/react-query";
import { RouterProvider } from "react-router-dom";
import { Toaster, toast } from "sonner";
import { router } from "@/app/router";
import { ConfirmProvider } from "@/components/ui/confirm-dialog";
import { FocusModeProvider } from "@/features/atividades/shared/FocusModeContext";
import { AuthProvider } from "@/features/auth/AuthContext";

const queryClient = new QueryClient({
  queryCache: new QueryCache({
    onError: (error, query) => {
      if (query.meta?.silent) return;
      const message =
        error instanceof Error
          ? error.message
          : "Erro ao carregar dados do servidor.";
      toast.error(message);
    },
  }),
  defaultOptions: {
    queries: {
      staleTime: 1000 * 60,
      retry: 1,
    },
  },
});

export function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <AuthProvider>
        <ConfirmProvider>
          <FocusModeProvider>
            <RouterProvider router={router} />
            <Toaster richColors position="top-right" />
          </FocusModeProvider>
        </ConfirmProvider>
      </AuthProvider>
    </QueryClientProvider>
  );
}
