import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Award, BarChart3, Medal, Trophy } from "lucide-react";
import { CardSkeleton } from "@/components/feedback/CardSkeleton";
import { ListSkeleton } from "@/components/feedback/ListSkeleton";
import { QueryState } from "@/components/feedback/QueryState";
import { Avatar } from "@/components/ui/avatar";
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
import { queryKeys } from "@/data/queryKeys";
import {
  getGlobalRanking,
  getPersonalPerformance,
  type RankingPeriod,
} from "@/data/ranking";
import { LEVEL_LABELS } from "@/features/atividades/shared/scoring";

const PERIOD_LABELS: Record<RankingPeriod, string> = {
  all_time: "Geral",
  monthly: "Últimos 30 dias",
  weekly: "Últimos 7 dias",
};

export function RankingPage() {
  const [period, setPeriod] = useState<RankingPeriod>("all_time");

  const rankingQuery = useQuery({
    queryKey: queryKeys.ranking.global(period),
    queryFn: () => getGlobalRanking(period, 50),
  });

  const perfQuery = useQuery({
    queryKey: queryKeys.ranking.personal(),
    queryFn: () => getPersonalPerformance(null),
  });

  const ranking = rankingQuery.data ?? [];
  const performance = perfQuery.data;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">
          Gamificação — Ranking e Performance
        </h1>
        <p className="text-sm text-muted-foreground">
          Acompanhe sua posição no ranking global e sua evolução detalhada por
          matéria e nível.
        </p>
      </div>

      <Tabs defaultValue="global">
        <TabsList>
          <TabsTrigger value="global">
            <Trophy className="mr-1.5 h-4 w-4" />
            Ranking Global
          </TabsTrigger>
          <TabsTrigger value="pessoal">
            <BarChart3 className="mr-1.5 h-4 w-4" />
            Minha Evolução
          </TabsTrigger>
        </TabsList>

        <TabsContent value="global" className="space-y-4">
          <div className="flex flex-wrap gap-2">
            {(["all_time", "monthly", "weekly"] as RankingPeriod[]).map((p) => (
              <button
                key={p}
                type="button"
                onClick={() => setPeriod(p)}
                className={`rounded-full border px-3.5 py-1.5 text-xs font-medium transition-colors cursor-pointer ${
                  period === p
                    ? "border-primary bg-primary text-primary-foreground"
                    : "hover:bg-accent"
                }`}
              >
                {PERIOD_LABELS[p]}
              </button>
            ))}
          </div>

          <QueryState
            isLoading={rankingQuery.isLoading}
            isError={rankingQuery.isError}
            isEmpty={ranking.length === 0}
            error={rankingQuery.error}
            onRetry={() => void rankingQuery.refetch()}
            skeleton={<ListSkeleton rows={5} />}
            emptyIcon={<Trophy className="h-9 w-9" />}
            emptyTitle="Nenhum estudante no ranking ainda"
            emptyDescription="Complete uma atividade para conquistar seus primeiros pontos."
          >
            <Card>
              <CardContent className="divide-y p-0">
                {ranking.map((entry) => {
                  const pos = Number(entry.rank_position);
                  return (
                    <div
                      key={entry.user_id}
                      className={`flex flex-wrap items-center justify-between gap-3 px-4 py-3 ${
                        entry.is_current_user ? "bg-primary/5" : ""
                      }`}
                    >
                      <div className="flex min-w-0 items-center gap-3">
                        <span className="flex w-7 shrink-0 items-center justify-center text-sm font-bold text-muted-foreground">
                          {pos === 1 ? (
                            <Medal className="h-5 w-5 text-amber-500" />
                          ) : pos === 2 ? (
                            <Medal className="h-5 w-5 text-slate-400" />
                          ) : pos === 3 ? (
                            <Medal className="h-5 w-5 text-amber-700" />
                          ) : (
                            `${pos}º`
                          )}
                        </span>
                        <Avatar
                          src={entry.avatar_url}
                          name={entry.display_name}
                          seed={entry.user_id}
                          size="sm"
                        />
                        <div className="min-w-0">
                          <div className="flex items-center gap-2 text-sm font-medium">
                            <span className="truncate">{entry.display_name}</span>
                            {entry.is_current_user && (
                              <Badge variant="default" className="text-[10px]">
                                Você
                              </Badge>
                            )}
                          </div>
                          <div className="text-xs text-muted-foreground">
                            {entry.total_sessions} sessões •{" "}
                            {entry.accuracy_rate}% acerto
                          </div>
                        </div>
                      </div>
                      <Badge variant="secondary" className="text-sm font-bold">
                        {entry.total_points} pts
                      </Badge>
                    </div>
                  );
                })}
              </CardContent>
            </Card>
          </QueryState>
        </TabsContent>

        <TabsContent value="pessoal" className="space-y-4">
          <QueryState
            isLoading={perfQuery.isLoading}
            isError={perfQuery.isError}
            error={perfQuery.error}
            onRetry={() => void perfQuery.refetch()}
            skeleton={
              <div className="grid gap-4 sm:grid-cols-3">
                <CardSkeleton lines={1} />
                <CardSkeleton lines={1} />
                <CardSkeleton lines={1} />
              </div>
            }
          >
            <div className="grid gap-4 sm:grid-cols-3">
              <Card>
                <CardHeader className="pb-2">
                  <CardDescription>Pontos Totais</CardDescription>
                  <CardTitle className="text-2xl text-primary">
                    {performance?.summary?.total_points ?? 0} pts
                  </CardTitle>
                </CardHeader>
              </Card>
              <Card>
                <CardHeader className="pb-2">
                  <CardDescription>Sessões Concluídas</CardDescription>
                  <CardTitle className="text-2xl">
                    {performance?.summary?.total_sessions ?? 0}
                  </CardTitle>
                </CardHeader>
              </Card>
              <Card>
                <CardHeader className="pb-2">
                  <CardDescription>Taxa Média de Acerto</CardDescription>
                  <CardTitle className="text-2xl text-emerald-600 dark:text-emerald-400">
                    {performance?.summary?.accuracy_rate ?? 0}%
                  </CardTitle>
                </CardHeader>
              </Card>
            </div>

            <div className="grid gap-4 lg:grid-cols-2">
              <Card>
                <CardHeader>
                  <CardTitle className="text-base">
                    Desempenho por Matéria
                  </CardTitle>
                </CardHeader>
                <CardContent className="space-y-4">
                  {!performance?.by_materia?.length ? (
                    <p className="text-sm text-muted-foreground">
                      Complete sua primeira sessão para visualizar métricas por
                      matéria.
                    </p>
                  ) : (
                    performance.by_materia.map((m) => (
                      <div key={m.materia_id} className="space-y-1.5">
                        <div className="flex items-center justify-between text-sm">
                          <span className="flex items-center gap-2 font-medium">
                            <span
                              className="h-2.5 w-2.5 rounded-full"
                              style={{ backgroundColor: m.materia_cor }}
                            />
                            {m.materia_nome}
                          </span>
                          <span className="text-xs text-muted-foreground">
                            {m.accuracy_rate}% • {m.total_points} pts
                          </span>
                        </div>
                        <Progress value={m.accuracy_rate} />
                      </div>
                    ))
                  )}
                </CardContent>
              </Card>

              <Card>
                <CardHeader>
                  <CardTitle className="text-base">
                    Desempenho por Nível
                  </CardTitle>
                </CardHeader>
                <CardContent className="space-y-3">
                  {!performance?.by_nivel?.length ? (
                    <p className="text-sm text-muted-foreground">
                      Sem dados por nível ainda.
                    </p>
                  ) : (
                    performance.by_nivel.map((lvl) => (
                      <div
                        key={lvl.nivel}
                        className="flex items-center justify-between rounded-lg border p-3 text-sm"
                      >
                        <div className="flex items-center gap-2">
                          <Award className="h-4 w-4 text-primary" />
                          <span className="font-medium">
                            {LEVEL_LABELS[lvl.nivel]}
                          </span>
                        </div>
                        <div className="flex items-center gap-2 text-xs text-muted-foreground">
                          <span>{lvl.total_sessions} sessões</span>
                          <Badge variant="outline">{lvl.accuracy_rate}%</Badge>
                          <Badge variant="secondary">
                            {lvl.total_points} pts
                          </Badge>
                        </div>
                      </div>
                    ))
                  )}
                </CardContent>
              </Card>
            </div>
          </QueryState>
        </TabsContent>
      </Tabs>
    </div>
  );
}
