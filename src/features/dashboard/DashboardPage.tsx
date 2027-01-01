import { useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import {
  BookOpen,
  Calendar,
  FileSpreadsheet,
  Gamepad2,
  Trophy,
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
import { listUserConcursos } from "@/data/userConcursos";
import { useAuth } from "@/features/auth/AuthContext";
import { sortConcursosByUpcoming } from "@/features/concursos/concursoSort";
import { buildConcursoSlugMap } from "@/lib/slug";
import { supabase } from "@/lib/supabase";
import type { Concurso } from "@/types/database";

export function DashboardPage() {
  const { user } = useAuth();

  const { data: concursos = [] } = useQuery({
    queryKey: ["concursos"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("concursos")
        .select("*")
        .order("data_prova", { ascending: true, nullsFirst: false });
      if (error) throw error;
      return data as Concurso[];
    },
  });

  const { data: userConcursos = [] } = useQuery({
    queryKey: ["user-concursos", user?.id],
    enabled: Boolean(user?.id),
    queryFn: () => listUserConcursos(user!.id),
  });

  const inscricaoByConcursoId = useMemo(
    () =>
      new Map(userConcursos.map((uc) => [uc.concurso_id, uc.inscricao_feita])),
    [userConcursos],
  );

  const concursoSlugMap = useMemo(
    () => buildConcursoSlugMap(concursos),
    [concursos],
  );
  const upcomingConcursos = useMemo(
    () => sortConcursosByUpcoming(concursos).slice(0, 4),
    [concursos],
  );

  const { data: materiasCount = 0 } = useQuery({
    queryKey: ["materias-count"],
    queryFn: async () => {
      const { count, error } = await supabase
        .from("materias")
        .select("*", { count: "exact", head: true });
      if (error) throw error;
      return count ?? 0;
    },
  });

  const { data: perf } = useQuery({
    queryKey: ["personal-performance"],
    queryFn: async () => {
      const { data, error } = await supabase.rpc("get_personal_performance", {
        p_materia_id: null,
      });
      if (error) throw error;
      return data as {
        summary: {
          total_points: number;
          total_sessions: number;
          accuracy_rate: number;
        };
      };
    },
  });

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Dashboard</h1>
          <p className="text-sm text-muted-foreground">
            Seu centro de comando para aprovação em concursos públicos.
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

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Card>
          <CardHeader className="pb-2">
            <CardDescription className="flex items-center gap-1.5">
              <Trophy className="h-4 w-4 text-primary" />
              Pontuação Total
            </CardDescription>
            <CardTitle className="text-2xl">
              {perf?.summary?.total_points ?? 0} pts
            </CardTitle>
          </CardHeader>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardDescription className="flex items-center gap-1.5">
              <Gamepad2 className="h-4 w-4 text-emerald-600" />
              Taxa de Acertos
            </CardDescription>
            <CardTitle className="text-2xl">
              {perf?.summary?.accuracy_rate ?? 0}%
            </CardTitle>
          </CardHeader>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardDescription className="flex items-center gap-1.5">
              <BookOpen className="h-4 w-4 text-amber-500" />
              Matérias Disponíveis
            </CardDescription>
            <CardTitle className="text-2xl">{materiasCount}</CardTitle>
          </CardHeader>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardDescription className="flex items-center gap-1.5">
              <FileSpreadsheet className="h-4 w-4 text-violet-500" />
              Concursos Disponíveis
            </CardDescription>
            <CardTitle className="text-2xl">{concursos.length}</CardTitle>
          </CardHeader>
        </Card>
      </div>

      <Card>
        <CardHeader className="flex-row items-center justify-between">
          <div>
            <CardTitle className="text-base">Próximos Concursos</CardTitle>
            <CardDescription>
              Acompanhe datas de prova e seu status pessoal de inscrição.
            </CardDescription>
          </div>
          <Button variant="ghost" size="sm" asChild>
            <Link to="/concursos">Ver todos</Link>
          </Button>
        </CardHeader>
        <CardContent>
          {concursos.length === 0 ? (
            <p className="py-6 text-center text-sm text-muted-foreground">
              Nenhum concurso disponível no catálogo ainda.
            </p>
          ) : (
            <div className="space-y-2.5">
              {upcomingConcursos.map((c) => {
                const inscricaoFeita = Boolean(inscricaoByConcursoId.get(c.id));
                return (
                  <Link
                    key={c.id}
                    to={`/concursos/${concursoSlugMap.get(c.id) ?? c.id}`}
                    className="flex items-center justify-between rounded-lg border p-3 transition-colors hover:bg-accent"
                  >
                    <div>
                      <div className="text-sm font-medium">{c.titulo}</div>
                      <div className="flex items-center gap-2 text-xs text-muted-foreground">
                        <Calendar className="h-3.5 w-3.5" />
                        Prova: {c.data_prova ?? "A definir"}
                        {c.banca_examinadora && ` • ${c.banca_examinadora}`}
                      </div>
                    </div>
                    <Badge variant={inscricaoFeita ? "default" : "secondary"}>
                      {inscricaoFeita ? "Inscrito" : "Pendente"}
                    </Badge>
                  </Link>
                );
              })}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
