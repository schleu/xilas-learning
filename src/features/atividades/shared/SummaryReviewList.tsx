import { useState } from "react";
import { CheckCircle2, ChevronDown, ChevronUp, XCircle } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { StudyMarkdown } from "@/components/ui/study-markdown";

export interface SummaryReviewItem {
  id: string;
  titulo: string;
  acertou: boolean;
  pontos: number;
  detalhe?: string;
  respostaUsuario?: string | null;
  gabarito?: string;
  explicacao?: string | null;
}

interface SummaryReviewListProps {
  items: SummaryReviewItem[];
  wrongCount: number;
  onlyErrors: boolean;
  onToggleOnlyErrors: () => void;
}

export function SummaryReviewList({
  items,
  wrongCount,
  onlyErrors,
  onToggleOnlyErrors,
}: SummaryReviewListProps) {
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const visibleItems = onlyErrors ? items.filter((i) => !i.acertou) : items;

  if (items.length === 0) return null;

  return (
    <div className="space-y-2.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="text-sm font-semibold">
          Revisão dos Itens ({visibleItems.length})
        </h3>
        {wrongCount > 0 && (
          <Button
            type="button"
            variant={onlyErrors ? "default" : "outline"}
            size="sm"
            className="h-7 text-xs"
            onClick={onToggleOnlyErrors}
          >
            {onlyErrors ? "Mostrando só erros" : "Mostrar só erros"} (
            {wrongCount})
          </Button>
        )}
      </div>

      <div className="max-h-96 space-y-2 overflow-y-auto pr-1">
        {visibleItems.map((item, idx) => {
          const rowKey = `${item.id}-${idx}`;
          const isOpen = expandedId === rowKey;
          const hasDetails = Boolean(
            item.detalhe ||
              item.respostaUsuario !== undefined ||
              item.gabarito ||
              item.explicacao,
          );

          return (
            <div key={rowKey} className="overflow-hidden rounded-lg border text-sm">
              <button
                type="button"
                onClick={() => hasDetails && setExpandedId(isOpen ? null : rowKey)}
                className="flex w-full items-start justify-between gap-3 p-3 text-left transition-colors hover:bg-muted/30 cursor-pointer"
              >
                <div className="flex min-w-0 items-start gap-2.5">
                  {item.acertou ? (
                    <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
                  ) : (
                    <XCircle className="mt-0.5 h-4 w-4 shrink-0 text-destructive" />
                  )}
                  <p className="font-medium leading-snug">{item.titulo}</p>
                </div>
                <div className="flex shrink-0 items-center gap-2">
                  <Badge variant={item.acertou ? "default" : "secondary"}>
                    +{item.pontos} pts
                  </Badge>
                  {hasDetails &&
                    (isOpen ? (
                      <ChevronUp className="h-4 w-4 text-muted-foreground" />
                    ) : (
                      <ChevronDown className="h-4 w-4 text-muted-foreground" />
                    ))}
                </div>
              </button>

              {isOpen && hasDetails && (
                <div className="space-y-2 border-t bg-muted/20 px-3.5 py-3 text-xs">
                  {item.respostaUsuario !== undefined && (
                    <div>
                      <span className="font-semibold">Sua resposta: </span>
                      <span
                        className={
                          item.acertou
                            ? "text-emerald-700 dark:text-emerald-400"
                            : "text-destructive"
                        }
                      >
                        {item.respostaUsuario || "—"}
                      </span>
                    </div>
                  )}
                  {item.gabarito && (
                    <div>
                      <span className="font-semibold">Gabarito: </span>
                      <span className="text-emerald-700 dark:text-emerald-400">
                        {item.gabarito}
                      </span>
                    </div>
                  )}
                  {item.detalhe && !item.gabarito && (
                    <p className="text-muted-foreground">{item.detalhe}</p>
                  )}
                  {item.explicacao && (
                    <div className="pt-1">
                      <StudyMarkdown content={item.explicacao} compact />
                    </div>
                  )}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
