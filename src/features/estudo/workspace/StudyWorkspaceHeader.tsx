import type { ReactNode } from "react";
import { ArrowLeft, CheckCircle2 } from "lucide-react";
import { Link } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";

interface StudyWorkspaceHeaderProps {
  backTo: string;
  backLabel: string;
  title: string;
  titleLeading?: ReactNode;
  headerBadges?: ReactNode;
  headerActions?: ReactNode;
  studiedCount: number;
  totalCount: number;
  showProgress: boolean;
}

export function StudyWorkspaceHeader({
  backTo,
  backLabel,
  title,
  titleLeading,
  headerBadges,
  headerActions,
  studiedCount,
  totalCount,
  showProgress,
}: StudyWorkspaceHeaderProps) {
  const pct =
    totalCount > 0 ? Math.min(100, Math.round((studiedCount / totalCount) * 100)) : 0;

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex min-w-0 flex-wrap items-center gap-2.5">
          <Button variant="ghost" size="sm" asChild className="-ml-2">
            <Link to={backTo}>
              <ArrowLeft className="h-4 w-4" />
              {backLabel}
            </Link>
          </Button>
          <div className="flex min-w-0 items-center gap-2">
            {titleLeading}
            <h1 className="truncate text-xl font-bold tracking-tight">
              {title}
            </h1>
          </div>
          {headerBadges}
        </div>
        {headerActions}
      </div>

      {showProgress && totalCount > 0 && (
        <div className="space-y-1.5 rounded-lg border bg-card px-4 py-2.5">
          <div className="flex items-center justify-between text-xs">
            <span className="inline-flex items-center gap-1.5 font-medium">
              <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" />
              {studiedCount} de {totalCount} estudados
            </span>
            <span className="font-semibold tabular-nums">{pct}%</span>
          </div>
          <Progress value={pct} className="h-1.5" />
        </div>
      )}
    </div>
  );
}
