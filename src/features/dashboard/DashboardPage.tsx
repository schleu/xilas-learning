import { useMemo } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { BookOpen, Flame, Gamepad2, Target, Trophy } from "lucide-react";
import { Link } from "react-router-dom";
import { CardSkeleton } from "@/components/feedback/CardSkeleton";
import { QueryState } from "@/components/feedback/QueryState";
import { Button } from "@/components/ui/button";
import { Card, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { listConcursos } from "@/data/concursos";
import { getDashboardToday } from "@/data/dashboard";
import { togglePlanoItemConcluido } from "@/data/plano";
import { queryKeys } from "@/data/queryKeys";
import { getLastAbandonedSession } from "@/data/sessions";
import { useAuth } from "@/features/auth/AuthContext";
import { DashboardCountdownCard } from "@/features/dashboard/DashboardCountdownCard";
import {
  DashboardTodayCards,
  type LastAssuntoEntry,
} from "@/features/dashboard/DashboardTodayCards";
import { buildConcursoSlugMap } from "@/lib/slug";

function readLastAssunto(): LastAssuntoEntry | null {
  try {
    const raw = localStorage.getItem("xilas_last_assunto");
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<LastAssuntoEntry>;
    if (typeof parsed.path === "string" && typeof parsed.titulo === "string") {
      return {
        path: parsed.path,
        titulo: parsed.titulo,
        at: typeof parsed.at === "string" ? parsed.at : "",
      };
    }
    return null;
  } catch {
    return null;
  }
}

export function DashboardPage() {
  const { user } = useAuth();
  const queryClient = useQueryClient();

  const dashQuery = useQuery({
    queryKey: queryKeys.dashboard.today(user?.id),
    enabled: Boolean(user?.id),
    queryFn: getDashboardToday,
  });

  const { data: concursos = [] } = useQuery({
    queryKey: queryKeys.concursos.all,
    queryFn: listConcursos,
  });

  const { data: abandonedSession = null } = useQuery({
    queryKey: queryKeys.sessions.history({ lastAbandoned: user?.id }),
    enabled: Boolean(user?.id),
    queryFn: () => getLastAbandonedSession(user!.id),
    meta: { silent: true },
  });

  const togglePlanItem = useMutation({
    mutationFn: ({ id, done }: { id: string; done: boolean }) =>
      togglePlanoItemConcluido(id, done),
    onSuccess: () =>
      queryClient.invalidateQueries({
        queryKey: queryKeys.dashboard.today(user?.id),
      }),
  });

  const concursoSlugMap = useMemo(
    () => buildConcursoSlugMap(concursos),
    [concursos],
  );
  const lastAssunto = useMemo(() => readLastAssunto(), []);

  const data = dashQuery.data;
  const proximo = data?.proximo_concurso ?? null;
  const proximoSlug = proximo
    ? (concursoSlugMap.get(proximo.id) ?? proximo.id)
    : null;
  const metaPct =
    data && data.meta_semana.meta_minutos > 0
      ? Math.min(
          100,
          Math.round(
            (data.meta_semana.minutos_estudados /
              data.meta_semana.meta_minutos) *
              100,
          ),
        )
      : 0;

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Hoje</h1>
          <p className="text-sm text-muted-foreground">
            Seu plano diário, revisões pendentes e progresso rumo à aprovação.
          </p>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" asChild>
            <Link to="/estudo">
              <BookOpen className="h-4 w-4" />
              Explorar Matérias
            </Link>
          </Button>
          <Button asChild>
            <Link to="/atividades">
              <Gamepad2 className="h-4 w-4" />
              Praticar Agora
            </Link>
          </Button>
        </div>
      </div>

      <QueryState
        isLoading={dashQuery.isLoading}
        isError={dashQuery.isError}
        error={dashQuery.error}
        onRetry={() => void dashQuery.refetch()}
        skeleton={
          <div className="grid gap-4 md:grid-cols-2">
            <CardSkeleton lines={3} />
            <CardSkeleton lines={3} />
            <CardSkeleton lines={2} />
            <CardSkeleton lines={2} />
          </div>
        }
      >
        <DashboardCountdownCard
          proximo={proximo}
          concursoSlugMap={concursoSlugMap}
        />

        <DashboardTodayCards
          data={data}
          proximoSlug={proximoSlug}
          lastAssunto={lastAssunto}
          abandonedSession={abandonedSession}
          onTogglePlanItem={(id, done) => togglePlanItem.mutate({ id, done })}
        />

        <div className="grid gap-4 sm:grid-cols-2">
          <Card>
            <CardHeader className="pb-2">
              <CardDescription className="flex items-center gap-1.5">
                <Flame className="h-4 w-4 text-amber-500" />
                Sequência (Streak)
              </CardDescription>
              <CardTitle className="flex items-baseline gap-2 text-2xl">
                {data?.streak.atual ?? 0}{" "}
                <span className="text-sm font-normal text-muted-foreground">
                  {data?.streak.atual === 1 ? "dia" : "dias"} • recorde:{" "}
                  {data?.streak.recorde ?? 0}
                </span>
              </CardTitle>
            </CardHeader>
          </Card>

          <Card>
            <CardHeader className="pb-2">
              <CardDescription className="flex items-center justify-between gap-1.5">
                <span className="inline-flex items-center gap-1.5">
                  <Target className="h-4 w-4 text-emerald-600" />
                  Meta Semanal
                </span>
                <span>
                  {data?.meta_semana.minutos_estudados ?? 0} /{" "}
                  {data?.meta_semana.meta_minutos ?? 300} min
                </span>
              </CardDescription>
              <Progress value={metaPct} className="mt-2" />
            </CardHeader>
          </Card>
        </div>

        <div className="grid gap-3 sm:grid-cols-3">
          <div className="flex items-center justify-between rounded-xl border bg-card px-4 py-3">
            <span className="flex items-center gap-2 text-xs text-muted-foreground">
              <Trophy className="h-4 w-4 text-primary" />
              Pontos
            </span>
            <span className="font-bold tabular-nums">
              {data?.kpis.total_points ?? 0}
            </span>
          </div>
          <div className="flex items-center justify-between rounded-xl border bg-card px-4 py-3">
            <span className="text-xs text-muted-foreground">Precisão</span>
            <span className="font-bold text-emerald-600 dark:text-emerald-400 tabular-nums">
              {data?.kpis.accuracy_rate ?? 0}%
            </span>
          </div>
          <div className="flex items-center justify-between rounded-xl border bg-card px-4 py-3">
            <span className="text-xs text-muted-foreground">Sessões</span>
            <span className="font-bold tabular-nums">
              {data?.kpis.total_sessions ?? 0}
            </span>
          </div>
        </div>
      </QueryState>
    </div>
  );
}
