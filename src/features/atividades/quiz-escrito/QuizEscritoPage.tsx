import { useRef, useState } from "react";
import { ArrowRight, CheckCircle2, Loader2, Send, XCircle } from "lucide-react";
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
import { Textarea } from "@/components/ui/textarea";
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
  evaluateWrittenAnswer,
  type WrittenEvaluationResult,
} from "@/lib/edgeFunctions";
import {
  saveCompletedSession,
  type SessionAnswerInput,
} from "@/lib/sessions";
import { supabase } from "@/lib/supabase";
import type {
  AtividadeNivel,
  PontuacaoModo,
  Questao,
} from "@/types/database";

export function QuizEscritoPage() {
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
  const [questions, setQuestions] = useState<Questao[]>([]);
  const [index, setIndex] = useState(0);
  const [userAnswer, setUserAnswer] = useState("");
  const [evaluating, setEvaluating] = useState(false);
  const [evaluation, setEvaluation] = useState<WrittenEvaluationResult | null>(
    null,
  );
  const [lastPoints, setLastPoints] = useState(0);
  const [answers, setAnswers] = useState<SessionAnswerInput[]>([]);
  const [reviewItems, setReviewItems] = useState<SummaryReviewItem[]>([]);
  const [loading, setLoading] = useState(false);

  const sessionStartRef = useRef<number>(0);
  const itemStartRef = useRef<number>(0);

  const startSession = async () => {
    setLoading(true);
    try {
      let qQuery = supabase
        .from("questoes")
        .select("*")
        .eq("materia_id", materiaId)
        .eq("tipo", "escrita")
        .eq("nivel", nivel);
      if (assuntoFilter) {
        qQuery = qQuery.eq("assunto_id", assuntoFilter);
      }

      const [{ data: mat }, { data: rawQuestions, error }] = await Promise.all([
        supabase.from("materias").select("nome").eq("id", materiaId).single(),
        qQuery,
      ]);
      if (error) throw error;
      if (!rawQuestions || rawQuestions.length === 0) {
        toast.error(
          "Nenhuma questão de Quiz Escrito cadastrada para esta matéria e nível.",
        );
        return;
      }

      setMateriaNome((mat?.nome as string) ?? "");
      setQuestions(rawQuestions as Questao[]);
      setIndex(0);
      setUserAnswer("");
      setEvaluation(null);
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

  const handleEvaluate = async () => {
    if (!userAnswer.trim()) return;
    const current = questions[index];
    const spentMs = Date.now() - itemStartRef.current;

    setEvaluating(true);
    try {
      const result = await evaluateWrittenAnswer({
        enunciado: current.enunciado,
        resposta_esperada: current.resposta_esperada ?? "",
        resposta_usuario: userAnswer.trim(),
        assunto_id: current.assunto_id ?? undefined,
        nivel,
      });

      const pontos = calculateItemPoints({
        atividadeTipo: "quiz_escrito",
        nivel,
        modo: pontuacaoModo,
        acertou: result.acertou,
        tempoGastoMs: spentMs,
        writtenScorePercentual: result.score_percentual,
      });

      setEvaluation(result);
      setLastPoints(pontos);

      setAnswers((prev) => [
        ...prev,
        {
          item_ref_id: current.id,
          ordem: index,
          resposta_usuario: userAnswer.trim(),
          acertou: result.acertou,
          score_percentual: result.score_percentual,
          tempo_gasto_ms: spentMs,
          pontos_ganhos: pontos,
          ai_feedback: result.feedback,
        },
      ]);

      setReviewItems((prev) => [
        ...prev,
        {
          id: current.id,
          titulo: current.enunciado,
          acertou: result.acertou,
          pontos,
          detalhe: `Nota IA: ${result.score_percentual}% (${result.veredito}) — ${result.feedback}`,
        },
      ]);
    } catch (err) {
      toast.error(
        err instanceof Error
          ? err.message
          : "Erro ao avaliar resposta via Edge Function.",
      );
    } finally {
      setEvaluating(false);
    }
  };

  const handleNext = async () => {
    if (index + 1 < questions.length) {
      setIndex(index + 1);
      setUserAnswer("");
      setEvaluation(null);
      itemStartRef.current = Date.now();
      return;
    }

    const totalAcertos = answers.filter((a) => a.acertou).length;
    const pontuacaoTotal = answers.reduce((acc, a) => acc + a.pontos_ganhos, 0);

    if (user) {
      try {
        await saveCompletedSession({
          user_id: user.id,
          materia_id: materiaId,
          tipo: "quiz_escrito",
          nivel,
          pontuacao_modo: pontuacaoModo,
          config: {},
          total_itens: questions.length,
          itens_respondidos: answers.length,
          total_acertos: totalAcertos,
          pontuacao_total: pontuacaoTotal,
          duracao_segundos: (Date.now() - sessionStartRef.current) / 1000,
          encerramento_motivo: "concluido",
          answers,
        });
      } catch (err) {
        toast.error((err as Error).message);
      }
    }
    setPhase("summary");
  };

  if (phase === "setup") {
    return (
      <div className="space-y-4">
        <h1 className="text-2xl font-bold tracking-tight">Quiz Escrito</h1>
        <ActivitySetupCard
          activityType="quiz_escrito"
          title="Configurar Quiz Escrito"
          description="1 pergunta por vez — escreva sua resposta e receba correção automática pela IA."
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
        activityName="Quiz Escrito"
        materiaNome={materiaNome}
        nivel={nivel}
        pontuacaoModo={pontuacaoModo}
        totalItens={questions.length}
        totalAcertos={totalAcertos}
        pontuacaoTotal={pontuacaoTotal}
        encerramentoMotivo="concluido"
        reviewItems={reviewItems}
        onRetry={() => setPhase("setup")}
      />
    );
  }

  const current = questions[index];

  return (
    <div className="mx-auto max-w-2xl space-y-4">
      <div className="flex items-center justify-between text-sm">
        <div className="flex items-center gap-2">
          <Badge variant="outline">{materiaNome}</Badge>
          <Badge variant="secondary">{LEVEL_LABELS[nivel]}</Badge>
        </div>
        <span className="text-muted-foreground">
          Pergunta {index + 1} de {questions.length}
        </span>
      </div>

      <Progress value={((index + 1) / questions.length) * 100} />

      <Card>
        <CardHeader>
          <CardTitle className="text-lg leading-relaxed">
            {current.enunciado}
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <Textarea
            rows={5}
            disabled={Boolean(evaluation) || evaluating}
            placeholder="Escreva sua resposta completa aqui..."
            value={userAnswer}
            onChange={(e) => setUserAnswer(e.target.value)}
          />

          {evaluation && (
            <div className="rounded-lg border bg-muted/40 p-4 text-sm space-y-2">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2 font-semibold">
                  {evaluation.acertou ? (
                    <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                  ) : (
                    <XCircle className="h-4 w-4 text-destructive" />
                  )}
                  <span className="capitalize">{evaluation.veredito}</span>
                  <span>({evaluation.score_percentual}%)</span>
                </div>
                <Badge>+{lastPoints} pts</Badge>
              </div>
              <p className="text-muted-foreground">{evaluation.feedback}</p>
              {current.resposta_esperada && (
                <div className="rounded-md bg-background p-2.5 text-xs">
                  <strong>Resposta de referência:</strong>{" "}
                  {current.resposta_esperada}
                </div>
              )}
            </div>
          )}
        </CardContent>
        <CardFooter className="border-t pt-4">
          {!evaluation ? (
            <Button
              className="w-full"
              disabled={!userAnswer.trim() || evaluating}
              onClick={handleEvaluate}
            >
              {evaluating ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Send className="h-4 w-4" />
              )}
              {evaluating ? "Avaliando resposta..." : "Enviar Resposta"}
            </Button>
          ) : (
            <Button className="w-full" onClick={handleNext}>
              {index + 1 < questions.length
                ? "Próxima Pergunta"
                : "Ver Tela de Encerramento"}
              <ArrowRight className="h-4 w-4" />
            </Button>
          )}
        </CardFooter>
      </Card>
    </div>
  );
}
