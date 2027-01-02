import type { SupabaseClient } from "https://esm.sh/@supabase/supabase-js@2.49.4";

export interface DeleteAccountResult {
  ok: true;
  deleted: true;
}

export interface DeleteAccountError {
  ok: false;
  code: string;
  message: string;
  status: number;
}

export async function deleteUserAccount(params: {
  adminClient: SupabaseClient;
  anonClient: SupabaseClient;
  userId: string;
  userEmail?: string;
  password: string;
}): Promise<DeleteAccountResult | DeleteAccountError> {
  const { adminClient, anonClient, userId, password } = params;

  let email = params.userEmail;
  if (!email) {
    const { data: userRes, error: userErr } =
      await adminClient.auth.admin.getUserById(userId);
    if (userErr) {
      return {
        ok: false,
        code: "ACCOUNT_EMAIL_MISSING",
        message: "Não foi possível localizar os dados da conta.",
        status: 400,
      };
    }
    email = userRes?.user?.email;
  }

  if (!email) {
    return {
      ok: false,
      code: "ACCOUNT_EMAIL_MISSING",
      message: "Não foi possível localizar o e-mail interno da conta.",
      status: 400,
    };
  }

  const { data: signInData, error: signInErr } =
    await anonClient.auth.signInWithPassword({ email, password });

  if (signInErr || !signInData.user || signInData.user.id !== userId) {
    return {
      ok: false,
      code: "INVALID_PASSWORD",
      message: "Senha incorreta. Não foi possível excluir a conta.",
      status: 401,
    };
  }

  // Limpa arquivos de avatar do usuário no Storage antes de remover a conta (Spec 10 §7.2)
  try {
    const { data: files } = await adminClient.storage
      .from("avatars")
      .list(userId);
    if (files && files.length > 0) {
      const paths = files.map((f) => `${userId}/${f.name}`);
      await adminClient.storage.from("avatars").remove(paths);
    }
  } catch {
    // prossegue com exclusão da conta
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

  const { error: deleteErr } = await adminClient.auth.admin.deleteUser(userId);
  if (deleteErr) {
    return {
      ok: false,
      code: "DELETE_ACCOUNT_FAILED",
      message: deleteErr.message || "Não foi possível excluir a conta.",
      status: 500,
    };
  }

  return { ok: true, deleted: true };
}
