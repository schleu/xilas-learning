import type { SupabaseClient } from "https://esm.sh/@supabase/supabase-js@2.49.4";

export const SYNTHETIC_EMAIL_DOMAIN = "users.xilas-learning.app";
export const NICKNAME_REGEX = /^[a-z0-9][a-z0-9._-]{2,29}$/;

export function normalizeNickname(raw: string): string {
  return raw.trim().replace(/^@+/, "").toLowerCase();
}

export interface AuthUseCaseError {
  ok: false;
  code: string;
  message: string;
  status: number;
}

export interface AuthUseCaseSuccess {
  ok: true;
  session: { access_token: string; refresh_token: string };
  nickname: string;
}

export type AuthUseCaseResult = AuthUseCaseSuccess | AuthUseCaseError;

export interface NicknameAuthDeps {
  adminClient: SupabaseClient;
  anonClient: SupabaseClient;
}

export async function registerWithNickname(
  deps: NicknameAuthDeps,
  rawNickname: string,
  password: string,
): Promise<AuthUseCaseResult> {
  const trimmedRaw = rawNickname.trim();
  const withoutLeadingAt = trimmedRaw.replace(/^@+/, "");

  if (withoutLeadingAt.includes("@")) {
    return {
      ok: false,
      code: "EMAIL_NOT_ALLOWED",
      message: "Use apenas nickname (não informe e-mail).",
      status: 400,
    };
  }

  const normalized = normalizeNickname(trimmedRaw);
  if (!NICKNAME_REGEX.test(normalized)) {
    return {
      ok: false,
      code: "INVALID_NICKNAME",
      message:
        "O nickname deve ter de 3 a 30 caracteres, começar com letra ou número e usar apenas letras, números, ponto, underline ou hífen.",
      status: 400,
    };
  }

  const { data: existingProfile, error: existingErr } = await deps.adminClient
    .from("profiles")
    .select("id")
    .eq("nickname", normalized)
    .maybeSingle();

  if (existingErr) {
    return {
      ok: false,
      code: "DATABASE_ERROR",
      message: "Erro ao verificar disponibilidade do nickname.",
      status: 500,
    };
  }

  if (existingProfile) {
    return {
      ok: false,
      code: "NICKNAME_TAKEN",
      message: "Este nickname já está em uso. Escolha outro.",
      status: 409,
    };
  }

  const syntheticEmail = `${normalized}@${SYNTHETIC_EMAIL_DOMAIN}`;
  const { error: createErr } = await deps.adminClient.auth.admin.createUser({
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
      return {
        ok: false,
        code: "NICKNAME_TAKEN",
        message: "Este nickname já está em uso. Escolha outro.",
        status: 409,
      };
    }
    return {
      ok: false,
      code: "REGISTER_FAILED",
      message: createErr.message || "Não foi possível criar a conta.",
      status: 400,
    };
  }

  const { data: signInData, error: signInErr } =
    await deps.anonClient.auth.signInWithPassword({
      email: syntheticEmail,
      password,
    });

  if (signInErr || !signInData.session) {
    return {
      ok: false,
      code: "SIGNIN_AFTER_REGISTER_FAILED",
      message:
        "Conta criada, mas não foi possível iniciar a sessão automaticamente. Tente entrar com seu nickname.",
      status: 500,
    };
  }

  return {
    ok: true,
    session: {
      access_token: signInData.session.access_token,
      refresh_token: signInData.session.refresh_token,
    },
    nickname: normalized,
  };
}

export async function loginLegacyEmail(
  deps: NicknameAuthDeps,
  rawEmail: string,
  password: string,
): Promise<AuthUseCaseResult> {
  const trimmed = rawEmail.trim();
  const { data: legacyData, error: legacyErr } =
    await deps.anonClient.auth.signInWithPassword({
      email: trimmed.toLowerCase(),
      password,
    });

  if (legacyErr || !legacyData.session) {
    return {
      ok: false,
      code: "INVALID_CREDENTIALS",
      message: "Nickname ou senha inválidos.",
      status: 401,
    };
  }

  const metaNickname =
    typeof legacyData.user?.user_metadata?.nickname === "string"
      ? legacyData.user.user_metadata.nickname
      : typeof legacyData.user?.user_metadata?.display_name === "string"
        ? legacyData.user.user_metadata.display_name
        : trimmed.split("@")[0];

  return {
    ok: true,
    session: {
      access_token: legacyData.session.access_token,
      refresh_token: legacyData.session.refresh_token,
    },
    nickname: normalizeNickname(metaNickname),
  };
}

export async function loginWithNickname(
  deps: NicknameAuthDeps,
  rawNickname: string,
  password: string,
): Promise<AuthUseCaseResult> {
  const normalized = normalizeNickname(rawNickname);
  if (!NICKNAME_REGEX.test(normalized)) {
    return {
      ok: false,
      code: "INVALID_CREDENTIALS",
      message: "Nickname ou senha inválidos.",
      status: 401,
    };
  }

  const { data: profile, error: profileErr } = await deps.adminClient
    .from("profiles")
    .select("id, nickname")
    .eq("nickname", normalized)
    .maybeSingle();

  if (profileErr || !profile) {
    return {
      ok: false,
      code: "INVALID_CREDENTIALS",
      message: "Nickname ou senha inválidos.",
      status: 401,
    };
  }

  const { data: userRes, error: userErr } =
    await deps.adminClient.auth.admin.getUserById(profile.id);
  const resolvedEmail = userRes?.user?.email;
  if (userErr || !resolvedEmail) {
    return {
      ok: false,
      code: "INVALID_CREDENTIALS",
      message: "Nickname ou senha inválidos.",
      status: 401,
    };
  }

  const { data: signInData, error: signInErr } =
    await deps.anonClient.auth.signInWithPassword({
      email: resolvedEmail,
      password,
    });

  if (signInErr || !signInData.session) {
    return {
      ok: false,
      code: "INVALID_CREDENTIALS",
      message: "Nickname ou senha inválidos.",
      status: 401,
    };
  }

  return {
    ok: true,
    session: {
      access_token: signInData.session.access_token,
      refresh_token: signInData.session.refresh_token,
    },
    nickname: profile.nickname ?? normalized,
  };
}
