import { useEffect, useRef, useState } from "react";
import { ArrowRight, CheckCircle2, Clock, XCircle } from "lucide-react";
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
  PontuacaoModo,
  Questao,
  QuizOpcao,
} from "@/types/database";

const OPCOES: QuizOpcao[] = ["a", "b", "c", "d", "e"];

export function QuizPage() {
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
  const [selected, setSelected] = useState<QuizOpcao | null>(null);
  const [confirmed, setConfirmed] = useState(false);
  const [lastPoints, setLastPoints] = useState(0);
  const [elapsedMs, setElapsedMs] = useState(0);
  const [answers, setAnswers] = useState<SessionAnswerInput[]>([]);
  const [reviewItems, setReviewItems] = useState<SummaryReviewItem[]>([]);
  const [loading, setLoading] = useState(false);

  const sessionStartRef = useRef<number>(0);
  const itemStartRef = useRef<number>(0);

  useEffect(() => {
    if (phase !== "running" || confirmed || pontuacaoModo !== "com_tempo") {
      return;
    }
    const timer = window.setInterval(() => {
      setElapsedMs(Date.now() - itemStartRef.current);
    }, 250);
    return () => window.clearInterval(timer);
  }, [phase, confirmed, pontuacaoModo, index]);

  const startSession = async () => {
    setLoading(true);
    try {
      let qQuery = supabase
        .from("questoes")
        .select("*")
        .eq("materia_id", materiaId)
        .eq("tipo", "multipla_escolha")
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
          "Nenhuma questão de Quiz (a–e) cadastrada para esta matéria e nível.",
        );
        return;
      }

      setMateriaNome((mat?.nome as string) ?? "");
      setQuestions(rawQuestions as Questao[]);
      setIndex(0);
      setSelected(null);
      setConfirmed(false);
      setAnswers([]);
      setReviewItems([]);
      sessionStartRef.current = Date.now();
      itemStartRef.current = Date.now();
      setElapsedMs(0);
      setPhase("running");
    } catch (err) {
      toast.error((err as Error).message);
    } finally {
      setLoading(false);
    }
  };

  const handleConfirm = () => {
    if (!selected) return;
    const current = questions[index];
    const spentMs = Date.now() - itemStartRef.current;
    const acertou = selected === current.gabarito_opcao;
    const pontos = calculateItemPoints({
      atividadeTipo: "quiz",
      nivel,
      modo: pontuacaoModo,
      acertou,
      tempoGastoMs: spentMs,
    });

    setLastPoints(pontos);
    setConfirmed(true);

    setAnswers((prev) => [
      ...prev,
      {
        item_ref_id: current.id,
        ordem: index,
        resposta_usuario: selected,
        acertou,
        tempo_gasto_ms: spentMs,
        pontos_ganhos: pontos,
      },
    ]);

    setReviewItems((prev) => [
      ...prev,
      {
        id: current.id,
        titulo: current.enunciado,
        acertou,
        pontos,
        detalhe: `Sua resposta: ${selected.toUpperCase()} | Gabarito: ${(current.gabarito_opcao ?? "").toUpperCase()}`,
      },
    ]);
  };

  const handleNext = async () => {
    if (index + 1 < questions.length) {
      setIndex(index + 1);
      setSelected(null);
      setConfirmed(false);
      itemStartRef.current = Date.now();
      setElapsedMs(0);
      return;
    }

    const totalAcertos = answers.filter((a) => a.acertou).length;
    const pontuacaoTotal = answers.reduce((acc, a) => acc + a.pontos_ganhos, 0);

    if (user) {
      try {
        await saveCompletedSession({
          user_id: user.id,
          materia_id: materiaId,
          tipo: "quiz",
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
        <h1 className="text-2xl font-bold tracking-tight">Quiz (a–e)</h1>
        <ActivitySetupCard
          activityType="quiz"
          title="Configurar Quiz"
          description="1 pergunta por vez com 5 opções (a, b, c, d, e) e pontuação por nível."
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
        activityName="Quiz"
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
  const livePotentialPoints = calculateItemPoints({
    atividadeTipo: "quiz",
    nivel,
    modo: pontuacaoModo,
    acertou: true,
    tempoGastoMs: elapsedMs,
  });

  return (
    <div className="mx-auto max-w-2xl space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
        <div className="flex items-center gap-2">
          <Badge variant="outline">{materiaNome}</Badge>
          <Badge variant="secondary">{LEVEL_LABELS[nivel]}</Badge>
        </div>
        <div className="flex items-center gap-3">
          {pontuacaoModo === "com_tempo" && (
            <Badge variant="outline" className="gap-1">
              <Clock className="h-3.5 w-3.5" />
              {Math.floor(elapsedMs / 1000)}s • Valendo {livePotentialPoints} pts
            </Badge>
          )}
          <span className="text-muted-foreground">
            Questão {index + 1} de {questions.length}
          </span>
        </div>
      </div>

      <Progress value={((index + 1) / questions.length) * 100} />

      <Card>
        <CardHeader>
          <CardTitle className="text-lg leading-relaxed">
            {current.enunciado}
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-2.5">
          {OPCOES.map((letra) => {
            const text = current.alternativas?.[letra] ?? "";
            const isSelected = selected === letra;
            const isCorrect = current.gabarito_opcao === letra;

            let style = "border hover:bg-accent";
            if (!confirmed && isSelected) {
              style = "border-primary bg-primary/10";
            } else if (confirmed && isCorrect) {
              style = "border-emerald-500 bg-emerald-500/10";
            } else if (confirmed && isSelected && !isCorrect) {
              style = "border-destructive bg-destructive/10";
            }

            return (
              <button
                key={letra}
                type="button"
                disabled={confirmed}
                onClick={() => setSelected(letra)}
                className={`flex w-full items-start gap-3 rounded-lg p-3 text-left text-sm transition-colors cursor-pointer disabled:cursor-default ${style}`}
              >
                <Badge
                  variant={isSelected ? "default" : "outline"}
                  className="mt-0.5 uppercase"
                >
                  {letra}
                </Badge>
                <span className="flex-1">{text}</span>
              </button>
            );
          })}

          {confirmed && (
            <div className="mt-4 rounded-lg border bg-muted/40 p-3 text-sm space-y-1">
              <div className="flex items-center gap-2 font-semibold">
                {selected === current.gabarito_opcao ? (
                  <>
                    <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                    <span className="text-emerald-600">
                      Resposta correta! (+{lastPoints} pts)
                    </span>
                  </>
                ) : (
                  <>
                    <XCircle className="h-4 w-4 text-destructive" />
                    <span className="text-destructive">
                      Incorreta. Gabarito:{" "}
                      {(current.gabarito_opcao ?? "").toUpperCase()}
                    </span>
                  </>
                )}
              </div>
              {current.explicacao && (
                <p className="text-xs text-muted-foreground">
                  {current.explicacao}
                </p>
              )}
            </div>
          )}
        </CardContent>
        <CardFooter className="border-t pt-4">
          {!confirmed ? (
            <Button
              className="w-full"
              disabled={!selected}
              onClick={handleConfirm}
            >
              Confirmar Resposta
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
