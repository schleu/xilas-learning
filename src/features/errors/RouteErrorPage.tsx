import { AlertTriangle, Home, RefreshCw } from "lucide-react";
import {
  isRouteErrorResponse,
  Link,
  useNavigate,
  useRouteError,
} from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { usePageTitle } from "@/hooks/usePageTitle";

export function RouteErrorPage() {
  const error = useRouteError();
  const navigate = useNavigate();
  usePageTitle("Erro");

  let message = "Ocorreu um erro inesperado ao carregar esta página.";
  let stack: string | undefined;

  if (isRouteErrorResponse(error)) {
    message = `${error.status} — ${error.statusText || "Erro de rota."}`;
  } else if (error instanceof Error) {
    message = error.message;
    stack = error.stack;
  }

  return (
    <div className="flex min-h-[60vh] items-center justify-center p-6">
      <Card className="w-full max-w-lg border-destructive/40">
        <CardContent className="flex flex-col items-center gap-3 py-10 text-center">
          <AlertTriangle className="h-10 w-10 text-destructive" />
          <h1 className="text-xl font-bold">Ops! Algo deu errado</h1>
          <p className="text-sm text-muted-foreground">{message}</p>
          {import.meta.env.DEV && stack && (
            <pre className="mt-2 max-h-40 w-full overflow-auto rounded-lg bg-muted p-3 text-left text-[11px] text-muted-foreground">
              {stack}
            </pre>
          )}
          <div className="flex flex-wrap justify-center gap-2 pt-2">
            <Button type="button" onClick={() => navigate(0)}>
              <RefreshCw className="h-4 w-4" />
              Tentar novamente
            </Button>
            <Button variant="outline" asChild>
              <Link to="/">
                <Home className="h-4 w-4" />
                Ir para o Dashboard
              </Link>
            </Button>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
