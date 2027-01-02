import type { Session } from "@supabase/supabase-js";
import { authenticateWithNickname as authenticateWithNicknameRemote } from "@/lib/edgeFunctions";
import { isSupabaseConfigured, supabase } from "@/lib/supabase";

export { isSupabaseConfigured };

export async function getCurrentSession(): Promise<Session | null> {
  if (!isSupabaseConfigured) return null;
  const { data } = await supabase.auth.getSession();
  return data.session;
}

export function subscribeToAuthChanges(
  callback: (session: Session | null) => void,
): () => void {
  if (!isSupabaseConfigured) return () => {};
  const {
    data: { subscription },
  } = supabase.auth.onAuthStateChange((_event, nextSession) => {
    callback(nextSession);
  });
  return () => subscription.unsubscribe();
}

export async function setAuthSession(tokens: {
  access_token: string;
  refresh_token: string;
}): Promise<void> {
  const { error } = await supabase.auth.setSession(tokens);
  if (error) throw error;
}

export async function authenticateWithNickname(payload: {
  action: "login" | "register";
  nickname: string;
  password: string;
}): Promise<{
  session: { access_token: string; refresh_token: string };
  nickname: string;
}> {
  return authenticateWithNicknameRemote(payload);
}

export async function signOutRemote(
  scope?: "local" | "global" | "others",
): Promise<{
  error: { message: string } | null;
}> {
  if (scope) {
    return supabase.auth.signOut({ scope });
  }
  return supabase.auth.signOut();
}
