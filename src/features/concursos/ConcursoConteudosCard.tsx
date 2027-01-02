import { Badge } from "@/components/ui/badge";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { ConcursoConteudoItem } from "@/features/concursos/ConcursoConteudoItem";
import type {
  AssuntoMatchSource,
  ConteudoStudyMatch,
} from "@/features/concursos/conteudoMatcher";
import type { ConteudoProgramatico } from "@/types/database";

const EMPTY_MATCH: ConteudoStudyMatch<AssuntoMatchSource> = {
  source: "none",
  materia: null,
  assuntos: [],
};

interface ConcursoConteudosCardProps {
  concursoSlug: string;
  conteudos: ConteudoProgramatico[];
  matchByConteudoId: Map<string, ConteudoStudyMatch<AssuntoMatchSource>>;
  materiaSlugMap: Map<string, string>;
  workspaceAssuntoSlugMap: Map<string, string>;
  concluidoByConteudoId: Map<string, boolean>;
  onToggleConcluido?: (conteudoId: string, nextValue: boolean) => void;
  pendingConteudoId?: string | null;
}

export function ConcursoConteudosCard({
  concursoSlug,
  conteudos,
  matchByConteudoId,
  materiaSlugMap,
  workspaceAssuntoSlugMap,
  concluidoByConteudoId,
  onToggleConcluido,
  pendingConteudoId = null,
}: ConcursoConteudosCardProps) {
  const gerais = conteudos.filter((c) => c.tipo === "geral");
  const especificos = conteudos.filter((c) => c.tipo === "especifico");
  const totalCount = conteudos.length;
  const doneCount = conteudos.filter((c) =>
    Boolean(concluidoByConteudoId.get(c.id)),
  ).length;
  const progressValue =
    totalCount > 0 ? Math.round((doneCount / totalCount) * 100) : 0;

  return (
    <Card>
      <CardHeader className="space-y-3 pb-3">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div className="space-y-1">
            <CardTitle className="text-base">Conteúdos Programáticos</CardTitle>
            <CardDescription>
              Marque os tópicos gerais e específicos conforme avança e acesse o
              material de estudo disponível.
            </CardDescription>
          </div>
          {totalCount > 0 && (
            <Badge variant="secondary" className="shrink-0 font-normal">
              {doneCount}/{totalCount} concluídos
            </Badge>
          )}
        </div>
        {totalCount > 0 && (
          <Progress
            value={progressValue}
            className="h-1.5"
            aria-label={`Progresso nos conteúdos programáticos: ${doneCount} de ${totalCount}`}
          />
        )}
      </CardHeader>
      <CardContent>
        <Tabs defaultValue="geral">
          <TabsList>
            <TabsTrigger value="geral">Geral ({gerais.length})</TabsTrigger>
            <TabsTrigger value="especifico">
              Específico ({especificos.length})
            </TabsTrigger>
          </TabsList>

          {(["geral", "especifico"] as const).map((tabTipo) => {
            const list = tabTipo === "geral" ? gerais : especificos;
            return (
              <TabsContent key={tabTipo} value={tabTipo} className="pt-3">
                {list.length === 0 ? (
                  <p className="rounded-lg border border-dashed p-6 text-center text-sm text-muted-foreground">
                    Nenhum conteúdo{" "}
                    {tabTipo === "geral" ? "geral" : "específico"} cadastrado.
                  </p>
                ) : (
                  <div className="space-y-3">
                    {list.map((item) => (
                      <ConcursoConteudoItem
                        key={item.id}
                        item={item}
                        concursoSlug={concursoSlug}
                        match={matchByConteudoId.get(item.id) ?? EMPTY_MATCH}
                        materiaSlugMap={materiaSlugMap}
                        workspaceAssuntoSlugMap={workspaceAssuntoSlugMap}
                        isConcluido={Boolean(concluidoByConteudoId.get(item.id))}
                        isPending={pendingConteudoId === item.id}
                        onToggleConcluido={onToggleConcluido}
                      />
                    ))}
                  </div>
                )}
              </TabsContent>
            );
          })}
        </Tabs>
      </CardContent>
    </Card>
  );
}
