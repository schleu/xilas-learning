import { useRef, useState } from "react";
import { Check, RotateCcw } from "lucide-react";
import { useSearchParams } from "react-router-dom";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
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
  Flashcard,
  PontuacaoModo,
} from "@/types/database";

interface FlashcardWithAssunto extends Flashcard {
  assunto_titulo: string;
}

export function FlashcardsPage() {
  const [searchParams] = useSearchParams();
  const { user } = useAuth();

  const assuntoFilter = searchParams.get("assunto") ?? "";
  const initialNivel = searchParams.get("nivel") as AtividadeNivel | null;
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
  const [cards, setCards] = useState<FlashcardWithAssunto[]>([]);
  const [index, setIndex] = useState(0);
  const [answers, setAnswers] = useState<SessionAnswerInput[]>([]);
  const [reviewItems, setReviewItems] = useState<SummaryReviewItem[]>([]);
  const [loading, setLoading] = useState(false);

  const sessionStartRef = useRef<number>(0);
  const itemStartRef = useRef<number>(0);

  const startSession = async () => {
    setLoading(true);
    try {
      let cardsQuery = supabase
        .from("flashcards")
        .select("*")
        .eq("materia_id", materiaId)
        .eq("nivel", nivel);
      if (assuntoFilter) {
        cardsQuery = cardsQuery.eq("assunto_id", assuntoFilter);
      }

      const [{ data: mat }, { data: rawCards, error }, { data: assuntos }] =
        await Promise.all([
          supabase.from("materias").select("nome").eq("id", materiaId).single(),
          cardsQuery,
          supabase
            .from("assuntos")
            .select("id, titulo")
            .eq("materia_id", materiaId),
        ]);

      if (error) throw error;
      if (!rawCards || rawCards.length === 0) {
        toast.error(
          "Nenhum flashcard cadastrado para esta matéria e nível. Cadastre no módulo de Estudo.",
        );
        return;
      }

      const assuntoMap = new Map(
        (assuntos ?? []).map((a) => [a.id as string, a.titulo as string]),
      );

      setMateriaNome((mat?.nome as string) ?? "");
      setCards(
        (rawCards as Flashcard[]).map((c) => ({
          ...c,
          assunto_titulo: assuntoMap.get(c.assunto_id) ?? "Assunto",
        })),
      );
      setIndex(0);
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

  const handleAnswer = async (acertou: boolean) => {
    const current = cards[index];
    const elapsedMs = Date.now() - itemStartRef.current;
    const pontos = calculateItemPoints({
      atividadeTipo: "flashcard",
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
        resposta_usuario: acertou ? "dominei" : "revisar",
        acertou,
        tempo_gasto_ms: elapsedMs,
        pontos_ganhos: pontos,
      },
    ];

    const nextReviews: SummaryReviewItem[] = [
      ...reviewItems,
      {
        id: current.id,
        titulo: current.assunto_titulo,
        acertou,
        pontos,
        detalhe: current.topicos.join(" • "),
      },
    ];

    setAnswers(nextAnswers);
    setReviewItems(nextReviews);

    if (index + 1 < cards.length) {
      setIndex(index + 1);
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
            tipo: "flashcard",
            nivel,
            pontuacao_modo: pontuacaoModo,
            config: {},
            total_itens: cards.length,
            itens_respondidos: nextAnswers.length,
            total_acertos: totalAcertos,
            pontuacao_total: pontuacaoTotal,
            duracao_segundos: (Date.now() - sessionStartRef.current) / 1000,
            encerramento_motivo: "concluido",
            answers: nextAnswers,
          });
        } catch (err) {
          toast.error(`Sessão concluída, mas falhou ao salvar: ${(err as Error).message}`);
        }
      }
      setPhase("summary");
    }
  };

  if (phase === "setup") {
    return (
      <div className="space-y-4">
        <h1 className="text-2xl font-bold tracking-tight">Flashcards</h1>
        <ActivitySetupCard
          activityType="flashcard"
          title="Configurar Sessão de Flashcards"
          description="Revise assuntos por tópicos em poucas palavras."
          materiaId={materiaId}
          onMateriaChange={setMateriaId}
          nivel={nivel}
          onNivelChange={setNivel}
          pontuacaoModo={pontuacaoModo}
          onPontuacaoModoChange={setPontuacaoModo}
          onStart={startSession}
          starting={loading}
        />
      </div>
    );
  }

  if (phase === "summary") {
    const totalAcertos = answers.filter((a) => a.acertou).length;
    const pontuacaoTotal = answers.reduce((acc, a) => acc + a.pontos_ganhos, 0);
    return (
      <ActivitySummaryScreen
        activityName="Flashcards"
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

  const current = cards[index];
  const progress = ((index + 1) / cards.length) * 100;

  return (
    <div className="mx-auto max-w-2xl space-y-4">
      <div className="flex items-center justify-between text-sm">
        <div className="flex items-center gap-2">
          <Badge variant="outline">{materiaNome}</Badge>
          <Badge variant="secondary">{LEVEL_LABELS[nivel]}</Badge>
        </div>
        <span className="text-muted-foreground">
          Cartão {index + 1} de {cards.length}
        </span>
      </div>

      <Progress value={progress} />

      <Card className="min-h-[280px] flex flex-col justify-between">
        <CardHeader>
          <span className="text-xs font-semibold uppercase tracking-wider text-primary">
            Assunto
          </span>
          <CardTitle className="text-xl">{current.assunto_titulo}</CardTitle>
        </CardHeader>
        <CardContent>
          <ul className="space-y-2.5">
            {current.topicos.map((topico, idx) => (
              <li
                key={idx}
                className="flex items-center gap-2.5 rounded-lg border bg-muted/40 px-3.5 py-2.5 text-sm font-medium"
              >
                <span className="h-2 w-2 rounded-full bg-primary" />
                {topico}
              </li>
            ))}
          </ul>
        </CardContent>
        <CardFooter className="grid grid-cols-2 gap-3 border-t pt-4">
          <Button variant="outline" onClick={() => handleAnswer(false)}>
            <RotateCcw className="h-4 w-4" />
            Preciso Revisar
          </Button>
          <Button onClick={() => handleAnswer(true)}>
            <Check className="h-4 w-4" />
            Dominei / Acertei
          </Button>
        </CardFooter>
      </Card>
    </div>
  );
}
