import type { User } from "@supabase/supabase-js";

export const SYNTHETIC_EMAIL_DOMAIN = "users.xilas-learning.app";
export const NICKNAME_REGEX = /^[a-z0-9][a-z0-9._-]{2,29}$/;

export function normalizeNickname(raw: string): string {
  return raw.trim().replace(/^@+/, "").toLowerCase();
}

export function validateNickname(
  raw: string,
): { valid: true; normalized: string } | { valid: false; error: string } {
  const trimmed = raw.trim();
  if (!trimmed) {
    return { valid: false, error: "Informe um nickname." };
  }

  const withoutLeadingAt = trimmed.replace(/^@+/, "");
  if (withoutLeadingAt.includes("@")) {
    return {
      valid: false,
      error: "Use apenas nickname (não informe e-mail).",
    };
  }

  const normalized = normalizeNickname(trimmed);
  if (normalized.length < 3) {
    return {
      valid: false,
      error: "O nickname deve ter pelo menos 3 caracteres.",
    };
  }
  if (normalized.length > 30) {
    return {
      valid: false,
      error: "O nickname deve ter no máximo 30 caracteres.",
    };
  }
  if (!NICKNAME_REGEX.test(normalized)) {
    return {
      valid: false,
      error:
        "Use apenas letras, números, ponto, underline ou hífen, começando com letra ou número.",
    };
  }

  return { valid: true, normalized };
}

export function getUserNickname(
  user: Pick<User, "email" | "user_metadata"> | null | undefined,
  profileNickname?: string | null,
): string | null {
  const cleanProfile = profileNickname?.trim();
  if (cleanProfile) return normalizeNickname(cleanProfile);

  if (!user) return null;

  const metaNickname =
    typeof user.user_metadata?.nickname === "string"
      ? user.user_metadata.nickname.trim()
      : "";
  if (metaNickname) return normalizeNickname(metaNickname);

  const metaDisplay =
    typeof user.user_metadata?.display_name === "string"
      ? user.user_metadata.display_name.trim()
      : "";
  if (metaDisplay) return metaDisplay;

  if (user.email) {
    const [localPart] = user.email.split("@");
    if (localPart?.trim()) return localPart.trim();
  }

  return null;
}
