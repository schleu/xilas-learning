import { CheckCircle2, Circle, Loader2 } from "lucide-react";
import { Link } from "react-router-dom";
import { Badge } from "@/components/ui/badge";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import type { ConteudoProgramatico, Materia } from "@/types/database";

interface ConcursoConteudosCardProps {
  conteudos: ConteudoProgramatico[];
  materiaById: Map<string, Materia>;
  materiaSlugMap: Map<string, string>;
  concluidoByConteudoId: Map<string, boolean>;
  onToggleConcluido?: (conteudoId: string, nextValue: boolean) => void;
  pendingConteudoId?: string | null;
}

export function ConcursoConteudosCard({
  conteudos,
  materiaById,
  materiaSlugMap,
  concluidoByConteudoId,
  onToggleConcluido,
  pendingConteudoId = null,
}: ConcursoConteudosCardProps) {
  const gerais = conteudos.filter((c) => c.tipo === "geral");
  const especificos = conteudos.filter((c) => c.tipo === "especifico");

  return (
    <Card>
      <CardHeader className="pb-3">
        <CardTitle className="text-base">Conteúdos Programáticos</CardTitle>
        <CardDescription>
          Marque os tópicos gerais e específicos conforme avança nos seus
          estudos.
        </CardDescription>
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
              <TabsContent key={tabTipo} value={tabTipo}>
                {list.length === 0 ? (
                  <p className="rounded-lg border border-dashed p-6 text-center text-sm text-muted-foreground">
                    Nenhum conteúdo{" "}
                    {tabTipo === "geral" ? "geral" : "específico"} cadastrado.
                  </p>
                ) : (
                  <div className="space-y-2">
                    {list.map((item) => {
                      const materia = item.materia_id
                        ? materiaById.get(item.materia_id)
                        : undefined;
                      const isConcluido = Boolean(
                        concluidoByConteudoId.get(item.id),
                      );
                      const isPending = pendingConteudoId === item.id;

                      return (
                        <div
                          key={item.id}
                          className="flex flex-col gap-2 rounded-lg border p-3 sm:flex-row sm:items-center sm:justify-between"
                        >
                          <div className="flex items-start gap-2.5">
                            <button
                              type="button"
                              disabled={!onToggleConcluido || isPending}
                              onClick={() =>
                                onToggleConcluido?.(item.id, !isConcluido)
                              }
                              aria-label={
                                isConcluido
                                  ? `Desmarcar "${item.titulo}" como concluído`
                                  : `Marcar "${item.titulo}" como concluído`
                              }
                              className="mt-0.5 shrink-0 cursor-pointer rounded-full text-muted-foreground transition-colors hover:text-primary disabled:cursor-wait disabled:opacity-60"
                            >
                              {isPending ? (
                                <Loader2 className="h-4 w-4 animate-spin text-primary" />
                              ) : isConcluido ? (
                                <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                              ) : (
                                <Circle className="h-4 w-4" />
                              )}
                            </button>
                            <div>
                              <p
                                className={
                                  isConcluido
                                    ? "font-medium text-muted-foreground line-through"
                                    : "font-medium"
                                }
                              >
                                {item.titulo}
                              </p>
                              {item.descricao && (
                                <p className="text-xs text-muted-foreground">
                                  {item.descricao}
                                </p>
                              )}
                            </div>
                          </div>
                          {materia && (
                            <Link
                              to={`/estudo/${materiaSlugMap.get(materia.id) ?? materia.id}`}
                              className="w-fit shrink-0"
                            >
                              <Badge
                                variant="outline"
                                className="hover:border-primary hover:text-primary"
                              >
                                {materia.nome}
                              </Badge>
                            </Link>
                          )}
                        </div>
                      );
                    })}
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
