import { supabase } from "@/lib/supabase";
import type { UserConcurso } from "@/types/database";

export async function listUserConcursos(
  userId: string,
): Promise<UserConcurso[]> {
  const { data, error } = await supabase
    .from("user_concursos")
    .select("*")
    .eq("user_id", userId);

  if (error) throw error;
  return (data ?? []) as UserConcurso[];
}

export async function upsertUserConcursoInscricao(
  userId: string,
  concursoId: string,
  inscricaoFeita: boolean,
): Promise<void> {
  const { error } = await supabase.from("user_concursos").upsert(
    {
      user_id: userId,
      concurso_id: concursoId,
      inscricao_feita: inscricaoFeita,
    },
    { onConflict: "user_id,concurso_id" },
  );

  if (error) throw error;
}
