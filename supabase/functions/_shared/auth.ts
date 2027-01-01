import {
  createClient,
  type SupabaseClient,
} from "https://esm.sh/@supabase/supabase-js@2.49.4";

export interface AuthenticatedUser {
  id: string;
  email?: string;
}

export type LLMTaskKey =
  | "scrape_concurso"
  | "extract_concurso_pdf"
  | "generate_activity"
  | "generate_questions"
  | "evaluate_written"
  | "extract_questions_pdf"
  | "generate_study_content";

export async function requireAuth(
  req: Request,
): Promise<
  | { user: AuthenticatedUser; supabase: SupabaseClient }
  | { error: string; status: number }
> {
  const authHeader = req.headers.get("Authorization");
  if (!authHeader?.startsWith("Bearer ")) {
    return { error: "Token de autenticação ausente.", status: 401 };
  }

  const supabaseUrl = Deno.env.get("SUPABASE_URL");
  const supabaseAnonKey = Deno.env.get("SUPABASE_ANON_KEY");

  if (!supabaseUrl || !supabaseAnonKey) {
    return {
      error: "Variáveis SUPABASE_URL / SUPABASE_ANON_KEY não configuradas.",
      status: 500,
    };
  }

  const client = createClient(supabaseUrl, supabaseAnonKey, {
    global: {
      headers: { Authorization: authHeader },
    },
  });

  const { data, error } = await client.auth.getUser();
  if (error || !data.user) {
    return { error: "Sessão inválida ou expirada.", status: 401 };
  }

  return {
    user: {
      id: data.user.id,
      email: data.user.email,
    },
    supabase: client,
  };
}

export async function getUserLlmPreference(
  supabase: SupabaseClient,
  userId: string,
  taskKey: LLMTaskKey,
): Promise<string | undefined> {
  try {
    const { data, error } = await supabase
      .from("profiles")
      .select("llm_preferences")
      .eq("id", userId)
      .single();

    if (error || !data?.llm_preferences) return undefined;
    const prefs = data.llm_preferences as Record<string, unknown>;
    const val = prefs[taskKey];
    return typeof val === "string" && val.trim() ? val.trim() : undefined;
  } catch {
    return undefined;
  }
}
