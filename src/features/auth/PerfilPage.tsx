import { useEffect, useState, type FormEvent } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Loader2, Save } from "lucide-react";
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
import { useAuth } from "@/features/auth/AuthContext";
import { getUserNickname } from "@/features/auth/nickname";
import { supabase } from "@/lib/supabase";
import {
  ALL_ATIVIDADE_TIPOS,
  type AtividadeTipo,
  type Profile,
} from "@/types/database";

const ACTIVITY_OPTIONS: Array<{
  tipo: AtividadeTipo;
  label: string;
  description: string;
}> = [
  {
    tipo: "flashcard",
    label: "Flashcards",
    description: "Revisão rápida por assunto e tópicos em poucas palavras.",
  },
  {
    tipo: "flipcard",
    label: "Flipcards",
    description: "Cartões frente e verso com giro automático configurável.",
  },
  {
    tipo: "quiz",
    label: "Quiz",
    description: "Questões objetivas de múltipla escolha (a–e).",
  },
  {
    tipo: "quiz_escrito",
    label: "Quiz Escrito",
    description: "Questões discursivas com avaliação inteligente por IA.",
  },
  {
    tipo: "simulado",
    label: "Simulado",
    description: "Prova cronometrada com múltiplas matérias e modo foco.",
  },
];

export function PerfilPage() {
  const { user } = useAuth();
  const queryClient = useQueryClient();

  const [displayName, setDisplayName] = useState("");
  const [showInRanking, setShowInRanking] = useState(true);
  const [enabledActivities, setEnabledActivities] =
    useState<AtividadeTipo[]>(ALL_ATIVIDADE_TIPOS);

  const { data: profile } = useQuery({
    queryKey: ["profile", user?.id],
    enabled: Boolean(user?.id),
    queryFn: async () => {
      const { data, error } = await supabase
        .from("profiles")
        .select("*")
        .eq("id", user!.id)
        .single();
      if (error) throw error;
      return data as Profile;
    },
  });

  useEffect(() => {
    if (!profile) return;
    setDisplayName(profile.display_name);
    setShowInRanking(profile.show_in_global_ranking);
    if (
      Array.isArray(profile.enabled_activities) &&
      profile.enabled_activities.length > 0
    ) {
      setEnabledActivities(profile.enabled_activities);
    } else {
      setEnabledActivities(ALL_ATIVIDADE_TIPOS);
    }
  }, [profile]);

  const toggleActivity = (tipo: AtividadeTipo, checked: boolean) => {
    setEnabledActivities((prev) => {
      if (checked) {
        return prev.includes(tipo) ? prev : [...prev, tipo];
      }
      if (prev.length <= 1) {
        toast.info("Mantenha ao menos 1 atividade habilitada.");
        return prev;
      }
      return prev.filter((item) => item !== tipo);
    });
  };

  const updateProfile = useMutation({
    mutationFn: async () => {
      if (!user) throw new Error("Usuário não autenticado.");
      const { error } = await supabase
        .from("profiles")
        .update({
          display_name: displayName.trim(),
          show_in_global_ranking: showInRanking,
          enabled_activities: enabledActivities,
        })
        .eq("id", user.id);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["profile", user?.id] });
      queryClient.invalidateQueries({ queryKey: ["global-ranking"] });
      toast.success("Perfil e preferências atualizados!");
    },
    onError: (err) => toast.error((err as Error).message),
  });

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!displayName.trim()) return;
    updateProfile.mutate();
  };

  return (
    <div className="max-w-2xl space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Perfil</h1>
        <p className="text-sm text-muted-foreground">
          Gerencie seu apelido, visibilidade no Ranking Global e quais
          atividades deseja jogar.
        </p>
      </div>

      <form onSubmit={handleSubmit} className="space-y-6">
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Informações da Conta</CardTitle>
            <CardDescription>
              Nickname:{" "}
              {(() => {
                const nick = getUserNickname(user, profile?.nickname);
                return nick ? `@${nick}` : "Não conectado";
              })()}{" "}
              • Pontos acumulados:{" "}
              <strong>{profile?.total_points ?? 0} pts</strong>
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="perfil-nome">Nome / Apelido</Label>
              <Input
                id="perfil-nome"
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                required
              />
            </div>

            <div className="flex items-center justify-between rounded-lg border p-3">
              <div>
                <Label htmlFor="ranking-optin">
                  Aparecer no Ranking Global
                </Label>
                <p className="text-xs text-muted-foreground">
                  Quando desativado, sua pontuação fica visível apenas na aba
                  Minha Evolução.
                </p>
              </div>
              <Switch
                id="ranking-optin"
                checked={showInRanking}
                onCheckedChange={setShowInRanking}
              />
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-base">
              Atividades que desejo jogar
            </CardTitle>
            <CardDescription>
              Escolha quais formatos aparecem no Hub de Atividades e nos cards
              de Assuntos. Ao menos 1 atividade deve permanecer ativa.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-2.5">
            {ACTIVITY_OPTIONS.map((opt) => {
              const checked = enabledActivities.includes(opt.tipo);
              return (
                <div
                  key={opt.tipo}
                  className="flex items-center justify-between gap-4 rounded-lg border p-3"
                >
                  <div>
                    <Label htmlFor={`act-${opt.tipo}`}>{opt.label}</Label>
                    <p className="text-xs text-muted-foreground">
                      {opt.description}
                    </p>
                  </div>
                  <Switch
                    id={`act-${opt.tipo}`}
                    checked={checked}
                    onCheckedChange={(v) => toggleActivity(opt.tipo, v)}
                  />
                </div>
              );
            })}
          </CardContent>
        </Card>

        <Button type="submit" disabled={updateProfile.isPending}>
          {updateProfile.isPending ? (
            <Loader2 className="h-4 w-4 animate-spin" />
          ) : (
            <Save className="h-4 w-4" />
          )}
          Salvar Alterações
        </Button>
      </form>
    </div>
  );
}
