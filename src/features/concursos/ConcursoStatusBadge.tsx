import { Badge } from "@/components/ui/badge";
import { CONCURSO_STATUS_LABELS } from "@/features/concursos/concursoFormat";
import { cn } from "@/lib/utils";
import type { ConcursoStatus } from "@/types/database";

const VISIBLE_STATUSES = new Set<ConcursoStatus>([
  "rumor",
  "previsto",
  "arquivado",
]);

const STATUS_CLASSES: Partial<Record<ConcursoStatus, string>> = {
  rumor:
    "border-amber-500/40 bg-amber-500/10 text-amber-700 dark:text-amber-300",
  previsto:
    "border-sky-500/40 bg-sky-500/10 text-sky-700 dark:text-sky-300",
  arquivado: "border-muted-foreground/30 bg-muted text-muted-foreground",
};

interface ConcursoStatusBadgeProps {
  status?: ConcursoStatus;
  className?: string;
}

export function ConcursoStatusBadge({
  status,
  className,
}: ConcursoStatusBadgeProps) {
  if (!status || !VISIBLE_STATUSES.has(status)) return null;

  return (
    <Badge
      variant="outline"
      className={cn(
        "shrink-0 px-2 py-0 text-[11px] font-medium",
        STATUS_CLASSES[status],
        className,
      )}
    >
      {CONCURSO_STATUS_LABELS[status]}
    </Badge>
  );
}
