import { Play } from "lucide-react";
import { Link } from "react-router-dom";
import { ActivityIcon } from "@/components/ui/activity-icons";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Tooltip } from "@/components/ui/tooltip";
import { LEVEL_LABELS } from "@/features/atividades/shared/scoring";
import type { AssuntoActivityRow } from "@/features/estudo/assuntoActivities";

interface AssuntoActivitiesTableProps {
  materiaId: string;
  assuntoId: string;
  rows: AssuntoActivityRow[];
  compact?: boolean;
}

export function AssuntoActivitiesTable({
  materiaId,
  assuntoId,
  rows,
  compact = false,
}: AssuntoActivitiesTableProps) {
  if (rows.length === 0) {
    return (
      <p className="py-3 text-center text-xs text-muted-foreground">
        Nenhuma atividade habilitada no seu perfil.
      </p>
    );
  }

  return (
    <div className="overflow-x-auto rounded-lg border">
      <table className="w-full text-xs">
        <thead className="border-b bg-muted/40 text-left text-muted-foreground">
          <tr>
            <th className="w-16 px-3 py-2 font-medium">Jogar</th>
            <th className="px-3 py-2 font-medium">Atividade</th>
            <th className="px-3 py-2 font-medium">Nível</th>
            <th className="px-3 py-2 text-right font-medium">Qtd.</th>
          </tr>
        </thead>
        <tbody className="divide-y">
          {rows.map((row) => {
            const href = `/atividades/${row.routeSlug}?materia=${encodeURIComponent(
              materiaId,
            )}&assunto=${encodeURIComponent(assuntoId)}&nivel=${row.nivel}&niveis=${row.nivel}`;
            const disabled = row.count === 0;
            return (
              <tr
                key={`${row.tipo}-${row.nivel}`}
                className="transition-colors hover:bg-muted/20"
              >
                <td className="px-3 py-2">
                  <Tooltip
                    content={
                      disabled
                        ? "Nenhum item disponível"
                        : `Jogar ${row.label} (${LEVEL_LABELS[row.nivel]})`
                    }
                    wrap
                  >
                    {disabled ? (
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        className="h-7 w-7"
                        disabled
                        aria-label={`Jogar ${row.label} indisponível`}
                      >
                        <Play className="h-3.5 w-3.5" />
                      </Button>
                    ) : (
                      <Button
                        variant="ghost"
                        size="icon"
                        className="h-7 w-7 text-primary hover:bg-primary/10"
                        asChild
                      >
                        <Link
                          to={href}
                          aria-label={`Jogar ${row.label} (${LEVEL_LABELS[row.nivel]})`}
                        >
                          <Play className="h-3.5 w-3.5" />
                        </Link>
                      </Button>
                    )}
                  </Tooltip>
                </td>
                <td className="px-3 py-2">
                  <div className="flex items-center gap-2 font-medium">
                    <ActivityIcon tipo={row.tipo} className="h-4 w-4 shrink-0" />
                    {!compact && <span>{row.label}</span>}
                    {compact && (
                      <span className="sr-only sm:not-sr-only">{row.label}</span>
                    )}
                  </div>
                </td>
                <td className="px-3 py-2">
                  <Badge variant="secondary" className="font-normal">
                    {LEVEL_LABELS[row.nivel]}
                  </Badge>
                </td>
                <td className="px-3 py-2 text-right font-mono font-medium">
                  {row.count}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
