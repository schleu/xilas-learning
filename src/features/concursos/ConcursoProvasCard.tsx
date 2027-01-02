import {
  Building2,
  Calendar,
  ExternalLink,
  FileCheck2,
  FileText,
  Link2,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { isSafeHttpUrl } from "@/lib/url";
import type { Prova } from "@/types/database";

interface ConcursoProvasCardProps {
  provas: Prova[];
}

export function ConcursoProvasCard({ provas }: ConcursoProvasCardProps) {
  if (provas.length === 0) return null;

  return (
    <Card>
      <CardHeader className="pb-3">
        <CardTitle className="text-base">
          Provas Anteriores ({provas.length})
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-3">
        {provas.map((prova) => {
          const hasSource = isSafeHttpUrl(prova.source_url);
          const hasProva = Boolean(prova.prova_url && isSafeHttpUrl(prova.prova_url));
          const hasGabarito = Boolean(
            prova.gabarito_url && isSafeHttpUrl(prova.gabarito_url),
          );

          return (
            <div
              key={prova.id}
              className="flex flex-col gap-3 rounded-lg border bg-muted/20 p-3.5 sm:flex-row sm:items-center sm:justify-between"
            >
              <div className="min-w-0 space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-sm font-medium">{prova.titulo}</span>
                  {prova.ano && (
                    <Badge variant="secondary" className="gap-1 text-[11px]">
                      <Calendar className="h-3 w-3" />
                      {prova.ano}
                    </Badge>
                  )}
                  {prova.tipo_caderno && (
                    <Badge variant="outline" className="text-[11px]">
                      {prova.tipo_caderno}
                    </Badge>
                  )}
                </div>
                <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground">
                  {prova.cargo && <span>Cargo: {prova.cargo}</span>}
                  {prova.banca_examinadora && (
                    <span className="inline-flex items-center gap-1">
                      <Building2 className="h-3 w-3" />
                      {prova.banca_examinadora}
                    </span>
                  )}
                  {prova.orgao && <span>Órgão: {prova.orgao}</span>}
                </div>
              </div>

              <div className="flex shrink-0 flex-wrap items-center gap-2">
                {hasSource && (
                  <Button variant="outline" size="sm" asChild>
                    <a href={prova.source_url} target="_blank" rel="noreferrer">
                      <Link2 className="h-3.5 w-3.5" />
                      Fonte
                    </a>
                  </Button>
                )}
                {hasProva && (
                  <Button variant="outline" size="sm" asChild>
                    <a href={prova.prova_url!} target="_blank" rel="noreferrer">
                      <FileText className="h-3.5 w-3.5" />
                      Prova
                    </a>
                  </Button>
                )}
                {hasGabarito && (
                  <Button variant="outline" size="sm" asChild>
                    <a
                      href={prova.gabarito_url!}
                      target="_blank"
                      rel="noreferrer"
                    >
                      <FileCheck2 className="h-3.5 w-3.5" />
                      Gabarito
                    </a>
                  </Button>
                )}
                {!hasSource && !hasProva && !hasGabarito && (
                  <span className="inline-flex items-center gap-1 text-xs text-muted-foreground">
                    <ExternalLink className="h-3 w-3" />
                    Sem links
                  </span>
                )}
              </div>
            </div>
          );
        })}
      </CardContent>
    </Card>
  );
}
