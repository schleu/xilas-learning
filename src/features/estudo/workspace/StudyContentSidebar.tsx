import {
  BookOpen,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  ListTree,
  PanelRightClose,
  PanelRightOpen,
  Search,
  X,
} from "lucide-react";
import { Link } from "react-router-dom";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Tooltip } from "@/components/ui/tooltip";
import { ASSUNTO_STATUS_META } from "@/features/progresso/assuntoProgress";
import { useMobileDrawerState } from "@/hooks/useMobileDrawerState";
import type { StudyMateriaGroup } from "@/lib/studyFilter";
import { cn } from "@/lib/utils";
import type {
  AssuntoProgresso,
  ConteudoProgramatico,
} from "@/types/database";

interface StudyContentSidebarProps {
  groups: StudyMateriaGroup[];
  unlinkedConteudos: ConteudoProgramatico[];
  catalogMateriaIds?: ReadonlySet<string>;
  selectedAssuntoId: string | null;
  search: string;
  onSearchChange: (v: string) => void;
  collapsedMaterias: Record<string, boolean>;
  onToggleMateriaCollapsed: (materiaId: string) => void;
  desktopCollapsed: boolean;
  onToggleDesktopCollapsed: () => void;
  mobileOpen: boolean;
  onMobileOpenChange: (open: boolean) => void;
  onSelectAssunto: (assuntoId: string) => void;
  getMateriaHref: (materiaId: string) => string;
  estudadoByAssuntoId?: ReadonlyMap<string, boolean>;
  progressByAssuntoId?: ReadonlyMap<string, AssuntoProgresso>;
  totalAssuntosCount: number;
}

export function StudyContentSidebar({
  groups,
  unlinkedConteudos,
  catalogMateriaIds,
  selectedAssuntoId,
  search,
  onSearchChange,
  collapsedMaterias,
  onToggleMateriaCollapsed,
  desktopCollapsed,
  onToggleDesktopCollapsed,
  mobileOpen,
  onMobileOpenChange,
  onSelectAssunto,
  getMateriaHref,
  estudadoByAssuntoId,
  progressByAssuntoId,
  totalAssuntosCount,
}: StudyContentSidebarProps) {
  useMobileDrawerState(mobileOpen, () => onMobileOpenChange(false), 1024);

  const handleSelect = (assuntoId: string) => {
    onSelectAssunto(assuntoId);
    onMobileOpenChange(false);
    const el = document.getElementById("study-assunto-heading");
    if (el && typeof el.scrollIntoView === "function") {
      el.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  };

  const renderListBody = () => (
    <div className="space-y-3">
      <div className="relative">
        <Search className="pointer-events-none absolute left-2.5 top-2.5 h-3.5 w-3.5 text-muted-foreground" />
        <Input
          value={search}
          onChange={(e) => onSearchChange(e.target.value)}
          placeholder="Buscar assunto..."
          className="h-8 pl-8 text-xs"
        />
      </div>

      {groups.length === 0 && unlinkedConteudos.length === 0 ? (
        <p className="py-6 text-center text-xs text-muted-foreground">
          Nenhum assunto encontrado.
        </p>
      ) : (
        <div className="space-y-2.5">
          {groups.map(({ materia, assuntos }) => {
            const isCollapsed = Boolean(collapsedMaterias[materia.id]);
            const isCatalog = Boolean(catalogMateriaIds?.has(materia.id));
            return (
              <div key={materia.id} className="rounded-lg border bg-background">
                <div className="flex items-center justify-between gap-2 px-2.5 py-2">
                  <button
                    type="button"
                    onClick={() => onToggleMateriaCollapsed(materia.id)}
                    className="flex min-w-0 flex-1 items-center gap-1.5 text-left text-xs font-semibold cursor-pointer"
                  >
                    {isCollapsed ? (
                      <ChevronRight className="h-3.5 w-3.5 shrink-0 text-muted-foreground" />
                    ) : (
                      <ChevronDown className="h-3.5 w-3.5 shrink-0 text-muted-foreground" />
                    )}
                    <span
                      className="h-2.5 w-2.5 shrink-0 rounded-full"
                      style={{ backgroundColor: materia.cor }}
                    />
                    <span className="truncate">{materia.nome}</span>
                    {isCatalog && (
                      <Badge variant="outline" className="ml-1 shrink-0 text-[10px]">
                        Catálogo
                      </Badge>
                    )}
                  </button>
                  <Tooltip content="Abrir página da matéria">
                    <Link
                      to={getMateriaHref(materia.id)}
                      className="shrink-0 text-muted-foreground hover:text-primary"
                      aria-label={`Ver ${materia.nome}`}
                    >
                      <BookOpen className="h-3.5 w-3.5" />
                    </Link>
                  </Tooltip>
                </div>

                {!isCollapsed && (
                  <ul className="divide-y border-t">
                    {assuntos.map((assunto) => {
                      const active = assunto.id === selectedAssuntoId;
                      const prog = progressByAssuntoId?.get(assunto.id);
                      const studied =
                        Boolean(estudadoByAssuntoId?.get(assunto.id)) ||
                        prog?.status === "estudado" ||
                        prog?.status === "revisado";
                      const status =
                        prog?.status ?? (studied ? "estudado" : "pendente");

                      return (
                        <li key={assunto.id}>
                          <button
                            type="button"
                            onClick={() => handleSelect(assunto.id)}
                            className={cn(
                              "flex w-full items-start justify-between gap-2 px-3 py-2 text-left text-xs transition-colors cursor-pointer",
                              active
                                ? "bg-primary/10 font-semibold text-primary"
                                : "hover:bg-accent/50",
                            )}
                          >
                            <span className="flex min-w-0 items-start gap-2">
                              {studied && (
                                <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-600" />
                              )}
                              <span className="line-clamp-2">{assunto.titulo}</span>
                            </span>
                            {status !== "pendente" && (
                              <Badge
                                variant="outline"
                                className={cn(
                                  "shrink-0 px-1.5 py-0 text-[9px]",
                                  ASSUNTO_STATUS_META[status].badgeClass,
                                )}
                              >
                                {ASSUNTO_STATUS_META[status].label}
                              </Badge>
                            )}
                          </button>
                        </li>
                      );
                    })}
                  </ul>
                )}
              </div>
            );
          })}

          {unlinkedConteudos.length > 0 && (
            <div className="rounded-lg border border-dashed p-2.5 text-xs">
              <p className="mb-1.5 font-semibold text-muted-foreground">
                Outros tópicos do edital ({unlinkedConteudos.length})
              </p>
              <ul className="space-y-1 text-muted-foreground">
                {unlinkedConteudos.map((c) => (
                  <li key={c.id} className="truncate">
                    • {c.titulo}
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      )}
    </div>
  );

  return (
    <>
      {/* Trigger mobile (< lg) */}
      <div className="flex justify-end lg:hidden">
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={() => onMobileOpenChange(true)}
          aria-expanded={mobileOpen}
          aria-controls="study-content-list-panel"
        >
          <ListTree className="h-4 w-4" />
          Lista do Conteúdo ({totalAssuntosCount})
        </Button>
      </div>

      {/* Painel mobile em tela inteira */}
      {mobileOpen && (
        <div
          id="study-content-list-panel"
          role="dialog"
          aria-modal="true"
          aria-label="Lista do Conteúdo"
          className="fixed inset-0 z-50 flex h-dvh w-full flex-col bg-card lg:hidden"
        >
          <div className="flex h-14 shrink-0 items-center justify-between border-b px-4">
            <span className="flex items-center gap-2 text-sm font-semibold">
              <ListTree className="h-4 w-4 text-primary" />
              Lista do Conteúdo
            </span>
            <Button
              type="button"
              variant="ghost"
              size="icon"
              onClick={() => onMobileOpenChange(false)}
              aria-label="Fechar lista do conteúdo"
            >
              <X className="h-5 w-5" />
            </Button>
          </div>
          <div className="flex-1 overflow-y-auto p-4">{renderListBody()}</div>
        </div>
      )}

      {/* Faixa colapsada no desktop */}
      {desktopCollapsed ? (
        <div className="hidden lg:flex lg:flex-col lg:items-center lg:gap-2">
          <Tooltip content="Expandir lista do conteúdo" side="left">
            <Button
              type="button"
              variant="outline"
              size="icon"
              aria-expanded="false"
              aria-label="Expandir lista do conteúdo"
              onClick={onToggleDesktopCollapsed}
            >
              <PanelRightOpen className="h-4 w-4" />
            </Button>
          </Tooltip>
        </div>
      ) : (
        <Card className="hidden lg:block lg:sticky lg:top-4 lg:max-h-[calc(100vh-2rem)] lg:overflow-y-auto">
          <CardHeader className="flex-row items-center justify-between space-y-0 pb-3">
            <CardTitle className="flex items-center gap-2 text-sm">
              <ListTree className="h-4 w-4 text-primary" />
              Lista do Conteúdo
            </CardTitle>
            <Tooltip content="Recolher lista do conteúdo" side="left">
              <Button
                type="button"
                variant="ghost"
                size="icon"
                className="h-7 w-7"
                aria-expanded="true"
                aria-label="Recolher lista do conteúdo"
                onClick={onToggleDesktopCollapsed}
              >
                <PanelRightClose className="h-4 w-4" />
              </Button>
            </Tooltip>
          </CardHeader>
          <CardContent className="pt-0">{renderListBody()}</CardContent>
        </Card>
      )}
    </>
  );
}
