import {
  ArrowRight,
  CheckCircle2,
  Circle,
  Loader2,
  RefreshCw,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { StudyMarkdown } from "@/components/ui/study-markdown";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { AssuntoActivitiesTable } from "@/features/estudo/components/AssuntoActivitiesTable";
import type { AssuntoActivityRow } from "@/features/estudo/assuntoActivities";
import { StudyReferencesTab } from "@/features/estudo/StudyReferencesTab";
import { StudyVideosTab } from "@/features/estudo/StudyVideosTab";
import { ASSUNTO_STATUS_META } from "@/features/progresso/assuntoProgress";
import { cn } from "@/lib/utils";
import type { NormalizedStudyVideo } from "@/features/estudo/studyVideos";
import type {
  Assunto,
  AssuntoProgresso,
  StudyReference,
} from "@/types/database";

export type StudyTab =
  | "resumo"
  | "conteudo_completo"
  | "videos"
  | "referencias"
  | "atividades";

interface StudyAssuntoViewerProps {
  assunto: Assunto;
  materiaId: string;
  materiaNome?: string;
  activeTab: StudyTab;
  onActiveTabChange: (tab: StudyTab) => void;
  annotatedContent: string;
  references: StudyReference[];
  videos: NormalizedStudyVideo[];
  highlightedRefIndex: number | null;
  onCitationClick: (refIndex: number) => void;
  activityRows: AssuntoActivityRow[];
  totalActivityItems: number;
  isStudied: boolean;
  progressRow?: AssuntoProgresso;
  isPendingProgress: boolean;
  hasNextAssunto: boolean;
  onToggleEstudado?: (nextValue: boolean) => void;
  onStudyAndNext?: () => void;
  onRegisterReview?: () => void;
  onNextAssunto?: () => void;
}

export function StudyAssuntoViewer({
  assunto,
  materiaId,
  materiaNome,
  activeTab,
  onActiveTabChange,
  annotatedContent,
  references,
  videos,
  highlightedRefIndex,
  onCitationClick,
  activityRows,
  totalActivityItems,
  isStudied,
  progressRow,
  isPendingProgress,
  hasNextAssunto,
  onToggleEstudado,
  onStudyAndNext,
  onRegisterReview,
  onNextAssunto,
}: StudyAssuntoViewerProps) {
  const status = progressRow?.status ?? (isStudied ? "estudado" : "pendente");

  return (
    <Card>
      <CardHeader className="space-y-3 pb-3">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              {materiaNome && <Badge variant="outline">{materiaNome}</Badge>}
              <Badge
                variant="outline"
                className={cn(ASSUNTO_STATUS_META[status].badgeClass)}
              >
                {ASSUNTO_STATUS_META[status].label}
              </Badge>
            </div>
            <CardTitle id="study-assunto-heading" className="text-xl">
              {assunto.titulo}
            </CardTitle>
            {assunto.descricao && (
              <p className="text-sm text-muted-foreground">{assunto.descricao}</p>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {onToggleEstudado && (
              <Button
                type="button"
                variant={isStudied ? "secondary" : "outline"}
                size="sm"
                disabled={isPendingProgress}
                onClick={() => onToggleEstudado(!isStudied)}
              >
                {isPendingProgress ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : isStudied ? (
                  <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" />
                ) : (
                  <Circle className="h-3.5 w-3.5" />
                )}
                {isStudied ? "Estudado" : "Marcar como estudado"}
              </Button>
            )}

            {isStudied && onRegisterReview && (
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={isPendingProgress}
                onClick={onRegisterReview}
              >
                <RefreshCw className="h-3.5 w-3.5" />
                Registrar revisão
              </Button>
            )}
          </div>
        </div>
      </CardHeader>

      <CardContent className="space-y-4">
        <Tabs
          value={activeTab}
          onValueChange={(v) => onActiveTabChange(v as StudyTab)}
        >
          <TabsList className="flex h-auto w-full flex-wrap justify-start gap-1">
            <TabsTrigger value="resumo">Resumo</TabsTrigger>
            <TabsTrigger value="conteudo_completo">
              Conteúdo completo
            </TabsTrigger>
            <TabsTrigger value="videos">Vídeos ({videos.length})</TabsTrigger>
            <TabsTrigger value="referencias">
              Referência do conteúdo ({references.length})
            </TabsTrigger>
            <TabsTrigger value="atividades">
              Atividades ({totalActivityItems})
            </TabsTrigger>
          </TabsList>

          <TabsContent value="resumo" className="pt-3">
            {assunto.resumo?.trim() ? (
              <StudyMarkdown
                content={assunto.resumo}
                references={references}
                onCitationClick={onCitationClick}
              />
            ) : (
              <p className="py-8 text-center text-sm text-muted-foreground">
                Resumo ainda não publicado para este assunto.
              </p>
            )}
          </TabsContent>

          <TabsContent value="conteudo_completo" className="pt-3">
            {annotatedContent.trim() ? (
              <StudyMarkdown
                content={annotatedContent}
                references={references}
                onCitationClick={onCitationClick}
              />
            ) : (
              <p className="py-8 text-center text-sm text-muted-foreground">
                Conteúdo completo ainda não publicado para este assunto.
              </p>
            )}
          </TabsContent>

          <TabsContent value="videos" className="pt-3">
            <StudyVideosTab assuntoId={assunto.id} videos={videos} />
          </TabsContent>

          <TabsContent value="referencias" className="pt-3">
            <StudyReferencesTab
              references={references}
              highlightedRefIndex={highlightedRefIndex}
            />
          </TabsContent>

          <TabsContent value="atividades" className="pt-3">
            <AssuntoActivitiesTable
              materiaId={materiaId}
              assuntoId={assunto.id}
              rows={activityRows}
            />
          </TabsContent>
        </Tabs>

        {(onStudyAndNext || onNextAssunto) && hasNextAssunto && (
          <div className="flex flex-wrap justify-end gap-2 border-t pt-4">
            {!isStudied && onStudyAndNext ? (
              <Button
                type="button"
                disabled={isPendingProgress}
                onClick={onStudyAndNext}
              >
                <CheckCircle2 className="h-4 w-4" />
                Estudei e ir para o próximo
                <ArrowRight className="h-4 w-4" />
              </Button>
            ) : (
              onNextAssunto && (
                <Button type="button" variant="outline" onClick={onNextAssunto}>
                  Próximo assunto
                  <ArrowRight className="h-4 w-4" />
                </Button>
              )
            )}
          </div>
        )}
      </CardContent>
    </Card>
  );
}
