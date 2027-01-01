import { createClient } from "https://esm.sh/@supabase/supabase-js@2.49.4";
import { z } from "https://esm.sh/zod@3.25.28";
import { corsHeaders, errorResponse, jsonResponse } from "../_shared/cors.ts";

const SYNTHETIC_EMAIL_DOMAIN = "users.xilas-learning.app";
const NICKNAME_REGEX = /^[a-z0-9][a-z0-9._-]{2,29}$/;

const requestSchema = z.object({
  action: z.enum(["login", "register"]),
  nickname: z.string().min(1, "Informe seu nickname."),
  password: z
    .string()
    .min(6, "A senha deve ter pelo menos 6 caracteres.")
    .max(128, "Senha muito longa."),
});

function normalizeNickname(raw: string): string {
  return raw.trim().replace(/^@+/, "").toLowerCase();
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }
  if (req.method !== "POST") {
    return errorResponse("METHOD_NOT_ALLOWED", "Use POST.", 405);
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
        firstIssue || "Dados inválidos para autenticação.",
        400,
        parsed.error.flatten(),
      );
    }

    const { action, nickname: rawNickname, password } = parsed.data;
    const trimmedRaw = rawNickname.trim();
    const withoutLeadingAt = trimmedRaw.replace(/^@+/, "");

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

    if (action === "register") {
      if (withoutLeadingAt.includes("@")) {
        return errorResponse(
          "EMAIL_NOT_ALLOWED",
          "Use apenas nickname (não informe e-mail).",
          400,
        );
      }

      const normalized = normalizeNickname(trimmedRaw);
      if (!NICKNAME_REGEX.test(normalized)) {
        return errorResponse(
          "INVALID_NICKNAME",
          "O nickname deve ter de 3 a 30 caracteres, começar com letra ou número e usar apenas letras, números, ponto, underline ou hífen.",
          400,
        );
      }

      const { data: existingProfile, error: existingErr } = await adminClient
        .from("profiles")
        .select("id")
        .eq("nickname", normalized)
        .maybeSingle();

      if (existingErr) {
        return errorResponse(
          "DATABASE_ERROR",
          "Erro ao verificar disponibilidade do nickname.",
          500,
        );
      }

      if (existingProfile) {
        return errorResponse(
          "NICKNAME_TAKEN",
          "Este nickname já está em uso. Escolha outro.",
          409,
        );
      }

      const syntheticEmail = `${normalized}@${SYNTHETIC_EMAIL_DOMAIN}`;
      const { error: createErr } = await adminClient.auth.admin.createUser({
        email: syntheticEmail,
        password,
        email_confirm: true,
        user_metadata: {
          nickname: normalized,
          display_name: normalized,
        },
      });

      if (createErr) {
        const msg = createErr.message.toLowerCase();
        if (
          msg.includes("already been registered") ||
          msg.includes("already exists") ||
          msg.includes("duplicate")
        ) {
          return errorResponse(
            "NICKNAME_TAKEN",
            "Este nickname já está em uso. Escolha outro.",
            409,
          );
        }
        return errorResponse(
          "REGISTER_FAILED",
          createErr.message || "Não foi possível criar a conta.",
          400,
        );
      }

      const { data: signInData, error: signInErr } =
        await anonClient.auth.signInWithPassword({
          email: syntheticEmail,
          password,
        });

      if (signInErr || !signInData.session) {
        return errorResponse(
          "SIGNIN_AFTER_REGISTER_FAILED",
          "Conta criada, mas não foi possível iniciar a sessão automaticamente. Tente entrar com seu nickname.",
          500,
        );
      }

      return jsonResponse({
        ok: true,
        data: {
          session: {
            access_token: signInData.session.access_token,
            refresh_token: signInData.session.refresh_token,
          },
          nickname: normalized,
        },
      });
    }

    // action === "login"
    // Compatibilidade silenciosa caso uma conta antiga digite o e-mail por hábito
    if (trimmedRaw.slice(1).includes("@")) {
      const { data: legacyData, error: legacyErr } =
        await anonClient.auth.signInWithPassword({
          email: trimmedRaw.toLowerCase(),
          password,
        });

      if (legacyErr || !legacyData.session) {
        return errorResponse(
          "INVALID_CREDENTIALS",
          "Nickname ou senha inválidos.",
          401,
        );
      }

      const metaNickname =
        typeof legacyData.user?.user_metadata?.nickname === "string"
          ? legacyData.user.user_metadata.nickname
          : typeof legacyData.user?.user_metadata?.display_name === "string"
            ? legacyData.user.user_metadata.display_name
            : trimmedRaw.split("@")[0];

      return jsonResponse({
        ok: true,
        data: {
          session: {
            access_token: legacyData.session.access_token,
            refresh_token: legacyData.session.refresh_token,
          },
          nickname: normalizeNickname(metaNickname),
        },
      });
    }

    const normalized = normalizeNickname(trimmedRaw);
    if (!NICKNAME_REGEX.test(normalized)) {
      return errorResponse(
        "INVALID_CREDENTIALS",
        "Nickname ou senha inválidos.",
        401,
      );
    }

    const { data: profile, error: profileErr } = await adminClient
      .from("profiles")
      .select("id, nickname")
      .eq("nickname", normalized)
      .maybeSingle();

    if (profileErr || !profile) {
      return errorResponse(
        "INVALID_CREDENTIALS",
        "Nickname ou senha inválidos.",
        401,
      );
    }

    const { data: userRes, error: userErr } =
      await adminClient.auth.admin.getUserById(profile.id);

    const resolvedEmail = userRes?.user?.email;
    if (userErr || !resolvedEmail) {
      return errorResponse(
        "INVALID_CREDENTIALS",
        "Nickname ou senha inválidos.",
        401,
      );
    }

    const { data: signInData, error: signInErr } =
      await anonClient.auth.signInWithPassword({
        email: resolvedEmail,
        password,
      });

    if (signInErr || !signInData.session) {
      return errorResponse(
        "INVALID_CREDENTIALS",
        "Nickname ou senha inválidos.",
        401,
      );
    }

    return jsonResponse({
      ok: true,
      data: {
        session: {
          access_token: signInData.session.access_token,
          refresh_token: signInData.session.refresh_token,
        },
        nickname: profile.nickname ?? normalized,
      },
    });
  } catch (err) {
    return errorResponse(
      "AUTH_ERROR",
      err instanceof Error ? err.message : "Erro ao autenticar usuário.",
      500,
    );
  }
});
