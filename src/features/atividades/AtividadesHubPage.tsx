import { ArrowRight, Settings2 } from "lucide-react";
import { Link } from "react-router-dom";
import { ActivityIcon } from "@/components/ui/activity-icons";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { useEnabledActivities } from "@/hooks/useUserProfile";
import { ACTIVITY_CATALOG } from "@/lib/activityCatalog";

export function AtividadesHubPage() {
  const enabledActivities = useEnabledActivities();
  const visibleActivities = ACTIVITY_CATALOG.filter((a) =>
    enabledActivities.includes(a.tipo),
  );
  const hiddenCount = ACTIVITY_CATALOG.length - visibleActivities.length;

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Atividades</h1>
          <p className="text-sm text-muted-foreground">
            Escolha um formato de treino. Toda atividade exige selecionar
            Matéria e Nível e encerra com resumo de acertos e pontuação.
          </p>
        </div>
        <Button variant="outline" size="sm" asChild>
          <Link to="/perfil">
            <Settings2 className="h-4 w-4" />
            Personalizar no Perfil
          </Link>
        </Button>
      </div>

      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
        {visibleActivities.map((act) => (
          <Link
            key={act.tipo}
            to={`/atividades/${act.slug}`}
            className="group block"
          >
            <Card className="flex h-full flex-col transition-colors hover:border-primary/60 hover:bg-accent/30">
              <CardHeader>
                <div className="flex items-start justify-between">
                  <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-primary/10 text-primary">
                    <ActivityIcon tipo={act.tipo} className="h-5 w-5" />
                  </div>
                  <Badge variant="secondary">{act.badge}</Badge>
                </div>
                <CardTitle className="pt-2 text-lg">{act.label}</CardTitle>
                <CardDescription>{act.description}</CardDescription>
              </CardHeader>
              <CardContent className="mt-auto">
                <span className="inline-flex items-center gap-1.5 text-sm font-medium text-primary group-hover:underline">
                  Praticar
                  <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" />
                </span>
              </CardContent>
            </Card>
          </Link>
        ))}
      </div>

      {hiddenCount > 0 && (
        <p className="text-xs text-muted-foreground">
          {hiddenCount}{" "}
          {hiddenCount === 1
            ? "atividade está oculta"
            : "atividades estão ocultas"}{" "}
          pelas suas preferências.{" "}
          <Link to="/perfil" className="font-medium text-primary hover:underline">
            Gerenciar no Perfil
          </Link>
        </p>
      )}
    </div>
  );
}
