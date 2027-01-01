import { createClient } from "https://esm.sh/@supabase/supabase-js@2.49.4";
import { z } from "https://esm.sh/zod@3.25.28";
import { requireAuth } from "../_shared/auth.ts";
import { corsHeaders, errorResponse, jsonResponse } from "../_shared/cors.ts";

const requestSchema = z.object({
  password: z
    .string()
    .min(1, "Informe sua senha atual para confirmar a exclusão.")
    .max(128, "Senha inválida."),
});

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }
  if (req.method !== "POST") {
    return errorResponse("METHOD_NOT_ALLOWED", "Use POST.", 405);
  }

  const auth = await requireAuth(req);
  if ("error" in auth) {
    return errorResponse("UNAUTHORIZED", auth.error, auth.status);
  }

  const supabaseUrl = Deno.env.get("SUPABASE_URL");
  const supabaseAnonKey = Deno.env.get("SUPABASE_ANON_KEY");
  const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");

  if (!supabaseUrl || !supabaseAnonKey || !serviceRoleKey) {
    return errorResponse(
      "SERVER_CONFIG_ERROR",
      "Variáveis de autenticação do servidor não configuradas.",
      500,
    );
  }

  try {
    const body = await req.json();
    const parsed = requestSchema.safeParse(body);
    if (!parsed.success) {
      const firstIssue = parsed.error.issues[0]?.message;
      return errorResponse(
        "INVALID_INPUT",
        firstIssue || "Dados inválidos para exclusão de conta.",
        400,
        parsed.error.flatten(),
      );
    }

    const { password } = parsed.data;

    const adminClient = createClient(supabaseUrl, serviceRoleKey, {
      auth: {
        autoRefreshToken: false,
        persistSession: false,
      },
    });

    const anonClient = createClient(supabaseUrl, supabaseAnonKey, {
      auth: {
        autoRefreshToken: false,
        persistSession: false,
      },
    });

    let email = auth.user.email;
    if (!email) {
      const { data: userRes, error: userErr } =
        await adminClient.auth.admin.getUserById(auth.user.id);
      if (userErr) {
        return errorResponse(
          "ACCOUNT_EMAIL_MISSING",
          "Não foi possível localizar os dados da conta.",
          400,
        );
      }
      email = userRes?.user?.email;
    }

    if (!email) {
      return errorResponse(
        "ACCOUNT_EMAIL_MISSING",
        "Não foi possível localizar o e-mail interno da conta.",
        400,
      );
    }

    const { data: signInData, error: signInErr } =
      await anonClient.auth.signInWithPassword({
        email,
        password,
      });

    if (signInErr || !signInData.user || signInData.user.id !== auth.user.id) {
      return errorResponse(
        "INVALID_PASSWORD",
        "Senha incorreta. Não foi possível excluir a conta.",
        401,
      );
    }

    try {
      if (signInData.session?.access_token) {
        await adminClient.auth.admin.signOut(
          signInData.session.access_token,
          "global",
        );
      }
    } catch {
      // segue para exclusão permanente
    }

    const { error: deleteErr } = await adminClient.auth.admin.deleteUser(
      auth.user.id,
    );

    if (deleteErr) {
      return errorResponse(
        "DELETE_ACCOUNT_FAILED",
        deleteErr.message || "Não foi possível excluir a conta.",
        500,
      );
    }

    return jsonResponse({ ok: true, data: { deleted: true } });
  } catch (err) {
    return errorResponse(
      "DELETE_ACCOUNT_ERROR",
      err instanceof Error ? err.message : "Erro ao excluir conta.",
      500,
    );
  }
});
