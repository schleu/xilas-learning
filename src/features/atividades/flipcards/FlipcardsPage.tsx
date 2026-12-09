import { useEffect, useRef, useState } from "react";
import { Check, RefreshCw, Settings2, X } from "lucide-react";
import { useSearchParams } from "react-router-dom";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Progress } from "@/components/ui/progress";
import { Switch } from "@/components/ui/switch";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { ActivitySetupCard } from "@/features/atividades/shared/ActivitySetupCard";
import {
  ActivitySummaryScreen,
  type SummaryReviewItem,
} from "@/features/atividades/shared/ActivitySummaryScreen";
import {
  calculateItemPoints,
  LEVEL_LABELS,
} from "@/features/atividades/shared/scoring";
import { useAuth } from "@/features/auth/AuthContext";
import {
  saveCompletedSession,
  type SessionAnswerInput,
} from "@/lib/sessions";
import { supabase } from "@/lib/supabase";
import type {
  AtividadeNivel,
  Flipcard,
  PontuacaoModo,
} from "@/types/database";

const STORAGE_KEY = "xilas_flipcard_config";

interface FlipcardConfig {
  autoFlip: boolean;
  flipSeconds: number;
}

function loadConfig(): FlipcardConfig {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<FlipcardConfig>;
      return {
        autoFlip: typeof parsed.autoFlip === "boolean" ? parsed.autoFlip : true,
        flipSeconds:
          typeof parsed.flipSeconds === "number" &&
          parsed.flipSeconds >= 2 &&
          parsed.flipSeconds <= 60
            ? parsed.flipSeconds
            : 8,
      };
    }
  } catch {
    // ignore storage errors
  }
  return { autoFlip: true, flipSeconds: 8 };
}

export function FlipcardsPage() {
  const [searchParams] = useSearchParams();
  const { user } = useAuth();

  const assuntoFilter = searchParams.get("assunto") ?? "";
  const initialNivel = searchParams.get("nivel") as AtividadeNivel | null;
  const [config, setConfig] = useState<FlipcardConfig>(loadConfig);
  const [materiaId, setMateriaId] = useState(searchParams.get("materia") ?? "");
  const [materiaNome, setMateriaNome] = useState("");
  const [nivel, setNivel] = useState<AtividadeNivel>(
    initialNivel && ["iniciante", "intermediario", "avancado", "especialista"].includes(initialNivel)
      ? initialNivel
      : "iniciante",
  );
  const [pontuacaoModo, setPontuacaoModo] =
    useState<PontuacaoModo>("sem_tempo");

  const [phase, setPhase] = useState<"setup" | "running" | "summary">("setup");
  const [cards, setCards] = useState<Flipcard[]>([]);
  const [index, setIndex] = useState(0);
  const [flipped, setFlipped] = useState(false);
  const [countdown, setCountdown] = useState(config.flipSeconds);
  const [answers, setAnswers] = useState<SessionAnswerInput[]>([]);
  const [reviewItems, setReviewItems] = useState<SummaryReviewItem[]>([]);
  const [loading, setLoading] = useState(false);

  const sessionStartRef = useRef<number>(0);
  const itemStartRef = useRef<number>(0);

  const updateConfig = (next: FlipcardConfig) => {
    setConfig(next);
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
    } catch {
      // ignore
    }
  };

  // Giro automático configurável
  useEffect(() => {
    if (phase !== "running" || flipped || !config.autoFlip) return;

    setCountdown(config.flipSeconds);
    const interval = window.setInterval(() => {
      setCountdown((prev) => {
        if (prev <= 1) {
          window.clearInterval(interval);
          setFlipped(true);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);

    return () => window.clearInterval(interval);
  }, [phase, index, flipped, config.autoFlip, config.flipSeconds]);

  const startSession = async () => {
    setLoading(true);
    try {
      let cardsQuery = supabase
        .from("flipcards")
        .select("*")
        .eq("materia_id", materiaId)
        .eq("nivel", nivel);
      if (assuntoFilter) {
        cardsQuery = cardsQuery.eq("assunto_id", assuntoFilter);
      }

      const [{ data: mat }, { data: rawCards, error }] = await Promise.all([
        supabase.from("materias").select("nome").eq("id", materiaId).single(),
        cardsQuery,
      ]);
      if (error) throw error;
      if (!rawCards || rawCards.length === 0) {
        toast.error(
          "Nenhum flipcard cadastrado para esta matéria e nível. Cadastre no módulo de Estudo.",
        );
        return;
      }

      setMateriaNome((mat?.nome as string) ?? "");
      setCards(rawCards as Flipcard[]);
      setIndex(0);
      setFlipped(false);
      setAnswers([]);
      setReviewItems([]);
      sessionStartRef.current = Date.now();
      itemStartRef.current = Date.now();
      setPhase("running");
    } catch (err) {
      toast.error((err as Error).message);
    } finally {
      setLoading(false);
    }
  };

  const handleEvaluate = async (acertou: boolean) => {
    const current = cards[index];
    const elapsedMs = Date.now() - itemStartRef.current;
    const pontos = calculateItemPoints({
      atividadeTipo: "flipcard",
      nivel,
      modo: pontuacaoModo,
      acertou,
      tempoGastoMs: elapsedMs,
    });

    const nextAnswers: SessionAnswerInput[] = [
      ...answers,
      {
        item_ref_id: current.id,
        ordem: index,
        resposta_usuario: acertou ? "acertei" : "errei",
        acertou,
        tempo_gasto_ms: elapsedMs,
        pontos_ganhos: pontos,
      },
    ];

    const nextReviews: SummaryReviewItem[] = [
      ...reviewItems,
      {
        id: current.id,
        titulo: current.pergunta,
        acertou,
        pontos,
        detalhe: `Resposta: ${current.resposta}`,
      },
    ];

    setAnswers(nextAnswers);
    setReviewItems(nextReviews);

    if (index + 1 < cards.length) {
      setIndex(index + 1);
      setFlipped(false);
      itemStartRef.current = Date.now();
    } else {
      const totalAcertos = nextAnswers.filter((a) => a.acertou).length;
      const pontuacaoTotal = nextAnswers.reduce(
        (acc, a) => acc + a.pontos_ganhos,
        0,
      );
      if (user) {
        try {
          await saveCompletedSession({
            user_id: user.id,
            materia_id: materiaId,
            tipo: "flipcard",
            nivel,
            pontuacao_modo: pontuacaoModo,
            config: {
              autoFlip: config.autoFlip,
              flipSeconds: config.flipSeconds,
            },
            total_itens: cards.length,
            itens_respondidos: nextAnswers.length,
            total_acertos: totalAcertos,
            pontuacao_total: pontuacaoTotal,
            duracao_segundos: (Date.now() - sessionStartRef.current) / 1000,
            encerramento_motivo: "concluido",
            answers: nextAnswers,
          });
        } catch (err) {
          toast.error((err as Error).message);
        }
      }
      setPhase("summary");
    }
  };

  if (phase === "summary") {
    const totalAcertos = answers.filter((a) => a.acertou).length;
    const pontuacaoTotal = answers.reduce((acc, a) => acc + a.pontos_ganhos, 0);
    return (
      <ActivitySummaryScreen
        activityName="Flipcards"
        materiaNome={materiaNome}
        nivel={nivel}
        pontuacaoModo={pontuacaoModo}
        totalItens={cards.length}
        totalAcertos={totalAcertos}
        pontuacaoTotal={pontuacaoTotal}
        encerramentoMotivo="concluido"
        reviewItems={reviewItems}
        onRetry={() => setPhase("setup")}
      />
    );
  }

  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-bold tracking-tight">Flipcards</h1>

      <Tabs defaultValue="praticar">
        <TabsList>
          <TabsTrigger value="praticar">Praticar</TabsTrigger>
          <TabsTrigger value="configuracao">
            <Settings2 className="mr-1.5 h-3.5 w-3.5" />
            Configuração do Giro
          </TabsTrigger>
        </TabsList>

        <TabsContent value="configuracao">
          <Card className="max-w-xl">
            <CardHeader>
              <CardTitle className="text-base">
                Configurações do Giro Automático
              </CardTitle>
              <CardDescription>
                Ative ou desative o giro automático e determine o tempo em
                segundos para revelar a resposta.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="flex items-center justify-between rounded-lg border p-3">
                <div>
                  <Label htmlFor="auto-flip-switch">Giro automático</Label>
                  <p className="text-xs text-muted-foreground">
                    Vira automaticamente da pergunta para a resposta após o
                    tempo definido.
                  </p>
                </div>
                <Switch
                  id="auto-flip-switch"
                  checked={config.autoFlip}
                  onCheckedChange={(checked) =>
                    updateConfig({ ...config, autoFlip: checked })
                  }
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="flip-seconds">
                  Tempo do giro (segundos): {config.flipSeconds}s
                </Label>
                <div className="flex items-center gap-3">
                  <input
                    type="range"
                    min={2}
                    max={60}
                    value={config.flipSeconds}
                    disabled={!config.autoFlip}
                    onChange={(e) =>
                      updateConfig({
                        ...config,
                        flipSeconds: Number(e.target.value),
                      })
                    }
                    className="flex-1 accent-primary"
                  />
                  <Input
                    id="flip-seconds"
                    type="number"
                    min={2}
                    max={60}
                    disabled={!config.autoFlip}
                    value={config.flipSeconds}
                    onChange={(e) =>
                      updateConfig({
                        ...config,
                        flipSeconds: Math.max(
                          2,
                          Math.min(60, Number(e.target.value) || 2),
                        ),
                      })
                    }
                    className="w-20"
                  />
                </div>
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="praticar">
          {phase === "setup" ? (
            <ActivitySetupCard
              activityType="flipcard"
              title="Iniciar Sessão de Flipcards"
              description={`Giro automático: ${config.autoFlip ? `Ativado (${config.flipSeconds}s)` : "Desabilitado"} — ajuste na aba Configuração do Giro.`}
              materiaId={materiaId}
              onMateriaChange={setMateriaId}
              nivel={nivel}
              onNivelChange={setNivel}
              pontuacaoModo={pontuacaoModo}
              onPontuacaoModoChange={setPontuacaoModo}
              onStart={startSession}
              starting={loading}
            />
          ) : (
            <div className="mx-auto max-w-2xl space-y-4">
              <div className="flex items-center justify-between text-sm">
                <div className="flex items-center gap-2">
                  <Badge variant="outline">{materiaNome}</Badge>
                  <Badge variant="secondary">{LEVEL_LABELS[nivel]}</Badge>
                </div>
                <span className="text-muted-foreground">
                  Card {index + 1} de {cards.length}
                </span>
              </div>

              <Progress value={((index + 1) / cards.length) * 100} />

              <Card className="min-h-[280px] flex flex-col justify-between">
                <CardHeader>
                  <div className="flex items-center justify-between">
                    <Badge variant={flipped ? "default" : "secondary"}>
                      {flipped ? "Verso — Resposta" : "Frente — Pergunta"}
                    </Badge>
                    {!flipped && config.autoFlip && (
                      <span className="text-xs font-medium text-muted-foreground">
                        Girando em {countdown}s...
                      </span>
                    )}
                  </div>
                </CardHeader>

                <CardContent className="flex flex-1 items-center justify-center py-8 text-center">
                  <p className="text-lg font-medium leading-relaxed">
                    {flipped ? cards[index].resposta : cards[index].pergunta}
                  </p>
                </CardContent>

                <CardFooter className="border-t pt-4">
                  {!flipped ? (
                    <Button
                      className="w-full"
                      variant="outline"
                      onClick={() => setFlipped(true)}
                    >
                      <RefreshCw className="h-4 w-4" />
                      Virar Cartão Agora
                    </Button>
                  ) : (
                    <div className="grid w-full grid-cols-2 gap-3">
                      <Button
                        variant="outline"
                        onClick={() => handleEvaluate(false)}
                      >
                        <X className="h-4 w-4" />
                        Errei
                      </Button>
                      <Button onClick={() => handleEvaluate(true)}>
                        <Check className="h-4 w-4" />
                        Acertei
                      </Button>
                    </div>
                  )}
                </CardFooter>
              </Card>
            </div>
          )}
        </TabsContent>
      </Tabs>
    </div>
  );
}
