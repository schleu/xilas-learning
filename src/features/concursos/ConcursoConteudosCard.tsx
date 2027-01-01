import { CheckCircle2, Circle } from "lucide-react";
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
}

export function ConcursoConteudosCard({
  conteudos,
  materiaById,
  materiaSlugMap,
}: ConcursoConteudosCardProps) {
  const gerais = conteudos.filter((c) => c.tipo === "geral");
  const especificos = conteudos.filter((c) => c.tipo === "especifico");

  return (
    <Card>
      <CardHeader className="pb-3">
        <CardTitle className="text-base">Conteúdos Programáticos</CardTitle>
        <CardDescription>
          Tópicos gerais e específicos registrados para este concurso.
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
                      return (
                        <div
                          key={item.id}
                          className="flex flex-col gap-2 rounded-lg border p-3 sm:flex-row sm:items-center sm:justify-between"
                        >
                          <div className="flex items-start gap-2.5">
                            {item.concluido ? (
                              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
                            ) : (
                              <Circle className="mt-0.5 h-4 w-4 shrink-0 text-muted-foreground" />
                            )}
                            <div>
                              <p
                                className={
                                  item.concluido
                                    ? "font-medium line-through text-muted-foreground"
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
