import { useEffect, useMemo, useState, type ReactNode } from "react";
import { BookOpen, ChevronLeft, ChevronRight } from "lucide-react";
import { useLocation } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import {
  buildAssuntoActivityRows,
  buildItemCountsMap,
} from "@/features/estudo/assuntoActivities";
import { normalizeStudyVideos } from "@/features/estudo/studyVideos";
import {
  StudyAssuntoViewer,
  type StudyTab,
} from "@/features/estudo/workspace/StudyAssuntoViewer";
import { StudyContentSidebar } from "@/features/estudo/workspace/StudyContentSidebar";
import { StudyWorkspaceHeader } from "@/features/estudo/workspace/StudyWorkspaceHeader";
import type { AssuntoProgressEvent } from "@/features/progresso/assuntoProgress";
import { useLocalStorageState } from "@/hooks/useLocalStorageState";
import { annotateMarkdownWithReferences } from "@/lib/studyCitations";
import {
  filterStudyContent,
  type StudyMateriaGroup,
} from "@/lib/studyFilter";
import { normalizeStudyReferences } from "@/lib/studyReferences";
import { cn } from "@/lib/utils";
import type {
  Assunto,
  AssuntoProgresso,
  AtividadeTipo,
  ConteudoProgramatico,
  Flashcard,
  Flipcard,
  Materia,
  Questao,
} from "@/types/database";

const CONTENT_LIST_STORAGE_KEY = "xilas_study_content_list_collapsed";

export interface StudyWorkspaceProps {
  backTo: string;
  backLabel: string;
  title: string;
  titleLeading?: ReactNode;
  headerBadges?: ReactNode;
  headerActions?: ReactNode;
  materias: Materia[];
  catalogMateriaIds?: ReadonlySet<string>;
  assuntos: Assunto[];
  flashcards: Pick<
    Flashcard,
    "id" | "materia_id" | "assunto_id" | "nivel" | "topicos"
  >[];
  flipcards: Pick<
    Flipcard,
    "id" | "materia_id" | "assunto_id" | "nivel" | "pergunta"
  >[];
  questoes: Pick<
    Questao,
    "id" | "materia_id" | "assunto_id" | "tipo" | "nivel" | "enunciado"
  >[];
  enabledActivities: AtividadeTipo[];
  selectedAssunto: Assunto | null;
  onSelectAssunto: (assuntoId: string) => void;
  getMateriaHref: (materiaId: string) => string;
  emptyStateExtraActions?: ReactNode;
  unlinkedConteudos?: ConteudoProgramatico[];
  estudadoByAssuntoId?: ReadonlyMap<string, boolean>;
  progressByAssuntoId?: ReadonlyMap<string, AssuntoProgresso>;
  pendingAssuntoProgressId?: string | null;
  onToggleAssuntoEstudado?: (assuntoId: string, nextValue: boolean) => void;
  onTransitionAssunto?: (assuntoId: string, event: AssuntoProgressEvent) => void;
}

export function StudyWorkspace({
  backTo,
  backLabel,
  title,
  titleLeading,
  headerBadges,
  headerActions,
  materias,
  catalogMateriaIds,
  assuntos,
  flashcards,
  flipcards,
  questoes,
  enabledActivities,
  selectedAssunto,
  onSelectAssunto,
  getMateriaHref,
  emptyStateExtraActions,
  unlinkedConteudos = [],
  estudadoByAssuntoId,
  progressByAssuntoId,
  pendingAssuntoProgressId = null,
  onToggleAssuntoEstudado,
  onTransitionAssunto,
}: StudyWorkspaceProps) {
  const location = useLocation();
  const [activeTab, setActiveTab] = useState<StudyTab>("resumo");
  const [highlightedRefIndex, setHighlightedRefIndex] = useState<number | null>(
    null,
  );
  const [search, setSearch] = useState("");
  const [collapsedMaterias, setCollapsedMaterias] = useState<
    Record<string, boolean>
  >({});
  const [desktopListCollapsed, setDesktopListCollapsed] =
    useLocalStorageState<boolean>(CONTENT_LIST_STORAGE_KEY, false, {
      serialize: (v) => String(v),
      deserialize: (raw) => raw === "true",
    });
  const [mobileListOpen, setMobileListOpen] = useState(false);

  // Salva último assunto visitado para "Continuar de onde parei" no Dashboard
  useEffect(() => {
    if (!selectedAssunto) return;
    try {
      localStorage.setItem(
        "xilas_last_assunto",
        JSON.stringify({
          assuntoId: selectedAssunto.id,
          titulo: selectedAssunto.titulo,
          path: location.pathname,
          at: new Date().toISOString(),
        }),
      );
    } catch {
      // ignore storage quota errors
    }
  }, [location.pathname, selectedAssunto]);

  // Transição automática pendente -> estudando após 60s aberto
  useEffect(() => {
    if (!selectedAssunto || !onTransitionAssunto) return;
    const status = progressByAssuntoId?.get(selectedAssunto.id)?.status ?? "pendente";
    if (status !== "pendente") return;

    const timer = window.setTimeout(() => {
      onTransitionAssunto(selectedAssunto.id, { type: "open_60s" });
    }, 60_000);
    return () => window.clearTimeout(timer);
  }, [onTransitionAssunto, progressByAssuntoId, selectedAssunto]);

  useEffect(() => {
    setHighlightedRefIndex(null);
  }, [selectedAssunto?.id]);

  const materiaMap = useMemo(
    () => new Map(materias.map((m) => [m.id, m])),
    [materias],
  );

  const materiaGroups: StudyMateriaGroup[] = useMemo(() => {
    const byMateria = new Map<string, Assunto[]>();
    for (const a of assuntos) {
      const list = byMateria.get(a.materia_id) ?? [];
      list.push(a);
      byMateria.set(a.materia_id, list);
    }
    return materias
      .map((m) => ({ materia: m, assuntos: byMateria.get(m.id) ?? [] }))
      .filter((g) => g.assuntos.length > 0);
  }, [assuntos, materias]);

  const filtered = useMemo(
    () => filterStudyContent(materiaGroups, unlinkedConteudos, search),
    [materiaGroups, unlinkedConteudos, search],
  );

  const countsMap = useMemo(
    () => buildItemCountsMap({ flashcards, flipcards, questoes }),
    [flashcards, flipcards, questoes],
  );

  const selectedActivities = useMemo(() => {
    if (!selectedAssunto) return { rows: [], totalCount: 0 };
    return buildAssuntoActivityRows(
      selectedAssunto.id,
      countsMap,
      enabledActivities,
    );
  }, [countsMap, enabledActivities, selectedAssunto]);

  const references = useMemo(
    () => normalizeStudyReferences(selectedAssunto?.referencias),
    [selectedAssunto?.referencias],
  );
  const videos = useMemo(
    () => normalizeStudyVideos(selectedAssunto?.videos),
    [selectedAssunto?.videos],
  );
  const annotatedContent = useMemo(
    () =>
      annotateMarkdownWithReferences(
        selectedAssunto?.conteudo_completo ?? "",
        references,
      ),
    [references, selectedAssunto?.conteudo_completo],
  );

  const studiedCount = useMemo(
    () =>
      assuntos.filter((a) => {
        const prog = progressByAssuntoId?.get(a.id);
        if (prog) return prog.status === "estudado" || prog.status === "revisado";
        return Boolean(estudadoByAssuntoId?.get(a.id));
      }).length,
    [assuntos, estudadoByAssuntoId, progressByAssuntoId],
  );

  const currentIdx = selectedAssunto
    ? assuntos.findIndex((a) => a.id === selectedAssunto.id)
    : -1;
  const prevAssunto = currentIdx > 0 ? assuntos[currentIdx - 1] : null;
  const nextAssunto =
    currentIdx >= 0 && currentIdx < assuntos.length - 1
      ? assuntos[currentIdx + 1]
      : null;

  const isSelectedStudied = selectedAssunto
    ? Boolean(estudadoByAssuntoId?.get(selectedAssunto.id)) ||
      progressByAssuntoId?.get(selectedAssunto.id)?.status === "estudado" ||
      progressByAssuntoId?.get(selectedAssunto.id)?.status === "revisado"
    : false;

  const handleCitationClick = (refIndex: number) => {
    setHighlightedRefIndex(refIndex);
    setActiveTab("referencias");
  };

  return (
    <div className="space-y-4 pb-16 lg:pb-0">
      <StudyWorkspaceHeader
        backTo={backTo}
        backLabel={backLabel}
        title={title}
        titleLeading={titleLeading}
        headerBadges={headerBadges}
        headerActions={headerActions}
        studiedCount={studiedCount}
        totalCount={assuntos.length}
        showProgress={Boolean(onToggleAssuntoEstudado || onTransitionAssunto)}
      />

      <div
        className={cn(
          "grid gap-4",
          desktopListCollapsed ? "lg:grid-cols-[1fr_auto]" : "lg:grid-cols-12",
        )}
      >
        <div
          className={cn(
            "min-w-0 space-y-4",
            desktopListCollapsed ? "lg:col-auto" : "lg:col-span-8",
          )}
        >
          {selectedAssunto ? (
            <StudyAssuntoViewer
              assunto={selectedAssunto}
              materiaId={selectedAssunto.materia_id}
              materiaNome={materiaMap.get(selectedAssunto.materia_id)?.nome}
              activeTab={activeTab}
              onActiveTabChange={setActiveTab}
              annotatedContent={annotatedContent}
              references={references}
              videos={videos}
              highlightedRefIndex={highlightedRefIndex}
              onCitationClick={handleCitationClick}
              activityRows={selectedActivities.rows}
              totalActivityItems={selectedActivities.totalCount}
              isStudied={isSelectedStudied}
              progressRow={progressByAssuntoId?.get(selectedAssunto.id)}
              isPendingProgress={pendingAssuntoProgressId === selectedAssunto.id}
              hasNextAssunto={Boolean(nextAssunto)}
              onToggleEstudado={
                onToggleAssuntoEstudado
                  ? (nextVal) =>
                      onToggleAssuntoEstudado(selectedAssunto.id, nextVal)
                  : undefined
              }
              onStudyAndNext={
                onToggleAssuntoEstudado && nextAssunto
                  ? () => {
                      onToggleAssuntoEstudado(selectedAssunto.id, true);
                      onSelectAssunto(nextAssunto.id);
                    }
                  : undefined
              }
              onRegisterReview={
                onTransitionAssunto
                  ? () =>
                      onTransitionAssunto(selectedAssunto.id, {
                        type: "register_review",
                      })
                  : undefined
              }
              onNextAssunto={
                nextAssunto ? () => onSelectAssunto(nextAssunto.id) : undefined
              }
            />
          ) : (
            <Card className="border-dashed">
              <CardContent className="flex flex-col items-center justify-center gap-3 py-12 text-center">
                <BookOpen className="h-10 w-10 text-muted-foreground" />
                <p className="text-sm font-semibold">
                  Nenhum assunto disponível para estudo ainda
                </p>
                {emptyStateExtraActions}
              </CardContent>
            </Card>
          )}
        </div>

        <div
          className={cn(
            "order-first lg:order-last",
            desktopListCollapsed ? "lg:col-auto" : "lg:col-span-4",
          )}
        >
          <StudyContentSidebar
            groups={filtered.groups}
            unlinkedConteudos={filtered.unlinkedConteudos}
            catalogMateriaIds={catalogMateriaIds}
            selectedAssuntoId={selectedAssunto?.id ?? null}
            search={search}
            onSearchChange={setSearch}
            collapsedMaterias={collapsedMaterias}
            onToggleMateriaCollapsed={(mid) =>
              setCollapsedMaterias((prev) => ({ ...prev, [mid]: !prev[mid] }))
            }
            desktopCollapsed={desktopListCollapsed}
            onToggleDesktopCollapsed={() =>
              setDesktopListCollapsed((prev) => !prev)
            }
            mobileOpen={mobileListOpen}
            onMobileOpenChange={setMobileListOpen}
            onSelectAssunto={onSelectAssunto}
            getMateriaHref={getMateriaHref}
            estudadoByAssuntoId={estudadoByAssuntoId}
            progressByAssuntoId={progressByAssuntoId}
            totalAssuntosCount={assuntos.length}
          />
        </div>
      </div>

      {/* Barra fixa inferior no mobile (< lg) */}
      {assuntos.length > 1 && (
        <div className="fixed inset-x-0 bottom-0 z-20 flex items-center justify-between gap-2 border-t bg-card px-4 py-2.5 lg:hidden">
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={!prevAssunto}
            onClick={() => prevAssunto && onSelectAssunto(prevAssunto.id)}
          >
            <ChevronLeft className="h-4 w-4" />
            Anterior
          </Button>
          <span className="text-xs text-muted-foreground tabular-nums">
            {currentIdx >= 0 ? `${currentIdx + 1} / ${assuntos.length}` : ""}
          </span>
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={!nextAssunto}
            onClick={() => nextAssunto && onSelectAssunto(nextAssunto.id)}
          >
            Próximo
            <ChevronRight className="h-4 w-4" />
          </Button>
        </div>
      )}
    </div>
  );
}
