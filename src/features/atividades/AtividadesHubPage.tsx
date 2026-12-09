import { useQuery } from "@tanstack/react-query";
import {
  CheckSquare,
  FilePenLine,
  Layers,
  Repeat,
  Settings2,
  ShieldAlert,
} from "lucide-react";
import { Link, useSearchParams } from "react-router-dom";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { useAuth } from "@/features/auth/AuthContext";
import { supabase } from "@/lib/supabase";
import {
  ALL_ATIVIDADE_TIPOS,
  type AtividadeTipo,
  type Profile,
} from "@/types/database";

const ACTIVITIES: Array<{
  tipo: AtividadeTipo;
  slug: string;
  title: string;
  description: string;
  icon: typeof Layers;
  badge: string;
}> = [
  {
    tipo: "flashcard",
    slug: "flashcards",
    title: "Flashcards",
    description:
      "Revise assuntos com tópicos curtos em poucas palavras para memorização rápida.",
    icon: Layers,
    badge: "Com ou Sem Tempo",
  },
  {
    tipo: "flipcard",
    slug: "flipcards",
    title: "Flipcards",
    description:
      "Pergunta na frente e resposta no verso, com giro automático configurável em segundos.",
    icon: Repeat,
    badge: "Giro Automático",
  },
  {
    tipo: "quiz",
    slug: "quiz",
    title: "Quiz",
    description:
      "1 pergunta por vez com 5 alternativas (a, b, c, d, e) e pontuação por nível.",
    icon: CheckSquare,
    badge: "5 Opções (a–e)",
  },
  {
    tipo: "quiz_escrito",
    slug: "quiz-escrito",
    title: "Quiz Escrito",
    description:
      "1 pergunta discursiva onde você escreve a resposta e recebe avaliação inteligente via IA.",
    icon: FilePenLine,
    badge: "Correção IA",
  },
  {
    tipo: "simulado",
    slug: "simulado",
    title: "Simulado",
    description:
      "Conjunto de quizzes com tempo fixo, pontuação sem tempo e bloqueio de saída da janela.",
    icon: ShieldAlert,
    badge: "Modo Prova",
  },
];

export function AtividadesHubPage() {
  const { user } = useAuth();
  const [searchParams] = useSearchParams();
  const materiaQuery = searchParams.get("materia")
    ? `?materia=${searchParams.get("materia")}`
    : "";

  const { data: profile } = useQuery({
    queryKey: ["profile", user?.id],
    enabled: Boolean(user?.id),
    queryFn: async () => {
      const { data, error } = await supabase
        .from("profiles")
        .select("enabled_activities")
        .eq("id", user!.id)
        .single();
      if (error) throw error;
      return data as Pick<Profile, "enabled_activities">;
    },
  });

  const enabledList =
    profile?.enabled_activities && profile.enabled_activities.length > 0
      ? profile.enabled_activities
      : ALL_ATIVIDADE_TIPOS;

  const visibleActivities = ACTIVITIES.filter((act) =>
    enabledList.includes(act.tipo),
  );
  const hiddenCount = ACTIVITIES.length - visibleActivities.length;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Atividades</h1>
          <p className="text-sm text-muted-foreground">
            Escolha o formato de estudo. Todas as atividades informam matéria,
            nível e finalizam com tela de encerramento e pontuação.
          </p>
        </div>
        {hiddenCount > 0 && (
          <Button variant="outline" size="sm" asChild>
            <Link to="/perfil">
              <Settings2 className="h-3.5 w-3.5" />
              Personalizar ({hiddenCount} oculta{hiddenCount > 1 ? "s" : ""})
            </Link>
          </Button>
        )}
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {visibleActivities.map((act) => (
          <Card key={act.slug} className="flex flex-col justify-between">
            <CardHeader>
              <div className="flex items-center justify-between">
                <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-primary/10 text-primary">
                  <act.icon className="h-5 w-5" />
                </div>
                <Badge variant="secondary">{act.badge}</Badge>
              </div>
              <CardTitle className="pt-2 text-lg">{act.title}</CardTitle>
              <CardDescription>{act.description}</CardDescription>
            </CardHeader>
            <CardContent>
              <Button asChild className="w-full">
                <Link to={`/atividades/${act.slug}${materiaQuery}`}>
                  Abrir {act.title}
                </Link>
              </Button>
            </CardContent>
          </Card>
        ))}
      </div>
    </div>
  );
}
