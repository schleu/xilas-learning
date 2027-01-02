import { Compass, Home } from "lucide-react";
import { Link } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { usePageTitle } from "@/hooks/usePageTitle";

export interface NotFoundPageProps {
  title?: string;
  description?: string;
  backTo?: string;
  backLabel?: string;
}

export function NotFoundPage({
  title = "Página não encontrada",
  description = "O endereço acessado não existe ou foi removido.",
  backTo = "/",
  backLabel = "Ir para o Dashboard",
}: NotFoundPageProps) {
  usePageTitle(title);

  return (
    <div className="flex min-h-[55vh] items-center justify-center px-4">
      <Card className="w-full max-w-md border-dashed">
        <CardContent className="flex flex-col items-center justify-center gap-3 py-12 text-center">
          <div className="flex h-12 w-12 items-center justify-center rounded-full bg-muted text-muted-foreground">
            <Compass className="h-6 w-6" />
          </div>
          <span className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
            Erro 404
          </span>
          <h1 className="text-xl font-bold">{title}</h1>
          <p className="text-sm text-muted-foreground">{description}</p>
          <Button asChild className="mt-2">
            <Link to={backTo}>
              <Home className="h-4 w-4" />
              {backLabel}
            </Link>
          </Button>
        </CardContent>
      </Card>
    </div>
  );
}
