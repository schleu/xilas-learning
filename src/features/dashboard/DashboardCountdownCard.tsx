import { ArrowRight, Calendar } from "lucide-react";
import { Link } from "react-router-dom";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { formatConcursoDate } from "@/features/concursos/concursoFormat";
import type { DashboardTodayData } from "@/types/database";

interface DashboardCountdownCardProps {
  proximo: DashboardTodayData["proximo_concurso"];
  concursoSlugMap: ReadonlyMap<string, string>;
}

export function DashboardCountdownCard({
  proximo,
  concursoSlugMap,
}: DashboardCountdownCardProps) {
  if (!proximo) {
    return (
      <Card className="border-dashed">
        <CardContent className="flex flex-wrap items-center justify-between gap-3 py-6">
          <div>
            <p className="text-sm font-semibold">
              Nenhum concurso com prova futura agendada
            </p>
            <p className="text-xs text-muted-foreground">
              Explore os concursos disponíveis para acompanhar sua contagem
              regressiva.
            </p>
          </div>
          <Button variant="outline" asChild>
            <Link to="/concursos">Ver concursos</Link>
          </Button>
        </CardContent>
      </Card>
    );
  }

  const proximoPct =
    proximo.total_assuntos > 0
      ? Math.round((proximo.assuntos_estudados / proximo.total_assuntos) * 100)
      : 0;
  const slug = concursoSlugMap.get(proximo.id) ?? proximo.id;

  return (
    <Card className="border-primary/30 bg-primary/5">
      <CardHeader className="flex-row flex-wrap items-center justify-between gap-3 pb-3">
        <div>
          <CardDescription className="flex items-center gap-1.5 text-primary">
            <Calendar className="h-4 w-4" />
            Próxima prova • {formatConcursoDate(proximo.data_prova)}
            {proximo.banca_examinadora && ` • ${proximo.banca_examinadora}`}
          </CardDescription>
          <CardTitle className="pt-1 text-xl">{proximo.titulo}</CardTitle>
        </div>
        <div className="text-right">
          <div className="text-3xl font-bold text-primary tabular-nums">
            {proximo.dias_restantes}
          </div>
          <div className="text-xs text-muted-foreground">
            {proximo.dias_restantes === 1 ? "dia restante" : "dias restantes"}
          </div>
        </div>
      </CardHeader>
      <CardContent className="space-y-3">
        <div className="flex items-center justify-between text-xs">
          <span>
            Progresso: {proximo.assuntos_estudados} de {proximo.total_assuntos}{" "}
            assuntos estudados
          </span>
          <span className="font-semibold">{proximoPct}%</span>
        </div>
        <Progress value={proximoPct} />
        <div className="flex flex-wrap gap-2 pt-1">
          <Button size="sm" asChild>
            <Link to={`/concursos/${slug}/estudar`}>
              Estudar concurso
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </Button>
          <Button size="sm" variant="outline" asChild>
            <Link to={`/concursos/${slug}/estudar?tab=cronograma`}>
              Ver cronograma
            </Link>
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}
