import { useState, type ReactNode } from "react";
import { HelpCircle, Maximize2, Minimize2, XCircle } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Progress } from "@/components/ui/progress";
import { Tooltip } from "@/components/ui/tooltip";
import { useFocusMode } from "@/features/atividades/shared/FocusModeContext";

export interface ShortcutHint {
  keys: string;
  label: string;
}

interface ActivityLayoutProps {
  title: string;
  materiaNome?: string;
  badges?: ReactNode;
  progressCurrent: number;
  progressTotal: number;
  timerNode?: ReactNode;
  shortcuts?: ShortcutHint[];
  showFocusToggle?: boolean;
  onRequestExit: () => void;
  exitLabel?: string;
  helpOpen?: boolean;
  onHelpOpenChange?: (open: boolean) => void;
  children: ReactNode;
}

export function ActivityLayout({
  title,
  materiaNome,
  badges,
  progressCurrent,
  progressTotal,
  timerNode,
  shortcuts = [],
  showFocusToggle = false,
  onRequestExit,
  exitLabel = "Encerrar",
  helpOpen: controlledHelpOpen,
  onHelpOpenChange,
  children,
}: ActivityLayoutProps) {
  const { focusMode, toggleFocusMode } = useFocusMode();
  const [internalHelpOpen, setInternalHelpOpen] = useState(false);

  const helpOpen = controlledHelpOpen ?? internalHelpOpen;
  const setHelpOpen = onHelpOpenChange ?? setInternalHelpOpen;

  const pct =
    progressTotal > 0
      ? Math.min(100, Math.round((progressCurrent / progressTotal) * 100))
      : 0;

  return (
    <div className="mx-auto max-w-3xl space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border bg-card px-4 py-2.5 shadow-sm">
        <div className="flex min-w-0 flex-wrap items-center gap-2">
          <span className="truncate text-sm font-semibold">{title}</span>
          {materiaNome && (
            <Badge variant="outline" className="max-w-[180px] truncate">
              {materiaNome}
            </Badge>
          )}
          {badges}
        </div>

        <div className="flex items-center gap-2">
          {timerNode}
          <span className="text-xs font-medium text-muted-foreground tabular-nums">
            {progressCurrent} / {progressTotal}
          </span>

          {showFocusToggle && (
            <Tooltip
              content={focusMode ? "Sair do Modo Foco" : "Ativar Modo Foco"}
            >
              <Button
                type="button"
                variant="ghost"
                size="icon"
                className="h-8 w-8"
                onClick={toggleFocusMode}
                aria-label={focusMode ? "Sair do Modo Foco" : "Ativar Modo Foco"}
              >
                {focusMode ? (
                  <Minimize2 className="h-4 w-4" />
                ) : (
                  <Maximize2 className="h-4 w-4" />
                )}
              </Button>
            </Tooltip>
          )}

          {shortcuts.length > 0 && (
            <Tooltip content="Atalhos de teclado (?)">
              <Button
                type="button"
                variant="ghost"
                size="icon"
                className="h-8 w-8"
                onClick={() => setHelpOpen(true)}
                aria-label="Atalhos de teclado"
              >
                <HelpCircle className="h-4 w-4" />
              </Button>
            </Tooltip>
          )}

          <Button
            type="button"
            variant="outline"
            size="sm"
            className="h-8 gap-1.5"
            onClick={onRequestExit}
          >
            <XCircle className="h-3.5 w-3.5" />
            <span>{exitLabel}</span>
          </Button>
        </div>
      </div>

      <Progress value={pct} />

      {children}

      <Dialog open={helpOpen} onOpenChange={setHelpOpen}>
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle>Atalhos de teclado</DialogTitle>
            <DialogDescription>
              Use o teclado para responder mais rápido durante a sessão.
            </DialogDescription>
          </DialogHeader>
          <ul className="space-y-2 text-sm">
            {shortcuts.map((s) => (
              <li
                key={s.keys}
                className="flex items-center justify-between gap-3 rounded-md border px-3 py-2"
              >
                <span className="text-muted-foreground">{s.label}</span>
                <kbd className="rounded border bg-muted px-2 py-0.5 font-mono text-xs font-semibold">
                  {s.keys}
                </kbd>
              </li>
            ))}
          </ul>
        </DialogContent>
      </Dialog>
    </div>
  );
}
