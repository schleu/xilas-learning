import { supabase } from "@/lib/supabase";
import type { UserAssuntoProgress } from "@/types/database";

export async function listUserAssuntoProgress(
  userId: string,
  assuntoIds: string[],
): Promise<UserAssuntoProgress[]> {
  if (assuntoIds.length === 0) return [];

  const { data, error } = await supabase
    .from("user_assunto_progress")
    .select("*")
    .eq("user_id", userId)
    .in("assunto_id", assuntoIds);

  if (error) throw error;
  return (data ?? []) as UserAssuntoProgress[];
}

export async function upsertUserAssuntoEstudado(
  userId: string,
  assuntoId: string,
  estudado: boolean,
): Promise<void> {
  const { error } = await supabase.from("user_assunto_progress").upsert(
    {
      user_id: userId,
      assunto_id: assuntoId,
      estudado,
      estudado_em: estudado ? new Date().toISOString() : null,
    },
    { onConflict: "user_id,assunto_id" },
  );

  if (error) throw error;
}
