import {
  Banknote,
  Calendar,
  CalendarClock,
  Clock,
  ExternalLink,
  Link2,
  Users,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  formatConcursoCurrency as formatCurrency,
  formatConcursoDate as formatDate,
  formatConcursoVagas,
  formatPeriodoInscricao,
} from "@/features/concursos/concursoFormat";
import type { Concurso } from "@/types/database";

export function ConcursoInfoCards({ concurso }: { concurso: Concurso }) {
  const vagasLabel = formatConcursoVagas(concurso);
  return (
    <>
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-base">Informações Principais</CardTitle>
        </CardHeader>
        <CardContent className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <div className="rounded-lg border bg-muted/30 p-3">
            <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
              <Calendar className="h-3.5 w-3.5 text-primary" />
              Prova
            </div>
            <p className="mt-1 text-sm font-medium">
              {formatDate(concurso.data_prova)}
              {concurso.horario_prova ? ` (${concurso.horario_prova})` : ""}
            </p>
            {concurso.tempo_prova && (
              <p className="mt-0.5 flex items-center gap-1 text-xs text-muted-foreground">
                <Clock className="h-3 w-3" />
                Duração: {concurso.tempo_prova}
              </p>
            )}
          </div>

          <div className="rounded-lg border bg-muted/30 p-3">
            <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
              <CalendarClock className="h-3.5 w-3.5 text-amber-500" />
              Inscrição
            </div>
            <p className="mt-1 text-sm font-medium">
              {formatPeriodoInscricao(
                concurso.data_inscricao_inicio,
                concurso.data_inscricao_fim,
              )}
            </p>
          </div>

          <div className="rounded-lg border bg-muted/30 p-3">
            <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
              <Banknote className="h-3.5 w-3.5 text-emerald-600" />
              Valor
            </div>
            <p className="mt-1 text-sm font-medium">
              {formatCurrency(concurso.valor)}
            </p>
            {(vagasLabel !== "-" || concurso.area) && (
              <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
                {vagasLabel !== "-" && (
                  <span className="inline-flex items-center gap-1">
                    <Users className="h-3 w-3 text-sky-600" />
                    Vagas: {vagasLabel}
                  </span>
                )}
                {concurso.area && (
                  <Badge variant="secondary" className="px-1.5 py-0 text-[10px]">
                    {concurso.area}
                  </Badge>
                )}
              </div>
            )}
          </div>

          <div className="rounded-lg border bg-muted/30 p-3">
            <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
              <ExternalLink className="h-3.5 w-3.5 text-primary" />
              Edital
            </div>
            <p className="mt-1 text-sm font-medium">
              {concurso.edital_url ? (
                <a
                  href={concurso.edital_url}
                  target="_blank"
                  rel="noreferrer"
                  className="text-primary hover:underline"
                >
                  Ver edital
                </a>
              ) : (
                "-"
              )}
            </p>
            {concurso.source_url && (
              <a
                href={concurso.source_url}
                target="_blank"
                rel="noreferrer"
                className="mt-0.5 flex items-center gap-1 text-xs text-muted-foreground hover:text-primary hover:underline"
              >
                <Link2 className="h-3 w-3" />
                Página de origem
              </a>
            )}
          </div>
        </CardContent>
      </Card>

      {(concurso.descricao ||
        concurso.criterios_desempate ||
        concurso.edital_resumo) && (
        <div className="grid gap-4 md:grid-cols-2">
          {concurso.descricao && (
            <Card className="md:col-span-2">
              <CardHeader className="pb-2">
                <CardTitle className="text-base">Descrição</CardTitle>
              </CardHeader>
              <CardContent>
                <p className="whitespace-pre-line text-sm text-muted-foreground">
                  {concurso.descricao}
                </p>
              </CardContent>
            </Card>
          )}
          {concurso.criterios_desempate && (
            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-base">
                  Critérios de Desempate
                </CardTitle>
              </CardHeader>
              <CardContent>
                <p className="whitespace-pre-line text-sm text-muted-foreground">
                  {concurso.criterios_desempate}
                </p>
              </CardContent>
            </Card>
          )}
          {concurso.edital_resumo && (
            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-base">Notas do Edital</CardTitle>
              </CardHeader>
              <CardContent>
                <p className="whitespace-pre-line text-sm text-muted-foreground">
                  {concurso.edital_resumo}
                </p>
              </CardContent>
            </Card>
          )}
        </div>
      )}
    </>
  );
}
