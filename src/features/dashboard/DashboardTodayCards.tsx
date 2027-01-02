import {
  ArrowRight,
  CheckCircle2,
  Circle,
  RefreshCw,
} from "lucide-react";
import { Link } from "react-router-dom";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import type { DashboardTodayData } from "@/types/database";

export interface LastAssuntoEntry {
  path: string;
  titulo: string;
  at: string;
}

interface DashboardTodayCardsProps {
  data: DashboardTodayData | undefined;
  proximoSlug: string | null;
  lastAssunto: LastAssuntoEntry | null;
  abandonedSession: {
    tipo: string;
    materia_id: string;
    total_itens: number;
    itens_respondidos: number;
  } | null;
  onTogglePlanItem: (id: string, done: boolean) => void;
}

function tipoToRouteSlug(tipo: string): string {
  if (tipo === "quiz_escrito") return "quiz-escrito";
  if (tipo === "flashcard") return "flashcards";
  if (tipo === "flipcard") return "flipcards";
  return tipo;
}

export function DashboardTodayCards({
  data,
  proximoSlug,
  lastAssunto,
  abandonedSession,
  onTogglePlanItem,
}: DashboardTodayCardsProps) {
  return (
    <div className="grid gap-4 lg:grid-cols-2">
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-base">Plano de Hoje</CardTitle>
          <CardDescription>
            Tarefas agendadas para hoje e eventuais pendências atrasadas.
          </CardDescription>
        </CardHeader>
        <CardContent>
          {!data?.plano_hoje?.length ? (
            <div className="space-y-3 py-2 text-center">
              <p className="text-sm text-muted-foreground">
                Nenhuma tarefa agendada para hoje.
              </p>
              {proximoSlug && (
                <Button size="sm" variant="outline" asChild>
                  <Link to={`/concursos/${proximoSlug}/estudar?tab=cronograma`}>
                    Criar cronograma
                  </Link>
                </Button>
              )}
            </div>
          ) : (
            <ul className="space-y-2">
              {data.plano_hoje.map((item) => {
                const done = Boolean(item.concluido_em);
                return (
                  <li
                    key={item.id}
                    className="flex items-center justify-between gap-2 rounded-lg border p-2.5 text-sm"
                  >
                    <div className="flex min-w-0 items-center gap-2.5">
                      <button
                        type="button"
                        onClick={() => onTogglePlanItem(item.id, !done)}
                        aria-label="Concluir item do plano"
                        className="shrink-0 cursor-pointer text-muted-foreground hover:text-primary"
                      >
                        {done ? (
                          <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                        ) : (
                          <Circle className="h-4 w-4" />
                        )}
                      </button>
                      <div className="min-w-0">
                        <p
                          className={`truncate font-medium ${
                            done ? "line-through text-muted-foreground" : ""
                          }`}
                        >
                          {item.assunto_titulo ?? "Simulado / Revisão"}
                        </p>
                        <p className="truncate text-xs text-muted-foreground">
                          {item.materia_nome ?? item.concurso_titulo}
                        </p>
                      </div>
                    </div>
                    {item.atrasado && (
                      <Badge variant="destructive">Atrasado</Badge>
                    )}
                  </li>
                );
              })}
            </ul>
          )}
        </CardContent>
      </Card>

      <div className="space-y-4">
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="flex items-center gap-2 text-base">
              <RefreshCw className="h-4 w-4 text-primary" />
              Revisões Devidas
            </CardTitle>
          </CardHeader>
          <CardContent className="flex flex-wrap items-center justify-between gap-3">
            <div className="text-xs text-muted-foreground">
              <span className="text-lg font-bold text-foreground">
                {data?.revisoes_devidas ?? 0}
              </span>{" "}
              itens Leitner •{" "}
              <span className="font-semibold text-foreground">
                {data?.assuntos_revisar ?? 0}
              </span>{" "}
              assuntos para revisar
            </div>
            <Button size="sm" asChild>
              <Link to="/revisoes">Revisar agora</Link>
            </Button>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-base">Continuar de onde parei</CardTitle>
          </CardHeader>
          <CardContent className="space-y-2 text-sm">
            {lastAssunto ? (
              <Link
                to={lastAssunto.path}
                className="flex items-center justify-between rounded-lg border p-2.5 hover:bg-accent"
              >
                <span className="truncate font-medium">
                  {lastAssunto.titulo}
                </span>
                <ArrowRight className="h-4 w-4 shrink-0 text-primary" />
              </Link>
            ) : (
              <p className="text-xs text-muted-foreground">
                Abra um assunto em Estudo para retomá-lo rapidamente aqui.
              </p>
            )}
            {abandonedSession && (
              <div className="flex items-center justify-between rounded-lg border border-amber-500/30 bg-amber-500/10 p-2.5 text-xs">
                <span>
                  Sessão interrompida ({abandonedSession.itens_respondidos}/
                  {abandonedSession.total_itens})
                </span>
                <Link
                  to={`/atividades/${tipoToRouteSlug(
                    abandonedSession.tipo,
                  )}?materia=${abandonedSession.materia_id}`}
                  className="font-medium text-primary hover:underline"
                >
                  Retomar
                </Link>
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
