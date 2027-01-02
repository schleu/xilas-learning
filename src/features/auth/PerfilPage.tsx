import { useEffect, useState, type FormEvent } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { AlertTriangle, Loader2, Save, Trash2 } from "lucide-react";
import { useNavigate } from "react-router-dom";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { isSupabaseConfigured } from "@/data/auth";
import { updateProfile } from "@/data/profile";
import { queryKeys } from "@/data/queryKeys";
import { ActivityPreferencesCard } from "@/features/auth/ActivityPreferencesCard";
import { useAuth } from "@/features/auth/AuthContext";
import { AvatarUploadCard } from "@/features/auth/AvatarUploadCard";
import {
  canConfirmAccountDeletion,
  performDeleteAccount,
} from "@/features/auth/deleteAccount";
import { DeleteAccountDialog } from "@/features/auth/DeleteAccountDialog";
import { getUserNickname } from "@/features/auth/nickname";
import { useUserProfile } from "@/hooks/useUserProfile";
import { deleteAccount } from "@/lib/edgeFunctions";
import { ALL_ATIVIDADE_TIPOS, type AtividadeTipo } from "@/types/database";

export function PerfilPage() {
  const { user, signOut } = useAuth();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { data: profile } = useUserProfile();

  const [displayName, setDisplayName] = useState("");
  const [showInRanking, setShowInRanking] = useState(true);
  const [metaMinutosSemana, setMetaMinutosSemana] = useState(300);
  const [focusModeAuto, setFocusModeAuto] = useState(true);
  const [enabledActivities, setEnabledActivities] =
    useState<AtividadeTipo[]>(ALL_ATIVIDADE_TIPOS);
  const [deleteModalOpen, setDeleteModalOpen] = useState(false);
  const [confirmText, setConfirmText] = useState("");
  const [deletePassword, setDeletePassword] = useState("");

  useEffect(() => {
    if (!profile) return;
    setDisplayName(profile.display_name ?? "");
    setShowInRanking(profile.show_in_global_ranking ?? true);
    setMetaMinutosSemana(profile.meta_minutos_semana ?? 300);
    setFocusModeAuto(profile.focus_mode_auto ?? true);
    setEnabledActivities(
      Array.isArray(profile.enabled_activities) &&
        profile.enabled_activities.length > 0
        ? profile.enabled_activities
        : ALL_ATIVIDADE_TIPOS,
    );
  }, [profile]);

  const toggleActivity = (tipo: AtividadeTipo, checked: boolean) => {
    setEnabledActivities((prev) => {
      if (checked) return prev.includes(tipo) ? prev : [...prev, tipo];
      if (prev.length <= 1) {
        toast.info("Mantenha ao menos 1 atividade habilitada.");
        return prev;
      }
      return prev.filter((item) => item !== tipo);
    });
  };

  const saveProfile = useMutation({
    mutationFn: async () => {
      if (!user) throw new Error("Usuário não autenticado.");
      const safeMeta = Math.max(15, Math.min(4200, Math.round(metaMinutosSemana)));
      await updateProfile(user.id, {
        display_name: displayName.trim() || "Estudante",
        show_in_global_ranking: showInRanking,
        enabled_activities: enabledActivities,
        meta_minutos_semana: safeMeta,
        focus_mode_auto: focusModeAuto,
      });
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({
        queryKey: queryKeys.profile(user?.id),
      });
      void queryClient.invalidateQueries({
        queryKey: queryKeys.dashboard.today(user?.id),
      });
      toast.success("Perfil atualizado!");
    },
    onError: (err) => toast.error((err as Error).message),
  });

  const currentNickname = profile?.nickname ?? getUserNickname(user);
  const canConfirmDelete = canConfirmAccountDeletion({
    expectedNickname: currentNickname,
    confirmationText: confirmText,
    password: deletePassword,
  });

  const deleteAccountMutation = useMutation({
    mutationFn: async () => {
      await performDeleteAccount({
        isConfigured: isSupabaseConfigured,
        password: deletePassword,
        deleteAccountRemote: (password) => deleteAccount({ password }),
        signOutLocal: signOut,
        clearQueryCache: () => queryClient.clear(),
      });
    },
    onSuccess: () => {
      setDeleteModalOpen(false);
      toast.success("Sua conta foi excluída permanentemente.");
      navigate("/login", { replace: true });
    },
    onError: (err) => {
      toast.error(
        err instanceof Error ? err.message : "Erro ao excluir conta.",
      );
    },
  });

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    saveProfile.mutate();
  };

  const handleDeleteSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!canConfirmDelete || deleteAccountMutation.isPending) return;
    deleteAccountMutation.mutate();
  };

  return (
    <div className="max-w-2xl space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Perfil</h1>
        <p className="text-sm text-muted-foreground">
          Gerencie seu avatar, metas semanais, privacidade no ranking e quais
          atividades deseja praticar.
        </p>
      </div>

      {user && (
        <AvatarUploadCard
          userId={user.id}
          displayName={displayName || currentNickname || "Estudante"}
          avatarUrl={profile?.avatar_url ?? null}
        />
      )}

      <form onSubmit={handleSubmit} className="space-y-6">
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Informações da Conta</CardTitle>
            <CardDescription>
              {currentNickname ? `@${currentNickname}` : "Modo local"}
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="displayName">Nome de exibição (Ranking)</Label>
              <Input
                id="displayName"
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                placeholder="Como você aparece no ranking"
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="metaMinutosSemana">
                Meta semanal de estudo (minutos)
              </Label>
              <Input
                id="metaMinutosSemana"
                type="number"
                min={15}
                max={4200}
                step={15}
                value={metaMinutosSemana}
                onChange={(e) =>
                  setMetaMinutosSemana(Number(e.target.value) || 300)
                }
              />
              <p className="text-xs text-muted-foreground">
                Equivale a {(metaMinutosSemana / 60).toFixed(1)} h por semana.
              </p>
            </div>

            <div className="flex items-center justify-between gap-4 rounded-lg border p-3">
              <div>
                <div className="text-sm font-medium">
                  Aparecer no Ranking Global
                </div>
                <div className="text-xs text-muted-foreground">
                  Se desativado, suas pontuações continuam visíveis apenas para
                  você em Minha Evolução.
                </div>
              </div>
              <Switch
                checked={showInRanking}
                onCheckedChange={setShowInRanking}
              />
            </div>

            <div className="flex items-center justify-between gap-4 rounded-lg border p-3">
              <div>
                <div className="text-sm font-medium">
                  Ativar Modo Foco automaticamente
                </div>
                <div className="text-xs text-muted-foreground">
                  Oculta o menu lateral durante Quiz, Quiz Escrito e Simulado.
                </div>
              </div>
              <Switch
                checked={focusModeAuto}
                onCheckedChange={setFocusModeAuto}
              />
            </div>
          </CardContent>
        </Card>

        <ActivityPreferencesCard
          enabledActivities={enabledActivities}
          onToggle={toggleActivity}
        />

        <Button type="submit" disabled={saveProfile.isPending}>
          {saveProfile.isPending ? (
            <Loader2 className="h-4 w-4 animate-spin" />
          ) : (
            <Save className="h-4 w-4" />
          )}
          Salvar Preferências
        </Button>
      </form>

      <Card className="border-destructive/40">
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base text-destructive">
            <AlertTriangle className="h-4 w-4" />
            Zona de Perigo
          </CardTitle>
          <CardDescription>
            Excluir sua conta remove permanentemente seus dados pessoais. O
            catálogo geral de concursos e estudos permanece intacto.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <Button
            type="button"
            variant="destructive"
            onClick={() => {
              setConfirmText("");
              setDeletePassword("");
              setDeleteModalOpen(true);
            }}
          >
            <Trash2 className="h-4 w-4" />
            Excluir minha conta
          </Button>
        </CardContent>
      </Card>

      <DeleteAccountDialog
        open={deleteModalOpen}
        onOpenChange={setDeleteModalOpen}
        expectedNickname={currentNickname ?? ""}
        confirmText={confirmText}
        onConfirmTextChange={setConfirmText}
        password={deletePassword}
        onPasswordChange={setDeletePassword}
        canConfirm={canConfirmDelete}
        pending={deleteAccountMutation.isPending}
        onSubmit={handleDeleteSubmit}
      />
    </div>
  );
}
