import { supabase } from "@/lib/supabase";
import type { AtividadeNivel, GlobalRankingEntry } from "@/types/database";

export type RankingPeriod = "all_time" | "monthly" | "weekly";

export interface PersonalPerformance {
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

export async function getGlobalRanking(
  period: RankingPeriod,
  limit = 50,
): Promise<GlobalRankingEntry[]> {
  const { data, error } = await supabase.rpc("get_global_ranking", {
    p_limit: limit,
    p_period: period,
  });
  if (error) throw error;
  return (data ?? []) as GlobalRankingEntry[];
}

export async function getPersonalPerformance(
  materiaId: string | null = null,
): Promise<PersonalPerformance> {
  const { data, error } = await supabase.rpc("get_personal_performance", {
    p_materia_id: materiaId,
  });
  if (error) throw error;
  return data as PersonalPerformance;
}
