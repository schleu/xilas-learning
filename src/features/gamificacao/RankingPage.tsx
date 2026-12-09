import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Award, BarChart3, Medal, Trophy } from "lucide-react";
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
import { LEVEL_LABELS } from "@/features/atividades/shared/scoring";
import { supabase } from "@/lib/supabase";
import type {
  AtividadeNivel,
  GlobalRankingEntry,
} from "@/types/database";

type Period = "all_time" | "monthly" | "weekly";

interface PersonalPerformance {
  summary: {
    total_points: number;
    total_sessions: number;
    total_acertos: number;
    total_respondidos: number;
    accuracy_rate: number;
  };
  by_materia: Array<{
    materia_id: string;
    materia_nome: string;
    materia_cor: string;
    total_sessions: number;
    total_points: number;
    total_acertos: number;
    total_respondidos: number;
    accuracy_rate: number;
  }>;
  by_nivel: Array<{
    nivel: AtividadeNivel;
    total_sessions: number;
    total_points: number;
    accuracy_rate: number;
  }>;
}

export function RankingPage() {
  const [period, setPeriod] = useState<Period>("all_time");

  const { data: ranking = [], isLoading: loadingRanking } = useQuery({
    queryKey: ["global-ranking", period],
    queryFn: async () => {
      const { data, error } = await supabase.rpc("get_global_ranking", {
        p_limit: 50,
        p_period: period,
      });
      if (error) throw error;
      return (data ?? []) as GlobalRankingEntry[];
    },
  });

  const { data: performance, isLoading: loadingPerf } = useQuery({
    queryKey: ["personal-performance"],
    queryFn: async () => {
      const { data, error } = await supabase.rpc("get_personal_performance", {
        p_materia_id: null,
      });
      if (error) throw error;
      return data as PersonalPerformance;
    },
  });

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
            {(
              [
                ["all_time", "Geral"],
                ["monthly", "Últimos 30 dias"],
                ["weekly", "Últimos 7 dias"],
              ] as const
            ).map(([key, label]) => (
              <button
                key={key}
                type="button"
                onClick={() => setPeriod(key)}
                className={`rounded-md border px-3 py-1.5 text-xs font-medium cursor-pointer transition-colors ${
                  period === key
                    ? "border-primary bg-primary text-primary-foreground"
                    : "hover:bg-accent"
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          <Card>
            <CardHeader>
              <CardTitle className="text-base">
                Classificação de Performance
              </CardTitle>
              <CardDescription>
                Apenas estudantes com visibilidade pública habilitada no perfil
                aparecem aqui.
              </CardDescription>
            </CardHeader>
            <CardContent>
              {loadingRanking ? (
                <p className="text-sm text-muted-foreground">
                  Carregando ranking...
                </p>
              ) : ranking.length === 0 ? (
                <p className="py-8 text-center text-sm text-muted-foreground">
                  Nenhuma pontuação registrada neste período ainda. Complete uma
                  atividade para inaugurar o ranking!
                </p>
              ) : (
                <div className="space-y-2">
                  {ranking.map((entry) => (
                    <div
                      key={entry.user_id}
                      className={`flex items-center justify-between rounded-lg border p-3 ${
                        entry.is_current_user
                          ? "border-primary bg-primary/10"
                          : ""
                      }`}
                    >
                      <div className="flex items-center gap-3">
                        <div className="flex h-8 w-8 items-center justify-center rounded-full bg-muted font-bold text-sm">
                          {entry.rank_position <= 3 ? (
                            <Medal
                              className={`h-4 w-4 ${
                                entry.rank_position === 1
                                  ? "text-amber-500"
                                  : entry.rank_position === 2
                                    ? "text-slate-400"
                                    : "text-amber-700"
                              }`}
                            />
                          ) : (
                            `#${entry.rank_position}`
                          )}
                        </div>
                        <div>
                          <div className="flex items-center gap-2 font-medium text-sm">
                            <span>{entry.display_name}</span>
                            {entry.is_current_user && (
                              <Badge variant="default" className="text-[10px]">
                                Você
                              </Badge>
                            )}
                          </div>
                          <div className="text-xs text-muted-foreground">
                            {entry.total_sessions} sessões •{" "}
                            {entry.accuracy_rate}% de acertos
                          </div>
                        </div>
                      </div>
                      <div className="text-right">
                        <div className="font-bold text-primary">
                          {entry.total_points} pts
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="pessoal" className="space-y-4">
          {loadingPerf ? (
            <p className="text-sm text-muted-foreground">
              Carregando estatísticas...
            </p>
          ) : (
            <>
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                <Card>
                  <CardHeader className="pb-2">
                    <CardDescription>Pontuação Total</CardDescription>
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
                    <CardDescription>Total de Acertos</CardDescription>
                    <CardTitle className="text-2xl text-emerald-600">
                      {performance?.summary?.total_acertos ?? 0} /{" "}
                      {performance?.summary?.total_respondidos ?? 0}
                    </CardTitle>
                  </CardHeader>
                </Card>
                <Card>
                  <CardHeader className="pb-2">
                    <CardDescription>Taxa de Aproveitamento</CardDescription>
                    <CardTitle className="text-2xl">
                      {performance?.summary?.accuracy_rate ?? 0}%
                    </CardTitle>
                  </CardHeader>
                </Card>
              </div>

              <div className="grid gap-4 md:grid-cols-2">
                <Card>
                  <CardHeader>
                    <CardTitle className="text-base">
                      Desempenho por Matéria
                    </CardTitle>
                  </CardHeader>
                  <CardContent className="space-y-4">
                    {(performance?.by_materia ?? []).length === 0 ? (
                      <p className="text-sm text-muted-foreground">
                        Conclua atividades para ver seu desempenho por matéria.
                      </p>
                    ) : (
                      performance!.by_materia.map((m) => (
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
                    {(performance?.by_nivel ?? []).length === 0 ? (
                      <p className="text-sm text-muted-foreground">
                        Nenhuma sessão finalizada ainda.
                      </p>
                    ) : (
                      performance!.by_nivel.map((n) => (
                        <div
                          key={n.nivel}
                          className="flex items-center justify-between rounded-lg border p-3 text-sm"
                        >
                          <div className="flex items-center gap-2">
                            <Award className="h-4 w-4 text-primary" />
                            <span className="font-medium">
                              {LEVEL_LABELS[n.nivel] ?? n.nivel}
                            </span>
                            <Badge variant="secondary">
                              {n.total_sessions} sessões
                            </Badge>
                          </div>
                          <div className="text-right text-xs">
                            <div className="font-semibold text-primary">
                              {n.total_points} pts
                            </div>
                            <div className="text-muted-foreground">
                              {n.accuracy_rate}% acertos
                            </div>
                          </div>
                        </div>
                      ))
                    )}
                  </CardContent>
                </Card>
              </div>
            </>
          )}
        </TabsContent>
      </Tabs>
    </div>
  );
}
