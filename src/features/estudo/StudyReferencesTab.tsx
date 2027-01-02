import { useEffect } from "react";
import { ExternalLink, Library } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { STUDY_REFERENCE_LABELS } from "@/lib/studyReferences";
import { isSafeHttpUrl } from "@/lib/url";
import { cn } from "@/lib/utils";
import type { StudyReference } from "@/types/database";

interface StudyReferencesTabProps {
  references: StudyReference[];
  highlightedRefIndex: number | null;
}

export function StudyReferencesTab({
  references,
  highlightedRefIndex,
}: StudyReferencesTabProps) {
  useEffect(() => {
    if (highlightedRefIndex === null) return;
    const el = document.getElementById(`study-ref-${highlightedRefIndex + 1}`);
    if (el && typeof el.scrollIntoView === "function") {
      el.scrollIntoView({ behavior: "smooth", block: "center" });
    }
  }, [highlightedRefIndex]);

  if (references.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center rounded-lg border border-dashed px-4 py-12 text-center">
        <Library className="mb-3 h-9 w-9 text-muted-foreground/70" />
        <h3 className="font-semibold">Nenhuma referência cadastrada</h3>
        <p className="mt-1 max-w-sm text-sm text-muted-foreground">
          As referências oficiais e bibliográficas deste assunto aparecerão aqui
          quando publicadas.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-3">
      {references.map((ref, idx) => {
        const refNum = idx + 1;
        const isHighlighted = highlightedRefIndex === idx;

        return (
          <div
            key={`${ref.titulo}-${idx}`}
            id={`study-ref-${refNum}`}
            data-highlighted={isHighlighted ? "true" : "false"}
            className={cn(
              "flex flex-col gap-2 rounded-lg border p-3.5 transition-colors sm:flex-row sm:items-start sm:justify-between",
              isHighlighted &&
                "border-primary bg-primary/10 ring-2 ring-primary/30",
            )}
          >
            <div className="space-y-1">
              <div className="flex flex-wrap items-center gap-2">
                <span className="inline-flex h-5 min-w-5 items-center justify-center rounded bg-muted px-1 font-mono text-[11px] font-semibold text-foreground">
                  {refNum}
                </span>
                <Badge variant="secondary" className="text-[11px]">
                  {STUDY_REFERENCE_LABELS[ref.tipo]}
                </Badge>
                <span className="text-sm font-medium">{ref.titulo}</span>
                {isHighlighted && (
                  <Badge variant="default" className="text-[10px]">
                    Em destaque
                  </Badge>
                )}
              </div>
              {ref.autor_ou_orgao && (
                <p className="text-xs text-muted-foreground">
                  {ref.autor_ou_orgao}
                </p>
              )}
              {ref.observacao && (
                <p className="text-xs text-foreground/80">{ref.observacao}</p>
              )}
            </div>

            {ref.url && isSafeHttpUrl(ref.url) && (
              <Button
                variant="outline"
                size="sm"
                asChild
                className="shrink-0"
              >
                <a href={ref.url} target="_blank" rel="noreferrer">
                  <ExternalLink className="h-3.5 w-3.5" />
                  Abrir fonte
                </a>
              </Button>
            )}
          </div>
        );
      })}
    </div>
  );
}
