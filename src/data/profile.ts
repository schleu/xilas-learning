import { supabase } from "@/lib/supabase";
import type { AtividadeTipo, LLMPreferences, Profile } from "@/types/database";

export async function getProfileById(userId: string): Promise<Profile> {
  const { data, error } = await supabase
    .from("profiles")
    .select("*")
    .eq("id", userId)
    .single();
  if (error) throw error;
  return data as Profile;
}

export interface UpdateProfileInput {
  display_name?: string;
  show_in_global_ranking?: boolean;
  enabled_activities?: AtividadeTipo[];
  avatar_url?: string | null;
  meta_minutos_semana?: number;
  focus_mode_auto?: boolean;
}

export async function updateProfile(
  userId: string,
  input: UpdateProfileInput,
): Promise<void> {
  const { error } = await supabase
    .from("profiles")
    .update(input)
    .eq("id", userId);
  if (error) throw error;
}

export async function updateLlmPreferences(
  userId: string,
  preferences: LLMPreferences,
): Promise<void> {
  const { error } = await supabase
    .from("profiles")
    .update({ llm_preferences: preferences })
    .eq("id", userId);
  if (error) throw error;
}

export async function uploadUserAvatar(
  userId: string,
  blob: Blob,
): Promise<string> {
  const path = `${userId}/avatar.webp`;
  const { error: uploadError } = await supabase.storage
    .from("avatars")
    .upload(path, blob, {
      contentType: "image/webp",
      upsert: true,
      cacheControl: "3600",
    });
  if (uploadError) throw uploadError;

  const { data } = supabase.storage.from("avatars").getPublicUrl(path);
  const publicUrl = `${data.publicUrl}?t=${Date.now()}`;
  await updateProfile(userId, { avatar_url: publicUrl });
  return publicUrl;
}

export async function removeUserAvatar(userId: string): Promise<void> {
  const path = `${userId}/avatar.webp`;
  await supabase.storage.from("avatars").remove([path]);
  await updateProfile(userId, { avatar_url: null });
}
