import { useEffect, useState, type FormEvent } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Bot, CheckCircle2, Loader2, Save, Sparkles } from "lucide-react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { NativeSelect } from "@/components/ui/native-select";
import { useAuth } from "@/features/auth/AuthContext";
import {
  listLlmProviders,
  type LlmProviderCatalogItem,
} from "@/lib/edgeFunctions";
import { supabase } from "@/lib/supabase";
import type {
  LLMPreferences,
  LLMProviderId,
  LLMTaskKey,
  Profile,
} from "@/types/database";

const FALLBACK_CATALOG: LlmProviderCatalogItem[] = [
  {
    id: "default",
    label: "Padrão do Servidor (Automático)",
    description: "Usa a cadeia padrão configurada nas Edge Functions.",
    model: "automático",
    available: true,
  },
  {
    id: "gemini_free",
    label: "Gemini Free (Google)",
    description: "Google Gemini via GEMINI_API_KEY.",
    model: "gemini-2.5-flash",
    available: true,
  },
  {
    id: "deepseek_free",
    label: "DeepSeek Free",
    description: "DeepSeek via OpenRouter ou DEEPSEEK_API_KEY.",
    model: "deepseek/deepseek-chat-v3-0324:free",
    available: true,
  },
  {
    id: "groq_free",
    label: "Groq Free (Llama 3.3)",
    description: "Groq via GROQ_API_KEY.",
    model: "llama-3.3-70b-versatile",
    available: true,
  },
  {
    id: "openrouter_free",
    label: "OpenRouter Free",
    description: "Roteador gratuito OpenRouter via OPENROUTER_API_KEY.",
    model: "openrouter/free",
    available: true,
  },
];

const LLM_TASKS: Array<{
  key: LLMTaskKey;
  label: string;
  description: string;
  suggestion: string;
}> = [
  {
    key: "scrape_concurso",
    label: "Scraping de Concurso (URL / Texto)",
    description: "Extração de dados do concurso a partir de link ou texto colado.",
    suggestion: "Sugestão: Gemini Free",
  },
  {
    key: "extract_concurso_pdf",
    label: "Extração de Concurso por PDF",
    description: "Leitura de editais completos em PDF para preencher o concurso.",
    suggestion: "Sugestão: Gemini Free",
  },
  {
    key: "generate_activity",
    label: "Gerar Atividades (Flashcards / Flipcards)",
    description: "Criação automática de cartões de revisão por assunto e nível.",
    suggestion: "Sugestão: DeepSeek Free",
  },
  {
    key: "generate_questions",
    label: "Gerar Questões (Quiz / Quiz Escrito)",
    description: "Criação de questões inéditas de múltipla escolha (a–e) e discursivas.",
    suggestion: "Sugestão: Groq Free",
  },
  {
    key: "evaluate_written",
    label: "Avaliar Quiz Escrito",
    description: "Correção inteligente com nota percentual e feedback das respostas discursivas.",
    suggestion: "Sugestão: OpenRouter Free",
  },
  {
    key: "extract_questions_pdf",
    label: "Extrair Questões de PDF",
    description: "Extração e identificação de matéria/assunto em provas em PDF.",
    suggestion: "Sugestão: Gemini Free",
  },
  {
    key: "generate_study_content",
    label: "Gerar Conteúdo de Estudo",
    description: "Criação de resumo, conteúdo completo e referências por assunto no modo Estudar Concurso.",
    suggestion: "Sugestão: Gemini Free",
  },
];

export function ConfiguracoesPage() {
  const { user } = useAuth();
  const queryClient = useQueryClient();

  const [prefs, setPrefs] = useState<LLMPreferences>({});

  const { data: profile } = useQuery({
    queryKey: ["profile", user?.id],
    enabled: Boolean(user?.id),
    queryFn: async () => {
      const { data, error } = await supabase
        .from("profiles")
        .select("llm_preferences")
        .eq("id", user!.id)
        .single();
      if (error) throw error;
      return data as Pick<Profile, "llm_preferences">;
    },
  });

  const { data: catalogRes, isError: catalogError } = useQuery({
    queryKey: ["llm-providers-catalog"],
    enabled: Boolean(user?.id),
    retry: false,
    queryFn: () => listLlmProviders(),
  });

  const providers = catalogRes?.providers ?? FALLBACK_CATALOG;

  useEffect(() => {
    if (profile?.llm_preferences) {
      setPrefs(profile.llm_preferences);
    }
  }, [profile]);

  const savePrefs = useMutation({
    mutationFn: async () => {
      if (!user) throw new Error("Usuário não autenticado.");
      const { error } = await supabase
        .from("profiles")
        .update({ llm_preferences: prefs })
        .eq("id", user.id);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["profile", user?.id] });
      toast.success("Configurações de LLMs salvas!");
    },
    onError: (err) => toast.error((err as Error).message),
  });

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    savePrefs.mutate();
  };

  return (
    <div className="max-w-3xl space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Configurações</h1>
        <p className="text-sm text-muted-foreground">
          Escolha qual LLM será utilizada como prioridade em cada função de IA.
          Caso o provedor escolhido falhe ou atinja rate-limit, o sistema aplica
          fallback automático.
        </p>
      </div>

      {/* Status dos provedores configurados no servidor */}
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="flex items-center gap-2 text-base">
            <Bot className="h-4 w-4 text-primary" />
            Provedores de IA Disponíveis
          </CardTitle>
          <CardDescription>
            As chaves de API ficam protegidas nos Secrets das Supabase Edge
            Functions (<code>GEMINI_API_KEY</code>, <code>GROQ_API_KEY</code>,{" "}
            <code>OPENROUTER_API_KEY</code>, <code>LLM_PRIMARY_API_KEY</code>).
            {catalogError &&
              " (Modo offline/fallback: publique a função list-llm-providers para verificar status ao vivo.)"}
          </CardDescription>
        </CardHeader>
        <CardContent className="grid gap-2.5 sm:grid-cols-2">
          {providers
            .filter((p) => p.id !== "default")
            .map((p) => (
              <div
                key={p.id}
                className="flex items-start justify-between gap-2 rounded-lg border p-3 text-xs"
              >
                <div className="space-y-0.5 min-w-0">
                  <div className="font-semibold text-sm">{p.label}</div>
                  <div className="text-muted-foreground truncate">
                    Modelo: <code>{p.model}</code>
                  </div>
                </div>
                <Badge
                  variant={p.available ? "secondary" : "outline"}
                  className="shrink-0 gap-1"
                >
                  {p.available ? (
                    <>
                      <CheckCircle2 className="h-3 w-3 text-emerald-600" />
                      Ativo
                    </>
                  ) : (
                    "Sem chave"
                  )}
                </Badge>
              </div>
            ))}
        </CardContent>
      </Card>

      {/* Roteamento por função */}
      <form onSubmit={handleSubmit}>
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <Sparkles className="h-4 w-4 text-primary" />
              LLM por Função
            </CardTitle>
            <CardDescription>
              Defina o provedor ideal para cada etapa do seu fluxo de estudos.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            {LLM_TASKS.map((task) => {
              const current = prefs[task.key] ?? "default";
              return (
                <div
                  key={task.key}
                  className="grid gap-2 rounded-lg border p-3 sm:grid-cols-12 sm:items-center"
                >
                  <div className="sm:col-span-7 space-y-0.5">
                    <Label htmlFor={`llm-${task.key}`}>{task.label}</Label>
                    <p className="text-xs text-muted-foreground">
                      {task.description}
                    </p>
                    <p className="text-[11px] text-primary/80">
                      {task.suggestion}
                    </p>
                  </div>
                  <div className="sm:col-span-5">
                    <NativeSelect
                      id={`llm-${task.key}`}
                      value={current}
                      onChange={(e) =>
                        setPrefs((prev) => ({
                          ...prev,
                          [task.key]: e.target.value as LLMProviderId,
                        }))
                      }
                    >
                      {providers.map((p) => (
                        <option
                          key={p.id}
                          value={p.id}
                          disabled={!p.available && p.id !== "default"}
                        >
                          {p.label}
                          {!p.available && p.id !== "default"
                            ? " (não configurado)"
                            : ""}
                        </option>
                      ))}
                    </NativeSelect>
                  </div>
                </div>
              );
            })}

            <div className="pt-2">
              <Button type="submit" disabled={savePrefs.isPending}>
                {savePrefs.isPending ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Save className="h-4 w-4" />
                )}
                Salvar Configurações de IA
              </Button>
            </div>
          </CardContent>
        </Card>
      </form>
    </div>
  );
}
