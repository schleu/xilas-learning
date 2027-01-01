export {
  saveCompletedSession,
  type SaveCompletedSessionInput,
  type SessionAnswerInput,
} from "@/lib/sessions";

import { supabase } from "@/lib/supabase";
import type { ActivitySession } from "@/types/database";

export async function listUserSessions(
  limit = 50,
): Promise<ActivitySession[]> {
  const { data, error } = await supabase
    .from("activity_sessions")
    .select("*")
    .order("iniciada_em", { ascending: false })
    .limit(limit);

  if (error) throw error;
  return (data ?? []) as ActivitySession[];
}
