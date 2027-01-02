import { supabase } from "@/lib/supabase";
import type { DashboardTodayData } from "@/types/database";

export async function getDashboardToday(): Promise<DashboardTodayData> {
  const { data, error } = await supabase.rpc("get_dashboard_today");
  if (error) throw error;
  return data as DashboardTodayData;
}
