import { useQuery } from "@tanstack/react-query";
import { getProfileById } from "@/data/profile";
import { queryKeys } from "@/data/queryKeys";
import { useAuth } from "@/features/auth/AuthContext";
import { ALL_ATIVIDADE_TIPOS, type AtividadeTipo } from "@/types/database";

export function useUserProfile() {
  const { user } = useAuth();
  return useQuery({
    queryKey: queryKeys.profile(user?.id),
    enabled: Boolean(user?.id),
    queryFn: () => getProfileById(user!.id),
  });
}

export function useEnabledActivities(): AtividadeTipo[] {
  const { data: profile } = useUserProfile();
  if (
    Array.isArray(profile?.enabled_activities) &&
    profile.enabled_activities.length > 0
  ) {
    return profile.enabled_activities;
  }
  return ALL_ATIVIDADE_TIPOS;
}

export function useFocusModeAuto(): boolean {
  const { data: profile } = useUserProfile();
  return profile?.focus_mode_auto ?? true;
}
