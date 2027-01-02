import type { ReactNode } from "react";
import { AlertCircle, Inbox, RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";

export interface QueryStateProps {
  isLoading: boolean;
  isError: boolean;
  isEmpty?: boolean;
  error?: unknown;
  onRetry?: () => void;
  skeleton: ReactNode;
  emptyIcon?: ReactNode;
  emptyTitle?: string;
  emptyDescription?: string;
  emptyAction?: ReactNode;
  errorTitle?: string;
  children: ReactNode;
}

export function QueryState({
  isLoading,
  isError,
  isEmpty = false,
  error,
  onRetry,
  skeleton,
  emptyIcon,
  emptyTitle = "Nada encontrado por aqui",
  emptyDescription,
  emptyAction,
  errorTitle = "Não foi possível carregar os dados",
  children,
}: QueryStateProps) {
  if (isLoading) {
    return <>{skeleton}</>;
  }

  if (isError) {
    const message =
      error instanceof Error
        ? error.message
        : "Ocorreu um erro inesperado ao consultar o servidor.";
    return (
      <Card className="border-destructive/40 bg-destructive/5">
        <CardContent className="flex flex-col items-center justify-center gap-2 py-8 text-center">
          <AlertCircle className="h-8 w-8 text-destructive" />
          <p className="text-sm font-semibold">{errorTitle}</p>
          <p className="max-w-md text-xs text-muted-foreground">{message}</p>
          {onRetry && (
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="mt-2"
              onClick={onRetry}
            >
              <RefreshCw className="h-3.5 w-3.5" />
              Tentar novamente
            </Button>
          )}
        </CardContent>
      </Card>
    );
  }

  if (isEmpty) {
    return (
      <Card className="border-dashed">
        <CardContent className="flex flex-col items-center justify-center gap-2 py-10 text-center">
          <div className="text-muted-foreground">
            {emptyIcon ?? <Inbox className="h-9 w-9" />}
          </div>
          <p className="text-sm font-semibold">{emptyTitle}</p>
          {emptyDescription && (
            <p className="max-w-md text-xs text-muted-foreground">
              {emptyDescription}
            </p>
          )}
          {emptyAction && <div className="mt-2">{emptyAction}</div>}
        </CardContent>
      </Card>
    );
  }

  return <>{children}</>;
}
