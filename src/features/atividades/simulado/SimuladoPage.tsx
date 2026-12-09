import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import {
  AlertTriangle,
  ChevronLeft,
  ChevronRight,
  Clock,
  Flag,
  Play,
} from "lucide-react";
import { useSearchParams } from "react-router-dom";
import { toast } from "sonner";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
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
import { NativeSelect } from "@/components/ui/native-select";
import { Progress } from "@/components/ui/progress";
import {
  ActivitySummaryScreen,
  type SummaryReviewItem,
} from "@/features/atividades/shared/ActivitySummaryScreen";
import {
  calculateItemPoints,
  getMaxPointsForLevel,
  LEVEL_LABELS,
} from "@/features/atividades/shared/scoring";
import { useAuth } from "@/features/auth/AuthContext";
import {
  saveCompletedSession,
  type SessionAnswerInput,
} from "@/lib/sessions";
import { supabase } from "@/lib/supabase";
import type {
  Assunto,
  AtividadeNivel,
  Concurso,
  Materia,
  Questao,
  QuizOpcao,
  SessaoEncerramentoMotivo,
} from "@/types/database";

const OPCOES: QuizOpcao[] = ["a", "b", "c", "d", "e"];
const NIVEIS: AtividadeNivel[] = [
  "iniciante",
  "intermediario",
  "avancado",
  "especialista",
];

function formatTimer(seconds: number): string {
  const mins = Math.floor(seconds / 60);
  const secs = seconds % 60;
  return `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
}

export function SimuladoPage() {
  const [searchParams] = useSearchParams();
  const { user } = useAuth();

  const initialMateria = searchParams.get("materia");
  const [concursoId, setConcursoId] = useState("");
  const [materiaSearch, setMateriaSearch] = useState("");
  const [selectedMateriaIds, setSelectedMateriaIds] = useState<string[]>(
    initialMateria ? [initialMateria] : [],
  );
  const [nivel, setNivel] = useState<AtividadeNivel>("iniciante");
  const [qtdPerguntas, setQtdPerguntas] = useState(10);
  const [tempoMinutos, setTempoMinutos] = useState(15);

  const [phase, setPhase] = useState<"setup" | "running" | "summary">("setup");
  const [questions, setQuestions] = useState<Questao[]>([]);
  const [index, setIndex] = useState(0);
  const [selectedMap, setSelectedMap] = useState<Record<string, QuizOpcao>>({});
  const [secondsLeft, setSecondsLeft] = useState(0);
  const [loading, setLoading] = useState(false);

  // Summary state
  const [encerramentoMotivo, setEncerramentoMotivo] =
    useState<SessaoEncerramentoMotivo>("concluido");
  const [summaryStats, setSummaryStats] = useState<{
    totalAcertos: number;
    pontuacaoTotal: number;
    reviewItems: SummaryReviewItem[];
  }>({ totalAcertos: 0, pontuacaoTotal: 0, reviewItems: [] });

  const finishedRef = useRef(false);
  const sessionStartRef = useRef(0);
  const selectedMapRef = useRef<Record<string, QuizOpcao>>({});
  selectedMapRef.current = selectedMap;

  const { data: concursos = [] } = useQuery({
    queryKey: ["concursos"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("concursos")
        .select("id, titulo")
        .order("titulo");
      if (error) throw error;
      return data as Pick<Concurso, "id" | "titulo">[];
    },
  });

  const { data: materias = [] } = useQuery({
    queryKey: ["materias"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("materias")
        .select("*")
        .order("nome");
      if (error) throw error;
      return data as Materia[];
    },
  });

  const { data: quizAvailability = [] } = useQuery({
    queryKey: ["activity-availability", "simulado"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("questoes")
        .select("materia_id, nivel")
        .eq("tipo", "multipla_escolha");
      if (error) throw error;
      return (data ?? []) as Array<{
        materia_id: string;
        nivel: AtividadeNivel;
      }>;
    },
  });

  const simuladoCounts = useMemo(() => {
    const byMateria = new Map<string, number>();
    const byMateriaLevel = new Map<string, number>();
    for (const row of quizAvailability) {
      byMateria.set(row.materia_id, (byMateria.get(row.materia_id) ?? 0) + 1);
      const key = `${row.materia_id}:${row.nivel}`;
      byMateriaLevel.set(key, (byMateriaLevel.get(key) ?? 0) + 1);
    }
    return { byMateria, byMateriaLevel };
  }, [quizAvailability]);

  const levelCountsForSelected = useMemo(() => {
    const map = new Map<AtividadeNivel, number>();
    for (const n of NIVEIS) {
      let total = 0;
      for (const mId of selectedMateriaIds) {
        total += simuladoCounts.byMateriaLevel.get(`${mId}:${n}`) ?? 0;
      }
      map.set(n, total);
    }
    return map;
  }, [selectedMateriaIds, simuladoCounts.byMateriaLevel]);

  useEffect(() => {
    if (selectedMateriaIds.length === 0) return;
    if ((levelCountsForSelected.get(nivel) ?? 0) > 0) return;
    const firstAvailable = NIVEIS.find(
      (n) => (levelCountsForSelected.get(n) ?? 0) > 0,
    );
    if (firstAvailable && firstAvailable !== nivel) {
      setNivel(firstAvailable);
    }
  }, [selectedMateriaIds, levelCountsForSelected, nivel]);

  const filteredMaterias = useMemo(() => {
    const q = materiaSearch
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .toLowerCase()
      .trim();
    if (!q) return materias;
    return materias.filter((m) =>
      m.nome
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "")
        .toLowerCase()
        .includes(q),
    );
  }, [materias, materiaSearch]);

  const { data: assuntosDasSelecionadas = [] } = useQuery({
    queryKey: ["assuntos-simulado", selectedMateriaIds],
    enabled: selectedMateriaIds.length > 0,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("assuntos")
        .select("id, materia_id, titulo")
        .in("materia_id", selectedMateriaIds);
      if (error) throw error;
      return data as Pick<Assunto, "id" | "materia_id" | "titulo">[];
    },
  });

  const materiaMap = useMemo(
    () => new Map(materias.map((m) => [m.id, m.nome])),
    [materias],
  );

  // Ao selecionar um concurso, pré-seleciona automaticamente as matérias vinculadas a ele
  const handleConcursoChange = async (nextConcursoId: string) => {
    setConcursoId(nextConcursoId);
    if (!nextConcursoId) return;

    const linkedIds = new Set(
      materias
        .filter((m) => m.concurso_id === nextConcursoId)
        .map((m) => m.id),
    );

    // Também verifica conteúdos programáticos do concurso cujos títulos batem com matérias existentes
    const { data: conteudos } = await supabase
      .from("conteudos_programaticos")
      .select("titulo, materia_id")
      .eq("concurso_id", nextConcursoId);

    if (conteudos) {
      const lowerNames = new Map(
        materias.map((m) => [m.nome.trim().toLowerCase(), m.id]),
      );
      for (const c of conteudos) {
        if (c.materia_id) linkedIds.add(c.materia_id as string);
        const byName = lowerNames.get(
          String(c.titulo ?? "")
            .trim()
            .toLowerCase(),
        );
        if (byName) linkedIds.add(byName);
      }
    }

    const ids = Array.from(linkedIds);
    if (ids.length > 0) {
      setSelectedMateriaIds(ids);
      toast.success(
        `${ids.length} matéria(s) do concurso selecionada(s) automaticamente!`,
      );
    } else {
      toast.info(
        "Nenhuma matéria vinculada a este concurso ainda. Selecione as matérias abaixo ou converta os conteúdos do concurso em Matérias.",
      );
    }
  };

  const toggleMateria = (id: string) => {
    setSelectedMateriaIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id],
    );
  };

  const selectedLabel = useMemo(() => {
    if (concursoId) {
      const c = concursos.find((item) => item.id === concursoId);
      if (c) {
        return `${c.titulo} (${selectedMateriaIds.length} matéria(s))`;
      }
    }
    if (selectedMateriaIds.length === 1) {
      return materiaMap.get(selectedMateriaIds[0]!) ?? "Simulado";
    }
    return `${selectedMateriaIds.length} matérias selecionadas`;
  }, [concursoId, concursos, materiaMap, selectedMateriaIds]);

  const finalizeSimulado = useCallback(
    async (motivo: SessaoEncerramentoMotivo) => {
      if (finishedRef.current) return;
      finishedRef.current = true;

      const currentSelections = selectedMapRef.current;
      const answerRows: SessionAnswerInput[] = [];
      const reviews: SummaryReviewItem[] = [];
      let totalAcertos = 0;
      let pontuacaoTotal = 0;

      questions.forEach((q, idx) => {
        const chosen = currentSelections[q.id] ?? null;
        const acertou = Boolean(chosen && chosen === q.gabarito_opcao);
        // Regra Spec 03: Simulado usa pontuação sem tempo (valor fixo por questão)
        const pontos = calculateItemPoints({
          atividadeTipo: "simulado",
          nivel,
          modo: "sem_tempo",
          acertou,
        });

        if (acertou) totalAcertos += 1;
        pontuacaoTotal += pontos;

        answerRows.push({
          item_ref_id: q.id,
          ordem: idx,
          resposta_usuario: chosen,
          acertou,
          pontos_ganhos: pontos,
        });

        reviews.push({
          id: q.id,
          titulo: `[${materiaMap.get(q.materia_id) ?? "Matéria"}] ${q.enunciado}`,
          acertou,
          pontos,
          detalhe: `Marcada: ${chosen ? chosen.toUpperCase() : "Em branco"} | Gabarito: ${(q.gabarito_opcao ?? "").toUpperCase()}`,
        });
      });

      setEncerramentoMotivo(motivo);
      setSummaryStats({ totalAcertos, pontuacaoTotal, reviewItems: reviews });
      setPhase("summary");

      const primaryMateriaId = selectedMateriaIds[0];
      if (user && primaryMateriaId) {
        try {
          await saveCompletedSession({
            user_id: user.id,
            materia_id: primaryMateriaId,
            tipo: "simulado",
            nivel,
            pontuacao_modo: "sem_tempo",
            config: {
              concursoId: concursoId || null,
              materiaIds: selectedMateriaIds,
              totalQuestions: questions.length,
              durationMinutes: tempoMinutos,
            },
            total_itens: questions.length,
            itens_respondidos: Object.keys(currentSelections).length,
            total_acertos: totalAcertos,
            pontuacao_total: pontuacaoTotal,
            duracao_segundos: (Date.now() - sessionStartRef.current) / 1000,
            encerramento_motivo: motivo,
            answers: answerRows,
          });
        } catch (err) {
          toast.error((err as Error).message);
        }
      }
    },
    [
      concursoId,
      materiaMap,
      nivel,
      questions,
      selectedMateriaIds,
      tempoMinutos,
      user,
    ],
  );

  // Cronômetro fixo do simulado
  useEffect(() => {
    if (phase !== "running") return;
    const timer = window.setInterval(() => {
      setSecondsLeft((prev) => {
        if (prev <= 1) {
          window.clearInterval(timer);
          void finalizeSimulado("tempo_esgotado");
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(timer);
  }, [phase, finalizeSimulado]);

  // Regra crítica anti-saída: sair da aba ou janela encerra o simulado e mostra resultado
  useEffect(() => {
    if (phase !== "running") return;

    const handleVisibilityChange = () => {
      if (document.hidden) {
        void finalizeSimulado("saida_janela");
      }
    };

    const handleWindowBlur = () => {
      void finalizeSimulado("saida_janela");
    };

    document.addEventListener("visibilitychange", handleVisibilityChange);
    window.addEventListener("blur", handleWindowBlur);

    return () => {
      document.removeEventListener("visibilitychange", handleVisibilityChange);
      window.removeEventListener("blur", handleWindowBlur);
    };
  }, [phase, finalizeSimulado]);

  const startSimulado = async () => {
    if (selectedMateriaIds.length === 0) {
      toast.error("Selecione ao menos uma matéria (ou um concurso) para iniciar.");
      return;
    }

    setLoading(true);
    try {
      const { data: rawQuestions, error } = await supabase
        .from("questoes")
        .select("*")
        .in("materia_id", selectedMateriaIds)
        .eq("tipo", "multipla_escolha")
        .eq("nivel", nivel);

      if (error) throw error;
      if (!rawQuestions || rawQuestions.length === 0) {
        toast.error(
          "Nenhuma questão de múltipla escolha (a–e) disponível para as matérias e nível selecionados.",
        );
        return;
      }

      const shuffled = [...(rawQuestions as Questao[])].sort(
        () => Math.random() - 0.5,
      );
      const selectedQuestions = shuffled.slice(
        0,
        Math.min(qtdPerguntas, shuffled.length),
      );

      finishedRef.current = false;
      setQuestions(selectedQuestions);
      setIndex(0);
      setSelectedMap({});
      setSecondsLeft(Math.max(1, tempoMinutos) * 60);
      sessionStartRef.current = Date.now();
      setPhase("running");
    } catch (err) {
      toast.error((err as Error).message);
    } finally {
      setLoading(false);
    }
  };

  if (phase === "setup") {
    return (
      <div className="space-y-4">
        <h1 className="text-2xl font-bold tracking-tight">Simulado</h1>
        <Card className="max-w-3xl">
          <CardHeader>
            <CardTitle>Configurar Simulado</CardTitle>
            <CardDescription>
              Selecione um concurso ou escolha manualmente um conjunto de
              matérias, defina o nível, quantidade de perguntas e tempo fixo.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-5">
            {/* Seleção de Concurso */}
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="sim-concurso">
                  Selecionar Concurso (opcional)
                </Label>
                <NativeSelect
                  id="sim-concurso"
                  value={concursoId}
                  onChange={(e) => void handleConcursoChange(e.target.value)}
                >
                  <option value="">Seleção manual de matérias</option>
                  {concursos.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.titulo}
                    </option>
                  ))}
                </NativeSelect>
              </div>

              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <Label htmlFor="sim-nivel">Nível *</Label>
                  <Badge variant="secondary">
                    {getMaxPointsForLevel(nivel)} pts/acerto (fixo)
                  </Badge>
                </div>
                <NativeSelect
                  id="sim-nivel"
                  value={nivel}
                  disabled={selectedMateriaIds.length === 0}
                  onChange={(e) => setNivel(e.target.value as AtividadeNivel)}
                >
                  {NIVEIS.map((n) => {
                    const lvlCount = levelCountsForSelected.get(n) ?? 0;
                    const disabled =
                      selectedMateriaIds.length > 0 && lvlCount === 0;
                    return (
                      <option key={n} value={n} disabled={disabled}>
                        {LEVEL_LABELS[n]} ({getMaxPointsForLevel(n)} pts)
                        {selectedMateriaIds.length > 0 ? ` — ${lvlCount}` : ""}
                      </option>
                    );
                  })}
                </NativeSelect>
              </div>
            </div>

            {/* Conjunto de Matérias (multi-seleção) */}
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <Label>
                  Conjunto de Matérias * ({selectedMateriaIds.length}{" "}
                  selecionada(s))
                </Label>
                <div className="flex gap-2 text-xs">
                  <button
                    type="button"
                    onClick={() =>
                      setSelectedMateriaIds(
                        materias
                          .filter(
                            (m) => (simuladoCounts.byMateria.get(m.id) ?? 0) > 0,
                          )
                          .map((m) => m.id),
                      )
                    }
                    className="text-primary hover:underline cursor-pointer"
                  >
                    Selecionar disponíveis
                  </button>
                  <button
                    type="button"
                    onClick={() => setSelectedMateriaIds([])}
                    className="text-muted-foreground hover:underline cursor-pointer"
                  >
                    Limpar
                  </button>
                </div>
              </div>

              {materias.length > 0 && (
                <Input
                  placeholder="Pesquisar matéria..."
                  value={materiaSearch}
                  onChange={(e) => setMateriaSearch(e.target.value)}
                  className="h-8 text-sm"
                />
              )}

              {materias.length === 0 ? (
                <p className="rounded-lg border border-dashed p-4 text-xs text-muted-foreground">
                  Nenhuma matéria cadastrada ainda. Crie matérias no módulo de
                  Estudo.
                </p>
              ) : (
                <div className="flex flex-wrap gap-2">
                  {filteredMaterias.map((m) => {
                    const count = simuladoCounts.byMateria.get(m.id) ?? 0;
                    const disabled = count === 0;
                    const checked = !disabled && selectedMateriaIds.includes(m.id);
                    return (
                      <button
                        key={m.id}
                        type="button"
                        disabled={disabled}
                        onClick={() => toggleMateria(m.id)}
                        className={`flex items-center gap-2 rounded-lg border px-3 py-1.5 text-sm transition-colors ${
                          disabled
                            ? "cursor-not-allowed opacity-45"
                            : checked
                              ? "border-primary bg-primary/15 font-medium text-foreground cursor-pointer"
                              : "text-muted-foreground hover:bg-accent cursor-pointer"
                        }`}
                      >
                        <span
                          className="h-2.5 w-2.5 rounded-full"
                          style={{ backgroundColor: m.cor }}
                        />
                        <span>{m.nome}</span>
                        <span className="text-xs text-muted-foreground">
                          ({count})
                        </span>
                      </button>
                    );
                  })}
                </div>
              )}

              {assuntosDasSelecionadas.length > 0 && (
                <div className="rounded-lg border bg-muted/30 p-2.5 text-xs text-muted-foreground">
                  <strong>
                    Assuntos incluídos ({assuntosDasSelecionadas.length}):
                  </strong>{" "}
                  {assuntosDasSelecionadas
                    .slice(0, 8)
                    .map((a) => a.titulo)
                    .join(" • ")}
                  {assuntosDasSelecionadas.length > 8 &&
                    ` • +${assuntosDasSelecionadas.length - 8} assunto(s)`}
                </div>
              )}
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="sim-qtd">Quantidade de perguntas</Label>
                <Input
                  id="sim-qtd"
                  type="number"
                  min={1}
                  max={100}
                  value={qtdPerguntas}
                  onChange={(e) =>
                    setQtdPerguntas(Math.max(1, Number(e.target.value) || 1))
                  }
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="sim-tempo">Tempo fixo (minutos)</Label>
                <Input
                  id="sim-tempo"
                  type="number"
                  min={1}
                  max={240}
                  value={tempoMinutos}
                  onChange={(e) =>
                    setTempoMinutos(Math.max(1, Number(e.target.value) || 1))
                  }
                />
              </div>
            </div>

            <Alert variant="warning">
              <AlertTriangle className="h-4 w-4" />
              <AlertTitle>Regra de Foco do Simulado</AlertTitle>
              <AlertDescription>
                Se você sair desta aba ou janela durante o simulado, a prova
                será encerrada imediatamente e o resultado atual será exibido. A
                pontuação é fixa por acerto conforme o nível (sem tempo).
              </AlertDescription>
            </Alert>

            <Button
              type="button"
              className="w-full"
              disabled={selectedMateriaIds.length === 0 || loading}
              onClick={startSimulado}
            >
              <Play className="h-4 w-4" />
              Iniciar Simulado
            </Button>
          </CardContent>
        </Card>
      </div>
    );
  }

  if (phase === "summary") {
    return (
      <ActivitySummaryScreen
        activityName="Simulado"
        materiaNome={selectedLabel}
        nivel={nivel}
        pontuacaoModo="sem_tempo"
        totalItens={questions.length}
        totalAcertos={summaryStats.totalAcertos}
        pontuacaoTotal={summaryStats.pontuacaoTotal}
        encerramentoMotivo={encerramentoMotivo}
        reviewItems={summaryStats.reviewItems}
        onRetry={() => setPhase("setup")}
      />
    );
  }

  const current = questions[index];
  const answeredCount = Object.keys(selectedMap).length;

  return (
    <div className="mx-auto max-w-3xl space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border bg-card p-3">
        <div className="flex flex-wrap items-center gap-2">
          <Badge variant="outline">
            {materiaMap.get(current.materia_id) ?? selectedLabel}
          </Badge>
          <Badge variant="secondary">{LEVEL_LABELS[nivel]}</Badge>
          <span className="text-xs text-muted-foreground">
            Respondidas: {answeredCount}/{questions.length}
          </span>
        </div>

        <div className="flex items-center gap-2">
          <Badge
            variant={secondsLeft <= 60 ? "destructive" : "default"}
            className="gap-1.5 px-3 py-1 text-sm"
          >
            <Clock className="h-4 w-4" />
            {formatTimer(secondsLeft)}
          </Badge>
          <Button
            size="sm"
            variant="outline"
            onClick={() => void finalizeSimulado("concluido")}
          >
            <Flag className="h-3.5 w-3.5" />
            Finalizar
          </Button>
        </div>
      </div>

      <Progress value={((index + 1) / questions.length) * 100} />

      <Card>
        <CardHeader>
          <span className="text-xs font-medium text-muted-foreground">
            Questão {index + 1} de {questions.length}
          </span>
          <CardTitle className="text-lg leading-relaxed">
            {current.enunciado}
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-2.5">
          {OPCOES.map((letra) => {
            const text = current.alternativas?.[letra] ?? "";
            const isSelected = selectedMap[current.id] === letra;
            return (
              <button
                key={letra}
                type="button"
                onClick={() =>
                  setSelectedMap((prev) => ({ ...prev, [current.id]: letra }))
                }
                className={`flex w-full items-start gap-3 rounded-lg border p-3 text-left text-sm transition-colors cursor-pointer ${
                  isSelected
                    ? "border-primary bg-primary/10"
                    : "hover:bg-accent"
                }`}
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
        </CardContent>
        <CardFooter className="flex justify-between border-t pt-4">
          <Button
            variant="outline"
            disabled={index === 0}
            onClick={() => setIndex((i) => Math.max(0, i - 1))}
          >
            <ChevronLeft className="h-4 w-4" />
            Anterior
          </Button>

          {index + 1 < questions.length ? (
            <Button onClick={() => setIndex((i) => i + 1)}>
              Próxima
              <ChevronRight className="h-4 w-4" />
            </Button>
          ) : (
            <Button onClick={() => void finalizeSimulado("concluido")}>
              Entregar Simulado
            </Button>
          )}
        </CardFooter>
      </Card>
    </div>
  );
}
