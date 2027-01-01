import { useEffect, useMemo, useState, type FormEvent } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  ArrowLeft,
  BookOpen,
  ChevronDown,
  ChevronRight,
  FileUp,
  ListPlus,
  Loader2,
  Pencil,
  Play,
  Plus,
  Save,
  SlidersHorizontal,
  Sparkles,
  Trash2,
} from "lucide-react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { toast } from "sonner";
import { ActivityIcon } from "@/components/ui/activity-icons";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { NativeSelect } from "@/components/ui/native-select";
import { StudyMarkdown } from "@/components/ui/study-markdown";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";
import { Tooltip } from "@/components/ui/tooltip";
import { LEVEL_LABELS } from "@/features/atividades/shared/scoring";
import { useAuth } from "@/features/auth/AuthContext";
import { EditMateriaModal } from "@/features/estudo/EditMateriaModal";
import { ImportPdfQuestionsModal } from "@/features/estudo/ImportPdfQuestionsModal";
import { parseAssuntosFromText } from "@/features/estudo/parseAssuntosList";
import {
  generateActivityContent,
  type GeneratedFlashcard,
  type GeneratedFlipcard,
  type GeneratedQuiz,
  type GeneratedQuizEscrito,
} from "@/lib/edgeFunctions";
import {
  buildAssuntoSlugMap,
  buildMateriaSlugMap,
  resolveItemBySlugOrId,
} from "@/lib/slug";
import { supabase } from "@/lib/supabase";
import {
  ALL_ATIVIDADE_TIPOS,
  type Assunto,
  type AtividadeNivel,
  type Concurso,
  type Flashcard,
  type Flipcard,
  type Materia,
  type Profile,
  type Questao,
  type QuizOpcao,
} from "@/types/database";

const NIVEIS: AtividadeNivel[] = [
  "iniciante",
  "intermediario",
  "avancado",
  "especialista",
];

type AssuntoAtividadeTipo = "flashcard" | "flipcard" | "quiz" | "quiz_escrito";

const ASSUNTO_ATIVIDADES: Array<{
  tipo: AssuntoAtividadeTipo;
  label: string;
  routeSlug: string;
}> = [
  { tipo: "flashcard", label: "Flashcard", routeSlug: "flashcards" },
  { tipo: "flipcard", label: "Flipcard", routeSlug: "flipcards" },
  { tipo: "quiz", label: "Quiz", routeSlug: "quiz" },
  { tipo: "quiz_escrito", label: "Quiz Escrito", routeSlug: "quiz-escrito" },
];

export function MateriaDetailPage() {
  const { materiaSlug } = useParams<{ materiaSlug?: string }>();
  const navigate = useNavigate();
  const { user } = useAuth();
  const queryClient = useQueryClient();

  // Assunto form (individual + lista de texto)
  const [assuntoTitulo, setAssuntoTitulo] = useState("");
  const [assuntoDesc, setAssuntoDesc] = useState("");
  const [assuntosListaText, setAssuntosListaText] = useState("");

  // Modais: Adicionar Assuntos + Editar Matéria + Config IA + Importar PDF
  const [addAssuntoModalOpen, setAddAssuntoModalOpen] = useState(false);
  const [editMateriaModalOpen, setEditMateriaModalOpen] = useState(false);
  const [aiConfigModalOpen, setAiConfigModalOpen] = useState(false);
  const [pdfModalOpen, setPdfModalOpen] = useState(false);
  const [expandedAssuntos, setExpandedAssuntos] = useState<
    Record<string, boolean>
  >({});

  const toggleAssuntoActivities = (assuntoId: string) => {
    setExpandedAssuntos((prev) => ({ ...prev, [assuntoId]: !prev[assuntoId] }));
  };

  // IA generator config (quantidade + nível)
  const [aiNivel, setAiNivel] = useState<AtividadeNivel>("intermediario");
  const [aiQuantidade, setAiQuantidade] = useState(5);
  const [aiLoading, setAiLoading] = useState<string | null>(null);

  // Flashcard create form
  const [fcAssuntoId, setFcAssuntoId] = useState("");
  const [fcNivel, setFcNivel] = useState<AtividadeNivel>("iniciante");
  const [fcTopicosText, setFcTopicosText] = useState("");

  // Flipcard create form
  const [flAssuntoId, setFlAssuntoId] = useState("");
  const [flNivel, setFlNivel] = useState<AtividadeNivel>("iniciante");
  const [flPergunta, setFlPergunta] = useState("");
  const [flResposta, setFlResposta] = useState("");

  // Questão create form
  const [qTipo, setQTipo] = useState<"multipla_escolha" | "escrita">(
    "multipla_escolha",
  );
  const [qAssuntoId, setQAssuntoId] = useState("");
  const [qNivel, setQNivel] = useState<AtividadeNivel>("iniciante");
  const [qEnunciado, setQEnunciado] = useState("");
  const [qAlt, setQAlt] = useState({ a: "", b: "", c: "", d: "", e: "" });
  const [qGabarito, setQGabarito] = useState<QuizOpcao>("a");
  const [qRespostaEsperada, setQRespostaEsperada] = useState("");
  const [qExplicacao, setQExplicacao] = useState("");

  // Edit modals state
  const [editingFlashcard, setEditingFlashcard] = useState<Flashcard | null>(
    null,
  );
  const [editFcAssuntoId, setEditFcAssuntoId] = useState("");
  const [editFcNivel, setEditFcNivel] = useState<AtividadeNivel>("iniciante");
  const [editFcTopicos, setEditFcTopicos] = useState("");

  const [editingFlipcard, setEditingFlipcard] = useState<Flipcard | null>(null);
  const [editFlAssuntoId, setEditFlAssuntoId] = useState("");
  const [editFlNivel, setEditFlNivel] = useState<AtividadeNivel>("iniciante");
  const [editFlPergunta, setEditFlPergunta] = useState("");
  const [editFlResposta, setEditFlResposta] = useState("");

  const [editingQuestao, setEditingQuestao] = useState<Questao | null>(null);
  const [editQAssuntoId, setEditQAssuntoId] = useState("");
  const [editQNivel, setEditQNivel] = useState<AtividadeNivel>("iniciante");
  const [editQEnunciado, setEditQEnunciado] = useState("");
  const [editQAlt, setEditQAlt] = useState({
    a: "",
    b: "",
    c: "",
    d: "",
    e: "",
  });
  const [editQGabarito, setEditQGabarito] = useState<QuizOpcao>("a");
  const [editQRespostaEsperada, setEditQRespostaEsperada] = useState("");
  const [editQExplicacao, setEditQExplicacao] = useState("");

  const parsedAssuntosPreview = useMemo(() => {
    const groups = parseAssuntosFromText(assuntosListaText);
    return groups.flatMap((g) => g.assuntos);
  }, [assuntosListaText]);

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

  const enabledActivities =
    profile?.enabled_activities && profile.enabled_activities.length > 0
      ? profile.enabled_activities
      : ALL_ATIVIDADE_TIPOS;

  const visibleAssuntoAtividades = useMemo(
    () =>
      ASSUNTO_ATIVIDADES.filter((a) => enabledActivities.includes(a.tipo)),
    [enabledActivities],
  );

  const { data: allMaterias = [], isLoading: loadingMaterias } = useQuery({
    queryKey: ["materias"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("materias")
        .select("*")
        .order("created_at", { ascending: false });
      if (error) throw error;
      return data as Materia[];
    },
  });

  const { data: concursos = [] } = useQuery({
    queryKey: ["concursos-options"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("concursos")
        .select("id, titulo")
        .order("titulo");
      if (error) throw error;
      return data as Pick<Concurso, "id" | "titulo">[];
    },
  });

  const resolvedMateria = useMemo(
    () =>
      resolveItemBySlugOrId(allMaterias, materiaSlug, (m) => m.nome, {
        fallbackPrefix: "materia",
      }),
    [allMaterias, materiaSlug],
  );

  const materia = resolvedMateria.item;
  const materiaId = materia?.id;

  useEffect(() => {
    if (resolvedMateria.matchedById && resolvedMateria.slug) {
      navigate(`/estudo/${resolvedMateria.slug}`, { replace: true });
    }
  }, [resolvedMateria.matchedById, resolvedMateria.slug, navigate]);

  const { data: assuntos = [] } = useQuery({
    queryKey: ["assuntos", materiaId],
    enabled: Boolean(materiaId),
    queryFn: async () => {
      const { data, error } = await supabase
        .from("assuntos")
        .select("*")
        .eq("materia_id", materiaId!)
        .order("ordem", { ascending: true });
      if (error) throw error;
      return data as Assunto[];
    },
  });

  const { data: flashcards = [] } = useQuery({
    queryKey: ["flashcards", materiaId],
    enabled: Boolean(materiaId),
    queryFn: async () => {
      const { data, error } = await supabase
        .from("flashcards")
        .select("*")
        .eq("materia_id", materiaId!)
        .order("created_at", { ascending: false });
      if (error) throw error;
      return data as Flashcard[];
    },
  });

  const { data: flipcards = [] } = useQuery({
    queryKey: ["flipcards", materiaId],
    enabled: Boolean(materiaId),
    queryFn: async () => {
      const { data, error } = await supabase
        .from("flipcards")
        .select("*")
        .eq("materia_id", materiaId!)
        .order("created_at", { ascending: false });
      if (error) throw error;
      return data as Flipcard[];
    },
  });

  const { data: questoes = [] } = useQuery({
    queryKey: ["questoes", materiaId],
    enabled: Boolean(materiaId),
    queryFn: async () => {
      const { data, error } = await supabase
        .from("questoes")
        .select("*")
        .eq("materia_id", materiaId!)
        .order("created_at", { ascending: false });
      if (error) throw error;
      return data as Questao[];
    },
  });

  // Mapa de contagens: `${assuntoId}:${tipo}:${nivel}` -> number
  const itemCountsMap = useMemo(() => {
    const map = new Map<string, number>();
    const inc = (assuntoId: string | null, tipo: AssuntoAtividadeTipo, nivel: AtividadeNivel) => {
      if (!assuntoId) return;
      const key = `${assuntoId}:${tipo}:${nivel}`;
      map.set(key, (map.get(key) ?? 0) + 1);
    };
    for (const fc of flashcards) inc(fc.assunto_id, "flashcard", fc.nivel);
    for (const fl of flipcards) inc(fl.assunto_id, "flipcard", fl.nivel);
    for (const q of questoes) {
      inc(
        q.assunto_id,
        q.tipo === "multipla_escolha" ? "quiz" : "quiz_escrito",
        q.nivel,
      );
    }
    return map;
  }, [flashcards, flipcards, questoes]);

  const createAssunto = useMutation({
    mutationFn: async () => {
      if (!user || !materiaId) return;
      const { error } = await supabase.from("assuntos").insert({
        user_id: user.id,
        materia_id: materiaId,
        titulo: assuntoTitulo.trim(),
        descricao: assuntoDesc.trim(),
        ordem: assuntos.length,
      });
      if (error) throw error;
    },
    onSuccess: () => {
      setAssuntoTitulo("");
      setAssuntoDesc("");
      setAddAssuntoModalOpen(false);
      queryClient.invalidateQueries({ queryKey: ["assuntos", materiaId] });
      queryClient.invalidateQueries({ queryKey: ["estudo-counts"] });
      toast.success("Assunto adicionado!");
    },
    onError: (err) => toast.error((err as Error).message),
  });

  const importAssuntosLista = useMutation({
    mutationFn: async () => {
      if (!user || !materiaId) return;
      if (parsedAssuntosPreview.length === 0) {
        throw new Error("Nenhum assunto encontrado no texto.");
      }
      const rows = parsedAssuntosPreview.map((item, idx) => ({
        user_id: user.id,
        materia_id: materiaId,
        titulo: item.titulo,
        descricao: item.descricao,
        ordem: assuntos.length + idx,
      }));
      const { error } = await supabase.from("assuntos").insert(rows);
      if (error) throw error;
      return rows.length;
    },
    onSuccess: (count) => {
      setAssuntosListaText("");
      setAddAssuntoModalOpen(false);
      queryClient.invalidateQueries({ queryKey: ["assuntos", materiaId] });
      queryClient.invalidateQueries({ queryKey: ["estudo-counts"] });
      toast.success(`${count} assunto(s) importado(s) com sucesso!`);
    },
    onError: (err) => toast.error((err as Error).message),
  });

  const createFlashcard = useMutation({
    mutationFn: async () => {
      if (!user || !materiaId || !fcAssuntoId) {
        throw new Error("Selecione um assunto para o flashcard.");
      }
      const topicos = fcTopicosText
        .split("\n")
        .map((t) => t.trim())
        .filter(Boolean);
      if (topicos.length === 0) {
        throw new Error(
          "Informe ao menos um tópico curto (uma linha por tópico).",
        );
      }
      const { error } = await supabase.from("flashcards").insert({
        user_id: user.id,
        materia_id: materiaId,
        assunto_id: fcAssuntoId,
        nivel: fcNivel,
        topicos,
      });
      if (error) throw error;
    },
    onSuccess: () => {
      setFcTopicosText("");
      queryClient.invalidateQueries({ queryKey: ["flashcards", materiaId] });
      queryClient.invalidateQueries({ queryKey: ["estudo-counts"] });
      toast.success("Flashcard criado!");
    },
    onError: (err) => toast.error((err as Error).message),
  });

  const updateFlashcard = useMutation({
    mutationFn: async () => {
      if (!editingFlashcard) return;
      const topicos = editFcTopicos
        .split("\n")
        .map((t) => t.trim())
        .filter(Boolean);
      if (topicos.length === 0) {
        throw new Error("Informe ao menos um tópico.");
      }
      const { error } = await supabase
        .from("flashcards")
        .update({
          assunto_id: editFcAssuntoId,
          nivel: editFcNivel,
          topicos,
        })
        .eq("id", editingFlashcard.id);
      if (error) throw error;
    },
    onSuccess: () => {
      setEditingFlashcard(null);
      queryClient.invalidateQueries({ queryKey: ["flashcards", materiaId] });
      toast.success("Flashcard atualizado!");
    },
    onError: (err) => toast.error((err as Error).message),
  });

  const createFlipcard = useMutation({
    mutationFn: async () => {
      if (!user || !materiaId) return;
      const { error } = await supabase.from("flipcards").insert({
        user_id: user.id,
        materia_id: materiaId,
        assunto_id: flAssuntoId || null,
        nivel: flNivel,
        pergunta: flPergunta.trim(),
        resposta: flResposta.trim(),
      });
      if (error) throw error;
    },
    onSuccess: () => {
      setFlPergunta("");
      setFlResposta("");
      queryClient.invalidateQueries({ queryKey: ["flipcards", materiaId] });
      queryClient.invalidateQueries({ queryKey: ["estudo-counts"] });
      toast.success("Flipcard criado!");
    },
    onError: (err) => toast.error((err as Error).message),
  });

  const updateFlipcard = useMutation({
    mutationFn: async () => {
      if (!editingFlipcard) return;
      const { error } = await supabase
        .from("flipcards")
        .update({
          assunto_id: editFlAssuntoId || null,
          nivel: editFlNivel,
          pergunta: editFlPergunta.trim(),
          resposta: editFlResposta.trim(),
        })
        .eq("id", editingFlipcard.id);
      if (error) throw error;
    },
    onSuccess: () => {
      setEditingFlipcard(null);
      queryClient.invalidateQueries({ queryKey: ["flipcards", materiaId] });
      toast.success("Flipcard atualizado!");
    },
    onError: (err) => toast.error((err as Error).message),
  });

  const createQuestao = useMutation({
    mutationFn: async () => {
      if (!user || !materiaId) return;
      const payload: Omit<Questao, "id" | "created_at" | "updated_at"> = {
        user_id: user.id,
        materia_id: materiaId,
        assunto_id: qAssuntoId || null,
        tipo: qTipo,
        nivel: qNivel,
        enunciado: qEnunciado.trim(),
        alternativas: qTipo === "multipla_escolha" ? qAlt : null,
        gabarito_opcao: qTipo === "multipla_escolha" ? qGabarito : null,
        resposta_esperada:
          qTipo === "escrita" ? qRespostaEsperada.trim() : null,
        explicacao: qExplicacao.trim() || null,
      };
      const { error } = await supabase.from("questoes").insert(payload);
      if (error) throw error;
    },
    onSuccess: () => {
      setQEnunciado("");
      setQAlt({ a: "", b: "", c: "", d: "", e: "" });
      setQRespostaEsperada("");
      setQExplicacao("");
      queryClient.invalidateQueries({ queryKey: ["questoes", materiaId] });
      queryClient.invalidateQueries({ queryKey: ["estudo-counts"] });
      toast.success("Questão salva!");
    },
    onError: (err) => toast.error((err as Error).message),
  });

  const updateQuestao = useMutation({
    mutationFn: async () => {
      if (!editingQuestao) return;
      const isME = editingQuestao.tipo === "multipla_escolha";
      const { error } = await supabase
        .from("questoes")
        .update({
          assunto_id: editQAssuntoId || null,
          nivel: editQNivel,
          enunciado: editQEnunciado.trim(),
          alternativas: isME ? editQAlt : null,
          gabarito_opcao: isME ? editQGabarito : null,
          resposta_esperada: !isME ? editQRespostaEsperada.trim() : null,
          explicacao: editQExplicacao.trim() || null,
        })
        .eq("id", editingQuestao.id);
      if (error) throw error;
    },
    onSuccess: () => {
      setEditingQuestao(null);
      queryClient.invalidateQueries({ queryKey: ["questoes", materiaId] });
      toast.success("Questão atualizada!");
    },
    onError: (err) => toast.error((err as Error).message),
  });

  const handleGenerateWithAI = async (
    tipo: AssuntoAtividadeTipo,
    assunto: Assunto,
    targetNivel: AtividadeNivel,
  ) => {
    if (!user || !materia || !materiaId) return;
    const qtd = Math.max(1, Math.min(15, aiQuantidade || 5));
    const loadingKey = `${tipo}-${assunto.id}-${targetNivel}`;
    setAiLoading(loadingKey);

    const existingItems =
      tipo === "flashcard"
        ? flashcards.map((f) => f.topicos.join(" "))
        : tipo === "flipcard"
          ? flipcards.map((f) => f.pergunta)
          : questoes
              .filter((q) =>
                tipo === "quiz"
                  ? q.tipo === "multipla_escolha"
                  : q.tipo === "escrita",
              )
              .map((q) => q.enunciado);

    try {
      if (tipo === "flashcard") {
        const res = await generateActivityContent<GeneratedFlashcard>({
          tipo,
          materia_nome: materia.nome,
          assunto_id: assunto.id,
          assunto_titulo: assunto.titulo,
          assunto_descricao: assunto.descricao,
          assunto_resumo: assunto.resumo ?? "",
          assunto_conteudo: assunto.conteudo_completo ?? "",
          nivel: targetNivel,
          quantidade: qtd,
          existing_items: existingItems,
        });
        if (res.items.length === 0) {
          toast.info("Nenhum flashcard inédito retornado pela IA.");
          return;
        }
        await supabase.from("flashcards").insert(
          res.items.map((item) => ({
            user_id: user.id,
            materia_id: materiaId,
            assunto_id: assunto.id,
            nivel: targetNivel,
            topicos: item.topicos,
          })),
        );
        queryClient.invalidateQueries({ queryKey: ["flashcards", materiaId] });
        queryClient.invalidateQueries({ queryKey: ["estudo-counts"] });
        toast.success(`${res.items.length} flashcard(s) inédito(s) gerado(s)!`);
      } else if (tipo === "flipcard") {
        const res = await generateActivityContent<GeneratedFlipcard>({
          tipo,
          materia_nome: materia.nome,
          assunto_id: assunto.id,
          assunto_titulo: assunto.titulo,
          assunto_descricao: assunto.descricao,
          assunto_resumo: assunto.resumo ?? "",
          assunto_conteudo: assunto.conteudo_completo ?? "",
          nivel: targetNivel,
          quantidade: qtd,
          existing_items: existingItems,
        });
        if (res.items.length === 0) {
          toast.info("Nenhum flipcard inédito retornado pela IA.");
          return;
        }
        await supabase.from("flipcards").insert(
          res.items.map((item) => ({
            user_id: user.id,
            materia_id: materiaId,
            assunto_id: assunto.id,
            nivel: targetNivel,
            pergunta: item.pergunta,
            resposta: item.resposta,
          })),
        );
        queryClient.invalidateQueries({ queryKey: ["flipcards", materiaId] });
        queryClient.invalidateQueries({ queryKey: ["estudo-counts"] });
        toast.success(`${res.items.length} flipcard(s) inédito(s) gerado(s)!`);
      } else if (tipo === "quiz") {
        const res = await generateActivityContent<GeneratedQuiz>({
          tipo,
          materia_nome: materia.nome,
          assunto_id: assunto.id,
          assunto_titulo: assunto.titulo,
          assunto_descricao: assunto.descricao,
          assunto_resumo: assunto.resumo ?? "",
          assunto_conteudo: assunto.conteudo_completo ?? "",
          nivel: targetNivel,
          quantidade: qtd,
          existing_items: existingItems,
        });
        if (res.items.length === 0) {
          toast.info("Nenhuma questão inédita retornada pela IA.");
          return;
        }
        await supabase.from("questoes").insert(
          res.items.map((item) => ({
            user_id: user.id,
            materia_id: materiaId,
            assunto_id: assunto.id,
            tipo: "multipla_escolha" as const,
            nivel: targetNivel,
            enunciado: item.enunciado,
            alternativas: item.alternativas,
            gabarito_opcao: item.gabarito_opcao,
            resposta_esperada: null,
            explicacao: item.explicacao,
          })),
        );
        queryClient.invalidateQueries({ queryKey: ["questoes", materiaId] });
        queryClient.invalidateQueries({ queryKey: ["estudo-counts"] });
        toast.success(`${res.items.length} questão(ões) de Quiz gerada(s)!`);
      } else {
        const res = await generateActivityContent<GeneratedQuizEscrito>({
          tipo,
          materia_nome: materia.nome,
          assunto_id: assunto.id,
          assunto_titulo: assunto.titulo,
          assunto_descricao: assunto.descricao,
          assunto_resumo: assunto.resumo ?? "",
          assunto_conteudo: assunto.conteudo_completo ?? "",
          nivel: targetNivel,
          quantidade: qtd,
          existing_items: existingItems,
        });
        if (res.items.length === 0) {
          toast.info("Nenhuma questão escrita inédita retornada pela IA.");
          return;
        }
        await supabase.from("questoes").insert(
          res.items.map((item) => ({
            user_id: user.id,
            materia_id: materiaId,
            assunto_id: assunto.id,
            tipo: "escrita" as const,
            nivel: targetNivel,
            enunciado: item.enunciado,
            alternativas: null,
            gabarito_opcao: null,
            resposta_esperada: item.resposta_esperada,
            explicacao: item.explicacao,
          })),
        );
        queryClient.invalidateQueries({ queryKey: ["questoes", materiaId] });
        queryClient.invalidateQueries({ queryKey: ["estudo-counts"] });
        toast.success(
          `${res.items.length} questão(ões) de Quiz Escrito gerada(s)!`,
        );
      }
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : "Erro ao gerar conteúdo com IA.",
      );
    } finally {
      setAiLoading(null);
    }
  };

  const openEditFlashcard = (fc: Flashcard) => {
    setEditingFlashcard(fc);
    setEditFcAssuntoId(fc.assunto_id);
    setEditFcNivel(fc.nivel);
    setEditFcTopicos(fc.topicos.join("\n"));
  };

  const openEditFlipcard = (fl: Flipcard) => {
    setEditingFlipcard(fl);
    setEditFlAssuntoId(fl.assunto_id ?? "");
    setEditFlNivel(fl.nivel);
    setEditFlPergunta(fl.pergunta);
    setEditFlResposta(fl.resposta);
  };

  const openEditQuestao = (q: Questao) => {
    setEditingQuestao(q);
    setEditQAssuntoId(q.assunto_id ?? "");
    setEditQNivel(q.nivel);
    setEditQEnunciado(q.enunciado);
    setEditQAlt(
      q.alternativas ?? { a: "", b: "", c: "", d: "", e: "" },
    );
    setEditQGabarito(q.gabarito_opcao ?? "a");
    setEditQRespostaEsperada(q.resposta_esperada ?? "");
    setEditQExplicacao(q.explicacao ?? "");
  };

  const assuntoMap = useMemo(
    () => new Map(assuntos.map((a) => [a.id, a.titulo])),
    [assuntos],
  );

  const assuntoSlugMap = useMemo(
    () => buildAssuntoSlugMap(assuntos),
    [assuntos],
  );

  // Monta as linhas da tabela de um card de Assunto
  const buildAssuntoRows = (assuntoId: string) => {
    const rows: Array<{
      tipo: AssuntoAtividadeTipo;
      label: string;
      routeSlug: string;
      nivel: AtividadeNivel;
      quantidade: number;
    }> = [];

    for (const act of visibleAssuntoAtividades) {
      const populatedLevels = NIVEIS.filter(
        (n) => (itemCountsMap.get(`${assuntoId}:${act.tipo}:${n}`) ?? 0) > 0,
      );

      for (const n of populatedLevels) {
        rows.push({
          tipo: act.tipo,
          label: act.label,
          routeSlug: act.routeSlug,
          nivel: n,
          quantidade: itemCountsMap.get(`${assuntoId}:${act.tipo}:${n}`) ?? 0,
        });
      }

      // Se o nível configurado no modal de IA ainda não tem itens, mostra a linha com 0 para permitir gerar
      if (!populatedLevels.includes(aiNivel)) {
        rows.push({
          tipo: act.tipo,
          label: act.label,
          routeSlug: act.routeSlug,
          nivel: aiNivel,
          quantidade: 0,
        });
      }
    }

    return rows;
  };

  if (loadingMaterias) {
    return (
      <div className="space-y-4">
        <div className="h-14 animate-pulse rounded-xl bg-muted/40" />
        <div className="h-96 animate-pulse rounded-xl bg-muted/40" />
      </div>
    );
  }

  if (!materia || !materiaId) {
    return (
      <Card className="border-dashed">
        <CardContent className="flex flex-col items-center justify-center py-12 text-center">
          <h1 className="text-lg font-semibold">Matéria não encontrada</h1>
          <Button asChild className="mt-4">
            <Link to="/estudo">Voltar para Estudo</Link>
          </Button>
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-3">
          <Button variant="ghost" size="icon" asChild>
            <Link to="/estudo">
              <ArrowLeft className="h-4 w-4" />
            </Link>
          </Button>
          <div>
            <div className="flex items-center gap-2">
              {materia && (
                <span
                  className="h-3.5 w-3.5 rounded-full"
                  style={{ backgroundColor: materia.cor }}
                />
              )}
              <h1 className="text-2xl font-bold tracking-tight">
                {materia?.nome ?? "Carregando matéria..."}
              </h1>
            </div>
            {materia?.descricao && (
              <p className="text-sm text-muted-foreground">
                {materia.descricao}
              </p>
            )}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Tooltip content="Editar matéria">
            <Button
              type="button"
              variant="outline"
              size="icon"
              onClick={() => setEditMateriaModalOpen(true)}
              aria-label="Editar matéria"
            >
              <Pencil className="h-4 w-4" />
            </Button>
          </Tooltip>

          <Tooltip content={`Configuração da Geração IA (${aiQuantidade} itens • ${LEVEL_LABELS[aiNivel]})`}>
            <Button
              type="button"
              variant="outline"
              size="icon"
              onClick={() => setAiConfigModalOpen(true)}
              aria-label="Configuração da Geração de Atividades com IA"
            >
              <SlidersHorizontal className="h-4 w-4" />
            </Button>
          </Tooltip>

          <Button
            type="button"
            variant="outline"
            onClick={() => setAddAssuntoModalOpen(true)}
          >
            <Plus className="h-4 w-4" />
            Adicionar Assuntos
          </Button>

          <Button
            type="button"
            variant="outline"
            onClick={() => setPdfModalOpen(true)}
          >
            <FileUp className="h-4 w-4" />
            Importar PDF
          </Button>

          <Button asChild>
            <Link to={`/estudo/${resolvedMateria.slug ?? materiaId}/estudar`}>
              <BookOpen className="h-4 w-4" />
              Praticar Matéria
            </Link>
          </Button>
        </div>
      </div>

      <Tabs defaultValue="assuntos">
        <TabsList className="flex-wrap h-auto">
          <TabsTrigger value="assuntos">
            Assuntos ({assuntos.length})
          </TabsTrigger>
          <TabsTrigger value="flashcards">
            Flashcards ({flashcards.length})
          </TabsTrigger>
          <TabsTrigger value="flipcards">
            Flipcards ({flipcards.length})
          </TabsTrigger>
          <TabsTrigger value="questoes">
            Questões ({questoes.length})
          </TabsTrigger>
        </TabsList>

        {/* ASSUNTOS */}
        <TabsContent value="assuntos" className="space-y-3">
          {assuntos.length === 0 ? (
            <Card className="border-dashed">
              <CardContent className="flex flex-col items-center justify-center py-10 text-center">
                <p className="text-sm text-muted-foreground">
                  Nenhum assunto cadastrado nesta matéria ainda.
                </p>
                <Button
                  type="button"
                  size="sm"
                  className="mt-3"
                  onClick={() => setAddAssuntoModalOpen(true)}
                >
                  <Plus className="h-4 w-4" />
                  Adicionar Assuntos
                </Button>
              </CardContent>
            </Card>
          ) : (
          <div className="space-y-3">
            {assuntos.map((a) => {
              const rows = buildAssuntoRows(a.id);
              const isExpanded = Boolean(expandedAssuntos[a.id]);
              const totalAtividades = rows.reduce(
                (sum, r) => sum + r.quantidade,
                0,
              );
              return (
                <Card key={a.id}>
                  <CardHeader className="px-4 py-3">
                    <div className="flex items-start justify-between gap-2">
                      <button
                        type="button"
                        aria-expanded={isExpanded}
                        onClick={() => toggleAssuntoActivities(a.id)}
                        className="group min-w-0 flex-1 text-left cursor-pointer rounded-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                      >
                        <div className="flex items-start gap-2">
                          {isExpanded ? (
                            <ChevronDown className="mt-0.5 h-4 w-4 shrink-0 text-muted-foreground transition-colors group-hover:text-foreground" />
                          ) : (
                            <ChevronRight className="mt-0.5 h-4 w-4 shrink-0 text-muted-foreground transition-colors group-hover:text-foreground" />
                          )}
                          <div className="min-w-0 flex-1">
                            <CardTitle className="text-sm font-semibold leading-snug">
                              {a.titulo}
                            </CardTitle>
                            {a.descricao &&
                              a.descricao.trim() !== a.titulo.trim() && (
                                <StudyMarkdown
                                  content={a.descricao}
                                  compact
                                  className="mt-1.5"
                                />
                              )}
                          </div>
                        </div>
                      </button>

                      <div className="flex shrink-0 items-center gap-1">
                        <Tooltip content="Estudar assunto">
                          <Button
                            variant="ghost"
                            size="icon"
                            className="h-7 w-7 shrink-0 text-primary hover:bg-primary/10"
                            asChild
                          >
                            <Link
                              to={`/estudo/${resolvedMateria.slug ?? materiaId}/estudar/${assuntoSlugMap.get(a.id) ?? a.id}`}
                              aria-label={`Estudar ${a.titulo}`}
                            >
                              <BookOpen className="h-3.5 w-3.5" />
                            </Link>
                          </Button>
                        </Tooltip>
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          aria-expanded={isExpanded}
                          onClick={() => toggleAssuntoActivities(a.id)}
                          className="h-7 gap-1 px-2 text-[11px] font-normal text-muted-foreground hover:text-foreground"
                        >
                          <span>Atividades ({totalAtividades})</span>
                          {isExpanded ? (
                            <ChevronDown className="h-3.5 w-3.5" />
                          ) : (
                            <ChevronRight className="h-3.5 w-3.5" />
                          )}
                        </Button>
                        <Tooltip content="Excluir assunto">
                          <Button
                            type="button"
                            variant="ghost"
                            size="icon"
                            className="h-7 w-7 shrink-0 text-muted-foreground hover:text-destructive"
                            aria-label="Excluir assunto"
                            onClick={async (e) => {
                              e.stopPropagation();
                              if (
                                !window.confirm(
                                  `Excluir o assunto "${a.titulo}"?`,
                                )
                              ) {
                                return;
                              }
                              await supabase
                                .from("assuntos")
                                .delete()
                                .eq("id", a.id);
                              queryClient.invalidateQueries({
                                queryKey: ["assuntos", materiaId],
                              });
                              queryClient.invalidateQueries({
                                queryKey: ["estudo-counts"],
                              });
                            }}
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </Button>
                        </Tooltip>
                      </div>
                    </div>
                  </CardHeader>

                  {isExpanded && (
                  <CardContent className="px-4 pb-3 pt-0">
                    <div className="overflow-x-auto rounded-lg border">
                      <table className="w-full text-xs">
                        <thead>
                          <tr className="border-b bg-muted/40 text-left text-[11px] text-muted-foreground">
                            <th className="w-12 px-2 py-1.5 text-center font-medium">
                              Jogar
                            </th>
                            <th className="w-14 px-2 py-1.5 text-center font-medium">
                              Ativ.
                            </th>
                            <th className="px-2 py-1.5 font-medium">Nível</th>
                            <th className="w-14 px-2 py-1.5 text-center font-medium">
                              Qtd
                            </th>
                            <th className="w-16 px-2 py-1.5 text-center font-medium">
                              Gerar
                            </th>
                          </tr>
                        </thead>
                        <tbody className="divide-y">
                          {rows.map((row) => {
                            const loadKey = `${row.tipo}-${a.id}-${row.nivel}`;
                            const isGenerating = aiLoading === loadKey;
                            return (
                              <tr
                                key={`${row.tipo}-${row.nivel}`}
                                className="hover:bg-muted/20"
                              >
                                <td className="px-2 py-1 text-center">
                                  <Tooltip
                                    content={
                                      row.quantidade > 0
                                        ? `Jogar ${row.label} (${LEVEL_LABELS[row.nivel]})`
                                        : "Sem itens cadastrados"
                                    }
                                  >
                                    <Button
                                      type="button"
                                      variant="ghost"
                                      size="icon"
                                      className="h-7 w-7 text-primary disabled:opacity-35"
                                      disabled={row.quantidade === 0}
                                      onClick={() =>
                                        navigate(
                                          `/atividades/${row.routeSlug}?materia=${materiaId}&assunto=${a.id}&nivel=${row.nivel}`,
                                        )
                                      }
                                      aria-label={`Jogar ${row.label}`}
                                    >
                                      <Play className="h-3.5 w-3.5" />
                                    </Button>
                                  </Tooltip>
                                </td>
                                <td className="px-2 py-1 text-center">
                                  <Tooltip content={row.label}>
                                    <span
                                      className="inline-flex h-7 w-7 items-center justify-center rounded-md bg-muted/40"
                                      aria-label={row.label}
                                    >
                                      <ActivityIcon
                                        tipo={row.tipo}
                                        className="h-4 w-4"
                                      />
                                    </span>
                                  </Tooltip>
                                </td>
                                <td className="px-2 py-1">
                                  <Badge
                                    variant="secondary"
                                    className="px-1.5 py-0 text-[11px] font-normal"
                                  >
                                    {LEVEL_LABELS[row.nivel]}
                                  </Badge>
                                </td>
                                <td className="px-2 py-1 text-center font-mono text-xs">
                                  {row.quantidade}
                                </td>
                                <td className="px-2 py-1 text-center">
                                  <Tooltip
                                    content={`Gerar ${aiQuantidade} ${row.label} (${LEVEL_LABELS[row.nivel]}) com IA`}
                                  >
                                    <Button
                                      type="button"
                                      variant="ghost"
                                      size="icon"
                                      className="h-7 w-7 text-primary"
                                      disabled={aiLoading !== null}
                                      onClick={() =>
                                        handleGenerateWithAI(
                                          row.tipo,
                                          a,
                                          row.nivel,
                                        )
                                      }
                                      aria-label={`Gerar novo ${row.label}`}
                                    >
                                      {isGenerating ? (
                                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                                      ) : (
                                        <Sparkles className="h-3.5 w-3.5" />
                                      )}
                                    </Button>
                                  </Tooltip>
                                </td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    </div>
                  </CardContent>
                  )}
                </Card>
              );
            })}
          </div>
          )}
        </TabsContent>

        {/* FLASHCARDS */}
        <TabsContent value="flashcards" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Novo Flashcard</CardTitle>
              <CardDescription>
                Assunto + tópicos em poucas palavras (um tópico por linha).
              </CardDescription>
            </CardHeader>
            <CardContent>
              <form
                onSubmit={(e: FormEvent) => {
                  e.preventDefault();
                  createFlashcard.mutate();
                }}
                className="space-y-3"
              >
                <div className="grid gap-3 md:grid-cols-2">
                  <div className="space-y-1.5">
                    <Label>Assunto *</Label>
                    <NativeSelect
                      value={fcAssuntoId}
                      onChange={(e) => setFcAssuntoId(e.target.value)}
                      required
                    >
                      <option value="">Selecione o assunto</option>
                      {assuntos.map((a) => (
                        <option key={a.id} value={a.id}>
                          {a.titulo}
                        </option>
                      ))}
                    </NativeSelect>
                  </div>
                  <div className="space-y-1.5">
                    <Label>Nível</Label>
                    <NativeSelect
                      value={fcNivel}
                      onChange={(e) =>
                        setFcNivel(e.target.value as AtividadeNivel)
                      }
                    >
                      {NIVEIS.map((n) => (
                        <option key={n} value={n}>
                          {LEVEL_LABELS[n]}
                        </option>
                      ))}
                    </NativeSelect>
                  </div>
                </div>
                <div className="space-y-1.5">
                  <Label>Tópicos curtos (1 por linha) *</Label>
                  <Textarea
                    rows={4}
                    placeholder={
                      "Cláusula pétrea\nEficácia imediata\nIgualdade formal e material"
                    }
                    value={fcTopicosText}
                    onChange={(e) => setFcTopicosText(e.target.value)}
                    required
                  />
                </div>
                <Button type="submit" disabled={createFlashcard.isPending}>
                  <Plus className="h-4 w-4" />
                  Salvar Flashcard
                </Button>
              </form>
            </CardContent>
          </Card>

          <Card>
            <CardContent className="p-0">
              {flashcards.length === 0 ? (
                <div className="p-8 text-center text-sm text-muted-foreground">
                  Nenhum flashcard cadastrado nesta matéria.
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-sm">
                    <thead>
                      <tr className="border-b bg-muted/40 text-left text-xs text-muted-foreground">
                        <th className="px-4 py-2.5 font-medium">Assunto</th>
                        <th className="px-4 py-2.5 font-medium">Nível</th>
                        <th className="w-20 px-3 py-2.5 text-center font-medium">
                          Editar
                        </th>
                        <th className="w-20 px-3 py-2.5 text-center font-medium">
                          Excluir
                        </th>
                      </tr>
                    </thead>
                    <tbody className="divide-y">
                      {flashcards.map((fc) => (
                        <tr key={fc.id} className="hover:bg-muted/20">
                          <td className="px-4 py-2.5">
                            <div className="font-medium">
                              {assuntoMap.get(fc.assunto_id) ?? "Assunto"}
                            </div>
                            <div className="text-xs text-muted-foreground line-clamp-1">
                              {fc.topicos.join(" • ")}
                            </div>
                          </td>
                          <td className="px-4 py-2.5">
                            <Badge variant="secondary">
                              {LEVEL_LABELS[fc.nivel]}
                            </Badge>
                          </td>
                          <td className="px-3 py-2.5 text-center">
                            <Tooltip content="Editar flashcard">
                              <Button
                                type="button"
                                variant="ghost"
                                size="icon"
                                className="h-8 w-8"
                                onClick={() => openEditFlashcard(fc)}
                                aria-label="Editar flashcard"
                              >
                                <Pencil className="h-4 w-4" />
                              </Button>
                            </Tooltip>
                          </td>
                          <td className="px-3 py-2.5 text-center">
                            <Tooltip content="Excluir flashcard">
                              <Button
                                type="button"
                                variant="ghost"
                                size="icon"
                                className="h-8 w-8 text-destructive"
                                onClick={async () => {
                                  if (!window.confirm("Excluir este flashcard?"))
                                    return;
                                  await supabase
                                    .from("flashcards")
                                    .delete()
                                    .eq("id", fc.id);
                                  queryClient.invalidateQueries({
                                    queryKey: ["flashcards", materiaId],
                                  });
                                  queryClient.invalidateQueries({
                                    queryKey: ["estudo-counts"],
                                  });
                                }}
                                aria-label="Excluir flashcard"
                              >
                                <Trash2 className="h-4 w-4" />
                              </Button>
                            </Tooltip>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        {/* FLIPCARDS */}
        <TabsContent value="flipcards" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Novo Flipcard</CardTitle>
              <CardDescription>
                Frente com pergunta e verso com resposta.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <form
                onSubmit={(e: FormEvent) => {
                  e.preventDefault();
                  createFlipcard.mutate();
                }}
                className="space-y-3"
              >
                <div className="grid gap-3 md:grid-cols-2">
                  <div className="space-y-1.5">
                    <Label>Assunto (opcional)</Label>
                    <NativeSelect
                      value={flAssuntoId}
                      onChange={(e) => setFlAssuntoId(e.target.value)}
                    >
                      <option value="">Geral da matéria</option>
                      {assuntos.map((a) => (
                        <option key={a.id} value={a.id}>
                          {a.titulo}
                        </option>
                      ))}
                    </NativeSelect>
                  </div>
                  <div className="space-y-1.5">
                    <Label>Nível</Label>
                    <NativeSelect
                      value={flNivel}
                      onChange={(e) =>
                        setFlNivel(e.target.value as AtividadeNivel)
                      }
                    >
                      {NIVEIS.map((n) => (
                        <option key={n} value={n}>
                          {LEVEL_LABELS[n]}
                        </option>
                      ))}
                    </NativeSelect>
                  </div>
                </div>
                <div className="space-y-1.5">
                  <Label>Pergunta (Frente) *</Label>
                  <Input
                    value={flPergunta}
                    onChange={(e) => setFlPergunta(e.target.value)}
                    required
                  />
                </div>
                <div className="space-y-1.5">
                  <Label>Resposta (Verso) *</Label>
                  <Textarea
                    rows={3}
                    value={flResposta}
                    onChange={(e) => setFlResposta(e.target.value)}
                    required
                  />
                </div>
                <Button type="submit" disabled={createFlipcard.isPending}>
                  <Plus className="h-4 w-4" />
                  Salvar Flipcard
                </Button>
              </form>
            </CardContent>
          </Card>

          <Card>
            <CardContent className="p-0">
              {flipcards.length === 0 ? (
                <div className="p-8 text-center text-sm text-muted-foreground">
                  Nenhum flipcard cadastrado nesta matéria.
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-sm">
                    <thead>
                      <tr className="border-b bg-muted/40 text-left text-xs text-muted-foreground">
                        <th className="px-4 py-2.5 font-medium">Assunto</th>
                        <th className="px-4 py-2.5 font-medium">Nível</th>
                        <th className="w-20 px-3 py-2.5 text-center font-medium">
                          Editar
                        </th>
                        <th className="w-20 px-3 py-2.5 text-center font-medium">
                          Excluir
                        </th>
                      </tr>
                    </thead>
                    <tbody className="divide-y">
                      {flipcards.map((fl) => (
                        <tr key={fl.id} className="hover:bg-muted/20">
                          <td className="px-4 py-2.5">
                            <div className="font-medium">
                              {fl.assunto_id
                                ? (assuntoMap.get(fl.assunto_id) ?? "Assunto")
                                : "Geral da matéria"}
                            </div>
                            <div className="text-xs text-muted-foreground line-clamp-1">
                              {fl.pergunta}
                            </div>
                          </td>
                          <td className="px-4 py-2.5">
                            <Badge variant="secondary">
                              {LEVEL_LABELS[fl.nivel]}
                            </Badge>
                          </td>
                          <td className="px-3 py-2.5 text-center">
                            <Tooltip content="Editar flipcard">
                              <Button
                                type="button"
                                variant="ghost"
                                size="icon"
                                className="h-8 w-8"
                                onClick={() => openEditFlipcard(fl)}
                                aria-label="Editar flipcard"
                              >
                                <Pencil className="h-4 w-4" />
                              </Button>
                            </Tooltip>
                          </td>
                          <td className="px-3 py-2.5 text-center">
                            <Tooltip content="Excluir flipcard">
                              <Button
                                type="button"
                                variant="ghost"
                                size="icon"
                                className="h-8 w-8 text-destructive"
                                onClick={async () => {
                                  if (!window.confirm("Excluir este flipcard?"))
                                    return;
                                  await supabase
                                    .from("flipcards")
                                    .delete()
                                    .eq("id", fl.id);
                                  queryClient.invalidateQueries({
                                    queryKey: ["flipcards", materiaId],
                                  });
                                  queryClient.invalidateQueries({
                                    queryKey: ["estudo-counts"],
                                  });
                                }}
                                aria-label="Excluir flipcard"
                              >
                                <Trash2 className="h-4 w-4" />
                              </Button>
                            </Tooltip>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        {/* QUESTÕES */}
        <TabsContent value="questoes" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Nova Questão</CardTitle>
              <CardDescription>
                Múltipla escolha (a–e) para Quiz/Simulado ou discursiva para
                Quiz Escrito.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <form
                onSubmit={(e: FormEvent) => {
                  e.preventDefault();
                  createQuestao.mutate();
                }}
                className="space-y-3"
              >
                <div className="grid gap-3 md:grid-cols-3">
                  <div className="space-y-1.5">
                    <Label>Tipo</Label>
                    <NativeSelect
                      value={qTipo}
                      onChange={(e) =>
                        setQTipo(
                          e.target.value as "multipla_escolha" | "escrita",
                        )
                      }
                    >
                      <option value="multipla_escolha">
                        Quiz / Simulado (a–e)
                      </option>
                      <option value="escrita">Quiz Escrito (IA)</option>
                    </NativeSelect>
                  </div>
                  <div className="space-y-1.5">
                    <Label>Assunto (opcional)</Label>
                    <NativeSelect
                      value={qAssuntoId}
                      onChange={(e) => setQAssuntoId(e.target.value)}
                    >
                      <option value="">Geral da matéria</option>
                      {assuntos.map((a) => (
                        <option key={a.id} value={a.id}>
                          {a.titulo}
                        </option>
                      ))}
                    </NativeSelect>
                  </div>
                  <div className="space-y-1.5">
                    <Label>Nível</Label>
                    <NativeSelect
                      value={qNivel}
                      onChange={(e) =>
                        setQNivel(e.target.value as AtividadeNivel)
                      }
                    >
                      {NIVEIS.map((n) => (
                        <option key={n} value={n}>
                          {LEVEL_LABELS[n]}
                        </option>
                      ))}
                    </NativeSelect>
                  </div>
                </div>

                <div className="space-y-1.5">
                  <Label>Enunciado *</Label>
                  <Textarea
                    rows={3}
                    value={qEnunciado}
                    onChange={(e) => setQEnunciado(e.target.value)}
                    required
                  />
                </div>

                {qTipo === "multipla_escolha" ? (
                  <>
                    <div className="grid gap-2">
                      {(["a", "b", "c", "d", "e"] as const).map((letra) => (
                        <div key={letra} className="flex items-center gap-2">
                          <span className="w-6 text-center text-xs font-bold uppercase">
                            {letra})
                          </span>
                          <Input
                            placeholder={`Alternativa ${letra.toUpperCase()}`}
                            value={qAlt[letra]}
                            onChange={(e) =>
                              setQAlt((prev) => ({
                                ...prev,
                                [letra]: e.target.value,
                              }))
                            }
                            required
                          />
                        </div>
                      ))}
                    </div>
                    <div className="space-y-1.5 max-w-xs">
                      <Label>Gabarito *</Label>
                      <NativeSelect
                        value={qGabarito}
                        onChange={(e) =>
                          setQGabarito(e.target.value as QuizOpcao)
                        }
                      >
                        {(["a", "b", "c", "d", "e"] as const).map((l) => (
                          <option key={l} value={l}>
                            Alternativa {l.toUpperCase()}
                          </option>
                        ))}
                      </NativeSelect>
                    </div>
                  </>
                ) : (
                  <div className="space-y-1.5">
                    <Label>Resposta Esperada / Critérios *</Label>
                    <Textarea
                      rows={3}
                      value={qRespostaEsperada}
                      onChange={(e) => setQRespostaEsperada(e.target.value)}
                      required
                    />
                  </div>
                )}

                <div className="space-y-1.5">
                  <Label>Explicação / Comentário</Label>
                  <Input
                    value={qExplicacao}
                    onChange={(e) => setQExplicacao(e.target.value)}
                  />
                </div>

                <Button type="submit" disabled={createQuestao.isPending}>
                  <Plus className="h-4 w-4" />
                  Salvar Questão
                </Button>
              </form>
            </CardContent>
          </Card>

          <Card>
            <CardContent className="p-0">
              {questoes.length === 0 ? (
                <div className="p-8 text-center text-sm text-muted-foreground">
                  Nenhuma questão cadastrada nesta matéria.
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-sm">
                    <thead>
                      <tr className="border-b bg-muted/40 text-left text-xs text-muted-foreground">
                        <th className="px-4 py-2.5 font-medium">Assunto</th>
                        <th className="px-4 py-2.5 font-medium">Nível</th>
                        <th className="w-20 px-3 py-2.5 text-center font-medium">
                          Editar
                        </th>
                        <th className="w-20 px-3 py-2.5 text-center font-medium">
                          Excluir
                        </th>
                      </tr>
                    </thead>
                    <tbody className="divide-y">
                      {questoes.map((q) => (
                        <tr key={q.id} className="hover:bg-muted/20">
                          <td className="px-4 py-2.5">
                            <div className="flex items-center gap-2">
                              <span className="font-medium">
                                {q.assunto_id
                                  ? (assuntoMap.get(q.assunto_id) ?? "Assunto")
                                  : "Geral da matéria"}
                              </span>
                              <Badge variant="outline" className="text-[10px]">
                                {q.tipo === "multipla_escolha"
                                  ? "Quiz"
                                  : "Escrita"}
                              </Badge>
                            </div>
                            <div className="text-xs text-muted-foreground line-clamp-1">
                              {q.enunciado}
                            </div>
                          </td>
                          <td className="px-4 py-2.5">
                            <Badge variant="secondary">
                              {LEVEL_LABELS[q.nivel]}
                            </Badge>
                          </td>
                          <td className="px-3 py-2.5 text-center">
                            <Tooltip content="Editar questão">
                              <Button
                                type="button"
                                variant="ghost"
                                size="icon"
                                className="h-8 w-8"
                                onClick={() => openEditQuestao(q)}
                                aria-label="Editar questão"
                              >
                                <Pencil className="h-4 w-4" />
                              </Button>
                            </Tooltip>
                          </td>
                          <td className="px-3 py-2.5 text-center">
                            <Tooltip content="Excluir questão">
                              <Button
                                type="button"
                                variant="ghost"
                                size="icon"
                                className="h-8 w-8 text-destructive"
                                onClick={async () => {
                                  if (!window.confirm("Excluir esta questão?"))
                                    return;
                                  await supabase
                                    .from("questoes")
                                    .delete()
                                    .eq("id", q.id);
                                  queryClient.invalidateQueries({
                                    queryKey: ["questoes", materiaId],
                                  });
                                  queryClient.invalidateQueries({
                                    queryKey: ["estudo-counts"],
                                  });
                                }}
                                aria-label="Excluir questão"
                              >
                                <Trash2 className="h-4 w-4" />
                              </Button>
                            </Tooltip>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>

      {/* Modal: Configuração da Geração de Atividades com IA */}
      <Dialog open={aiConfigModalOpen} onOpenChange={setAiConfigModalOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Sparkles className="h-4 w-4 text-primary" />
              Configuração da Geração com IA
            </DialogTitle>
            <DialogDescription>
              Defina a quantidade e o nível padrão utilizados ao clicar em{" "}
              <strong>Gerar novo</strong> nos cards de assunto. A IA evita
              perguntas iguais às já cadastradas.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="modal-ai-qtd">Quantidade de itens (1–15)</Label>
              <Input
                id="modal-ai-qtd"
                type="number"
                min={1}
                max={15}
                value={aiQuantidade}
                onChange={(e) =>
                  setAiQuantidade(
                    Math.max(1, Math.min(15, Number(e.target.value) || 1)),
                  )
                }
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="modal-ai-nivel">Nível padrão</Label>
              <NativeSelect
                id="modal-ai-nivel"
                value={aiNivel}
                onChange={(e) => setAiNivel(e.target.value as AtividadeNivel)}
              >
                {NIVEIS.map((n) => (
                  <option key={n} value={n}>
                    {LEVEL_LABELS[n]}
                  </option>
                ))}
              </NativeSelect>
            </div>
          </div>
          <DialogFooter>
            <Button type="button" onClick={() => setAiConfigModalOpen(false)}>
              Concluir
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Modal: Importar PDF de Questões */}
      <ImportPdfQuestionsModal
        open={pdfModalOpen}
        onOpenChange={setPdfModalOpen}
        defaultMateriaId={materiaId}
        defaultMateriaNome={materia?.nome}
      />

      {/* Modal: Editar Flashcard */}
      <Dialog
        open={Boolean(editingFlashcard)}
        onOpenChange={(v) => !v && setEditingFlashcard(null)}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Editar Flashcard</DialogTitle>
          </DialogHeader>
          <div className="space-y-3">
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label>Assunto</Label>
                <NativeSelect
                  value={editFcAssuntoId}
                  onChange={(e) => setEditFcAssuntoId(e.target.value)}
                >
                  {assuntos.map((a) => (
                    <option key={a.id} value={a.id}>
                      {a.titulo}
                    </option>
                  ))}
                </NativeSelect>
              </div>
              <div className="space-y-1.5">
                <Label>Nível</Label>
                <NativeSelect
                  value={editFcNivel}
                  onChange={(e) =>
                    setEditFcNivel(e.target.value as AtividadeNivel)
                  }
                >
                  {NIVEIS.map((n) => (
                    <option key={n} value={n}>
                      {LEVEL_LABELS[n]}
                    </option>
                  ))}
                </NativeSelect>
              </div>
            </div>
            <div className="space-y-1.5">
              <Label>Tópicos (1 por linha)</Label>
              <Textarea
                rows={4}
                value={editFcTopicos}
                onChange={(e) => setEditFcTopicos(e.target.value)}
              />
            </div>
          </div>
          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => setEditingFlashcard(null)}
            >
              Cancelar
            </Button>
            <Button
              onClick={() => updateFlashcard.mutate()}
              disabled={updateFlashcard.isPending}
            >
              <Save className="h-4 w-4" />
              Salvar
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Modal: Editar Flipcard */}
      <Dialog
        open={Boolean(editingFlipcard)}
        onOpenChange={(v) => !v && setEditingFlipcard(null)}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Editar Flipcard</DialogTitle>
          </DialogHeader>
          <div className="space-y-3">
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label>Assunto</Label>
                <NativeSelect
                  value={editFlAssuntoId}
                  onChange={(e) => setEditFlAssuntoId(e.target.value)}
                >
                  <option value="">Geral da matéria</option>
                  {assuntos.map((a) => (
                    <option key={a.id} value={a.id}>
                      {a.titulo}
                    </option>
                  ))}
                </NativeSelect>
              </div>
              <div className="space-y-1.5">
                <Label>Nível</Label>
                <NativeSelect
                  value={editFlNivel}
                  onChange={(e) =>
                    setEditFlNivel(e.target.value as AtividadeNivel)
                  }
                >
                  {NIVEIS.map((n) => (
                    <option key={n} value={n}>
                      {LEVEL_LABELS[n]}
                    </option>
                  ))}
                </NativeSelect>
              </div>
            </div>
            <div className="space-y-1.5">
              <Label>Pergunta</Label>
              <Input
                value={editFlPergunta}
                onChange={(e) => setEditFlPergunta(e.target.value)}
              />
            </div>
            <div className="space-y-1.5">
              <Label>Resposta</Label>
              <Textarea
                rows={3}
                value={editFlResposta}
                onChange={(e) => setEditFlResposta(e.target.value)}
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setEditingFlipcard(null)}>
              Cancelar
            </Button>
            <Button
              onClick={() => updateFlipcard.mutate()}
              disabled={updateFlipcard.isPending}
            >
              <Save className="h-4 w-4" />
              Salvar
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Modal: Editar Questão */}
      <Dialog
        open={Boolean(editingQuestao)}
        onOpenChange={(v) => !v && setEditingQuestao(null)}
      >
        <DialogContent className="max-w-2xl max-h-[85vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Editar Questão</DialogTitle>
          </DialogHeader>
          <div className="space-y-3">
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label>Assunto</Label>
                <NativeSelect
                  value={editQAssuntoId}
                  onChange={(e) => setEditQAssuntoId(e.target.value)}
                >
                  <option value="">Geral da matéria</option>
                  {assuntos.map((a) => (
                    <option key={a.id} value={a.id}>
                      {a.titulo}
                    </option>
                  ))}
                </NativeSelect>
              </div>
              <div className="space-y-1.5">
                <Label>Nível</Label>
                <NativeSelect
                  value={editQNivel}
                  onChange={(e) =>
                    setEditQNivel(e.target.value as AtividadeNivel)
                  }
                >
                  {NIVEIS.map((n) => (
                    <option key={n} value={n}>
                      {LEVEL_LABELS[n]}
                    </option>
                  ))}
                </NativeSelect>
              </div>
            </div>
            <div className="space-y-1.5">
              <Label>Enunciado</Label>
              <Textarea
                rows={3}
                value={editQEnunciado}
                onChange={(e) => setEditQEnunciado(e.target.value)}
              />
            </div>
            {editingQuestao?.tipo === "multipla_escolha" ? (
              <>
                <div className="grid gap-2">
                  {(["a", "b", "c", "d", "e"] as const).map((letra) => (
                    <div key={letra} className="flex items-center gap-2">
                      <span className="w-6 text-center text-xs font-bold uppercase">
                        {letra})
                      </span>
                      <Input
                        value={editQAlt[letra]}
                        onChange={(e) =>
                          setEditQAlt((prev) => ({
                            ...prev,
                            [letra]: e.target.value,
                          }))
                        }
                      />
                    </div>
                  ))}
                </div>
                <div className="space-y-1.5 max-w-xs">
                  <Label>Gabarito</Label>
                  <NativeSelect
                    value={editQGabarito}
                    onChange={(e) =>
                      setEditQGabarito(e.target.value as QuizOpcao)
                    }
                  >
                    {(["a", "b", "c", "d", "e"] as const).map((l) => (
                      <option key={l} value={l}>
                        Alternativa {l.toUpperCase()}
                      </option>
                    ))}
                  </NativeSelect>
                </div>
              </>
            ) : (
              <div className="space-y-1.5">
                <Label>Resposta Esperada</Label>
                <Textarea
                  rows={3}
                  value={editQRespostaEsperada}
                  onChange={(e) => setEditQRespostaEsperada(e.target.value)}
                />
              </div>
            )}
            <div className="space-y-1.5">
              <Label>Explicação</Label>
              <Input
                value={editQExplicacao}
                onChange={(e) => setEditQExplicacao(e.target.value)}
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setEditingQuestao(null)}>
              Cancelar
            </Button>
            <Button
              onClick={() => updateQuestao.mutate()}
              disabled={updateQuestao.isPending}
            >
              <Save className="h-4 w-4" />
              Salvar
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Modal Adicionar Assuntos */}
      <Dialog open={addAssuntoModalOpen} onOpenChange={setAddAssuntoModalOpen}>
        <DialogContent className="max-w-2xl max-h-[85vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Adicionar Assuntos</DialogTitle>
            <DialogDescription>
              Cadastre manualmente ou cole uma lista numerada de texto do
              edital.
            </DialogDescription>
          </DialogHeader>
          <Tabs defaultValue="unico">
            <TabsList>
              <TabsTrigger value="unico">Assunto Único</TabsTrigger>
              <TabsTrigger value="lista">
                <ListPlus className="mr-1.5 h-3.5 w-3.5" />
                Importar
              </TabsTrigger>
            </TabsList>

            <TabsContent value="unico">
              <form
                onSubmit={(e: FormEvent) => {
                  e.preventDefault();
                  if (assuntoTitulo.trim()) createAssunto.mutate();
                }}
                className="space-y-3 pt-2"
              >
                <div className="grid gap-3 md:grid-cols-2">
                  <div className="space-y-1.5">
                    <Label htmlFor="modal-assunto-titulo">Título *</Label>
                    <Input
                      id="modal-assunto-titulo"
                      placeholder="Ex.: Direitos e Garantias Fundamentais"
                      value={assuntoTitulo}
                      onChange={(e) => setAssuntoTitulo(e.target.value)}
                      required
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="modal-assunto-desc">Descrição</Label>
                    <Input
                      id="modal-assunto-desc"
                      placeholder="Art. 5º da CF/88, remédios constitucionais..."
                      value={assuntoDesc}
                      onChange={(e) => setAssuntoDesc(e.target.value)}
                    />
                  </div>
                </div>
                <DialogFooter className="pt-2">
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => setAddAssuntoModalOpen(false)}
                  >
                    Cancelar
                  </Button>
                  <Button type="submit" disabled={createAssunto.isPending}>
                    <Plus className="h-4 w-4" />
                    Adicionar Assunto
                  </Button>
                </DialogFooter>
              </form>
            </TabsContent>

            <TabsContent value="lista" className="space-y-3 pt-2">
              <div className="space-y-1.5">
                <Label htmlFor="assuntos-lista-text">
                  Lista de assuntos (cole direto do edital)
                </Label>
                <Textarea
                  id="assuntos-lista-text"
                  rows={5}
                  placeholder="LÍNGUA PORTUGUESA: 1 Compreensão e interpretação de textos de gêneros variados. 2 Reconhecimento de tipos e gêneros textuais. 3 Domínio da ortografia oficial..."
                  value={assuntosListaText}
                  onChange={(e) => setAssuntosListaText(e.target.value)}
                />
              </div>

              {parsedAssuntosPreview.length > 0 && (
                <div className="space-y-1 rounded-lg border bg-muted/30 p-3 text-xs">
                  <div className="font-semibold">
                    {parsedAssuntosPreview.length} assunto(s) detectado(s):
                  </div>
                  <ul className="max-h-40 list-disc space-y-0.5 overflow-y-auto pl-5 text-muted-foreground">
                    {parsedAssuntosPreview.map((item, idx) => (
                      <li key={idx}>{item.titulo}</li>
                    ))}
                  </ul>
                </div>
              )}

              <DialogFooter className="pt-2">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setAddAssuntoModalOpen(false)}
                >
                  Cancelar
                </Button>
                <Button
                  type="button"
                  disabled={
                    parsedAssuntosPreview.length === 0 ||
                    importAssuntosLista.isPending
                  }
                  onClick={() => importAssuntosLista.mutate()}
                >
                  {importAssuntosLista.isPending ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <ListPlus className="h-4 w-4" />
                  )}
                  Importar {parsedAssuntosPreview.length} Assunto(s)
                </Button>
              </DialogFooter>
            </TabsContent>
          </Tabs>
        </DialogContent>
      </Dialog>
      <EditMateriaModal
        materia={materia}
        open={editMateriaModalOpen}
        onOpenChange={setEditMateriaModalOpen}
        concursos={concursos}
        onSaved={(updated) => {
          const nextMaterias = allMaterias.map((m) =>
            m.id === updated.id ? updated : m,
          );
          queryClient.setQueryData<Materia[]>(["materias"], nextMaterias);
          const nextSlug = buildMateriaSlugMap(nextMaterias).get(updated.id);
          if (nextSlug && nextSlug !== materiaSlug) {
            navigate(`/estudo/${nextSlug}`, { replace: true });
          }
        }}
      />
    </div>
  );
}
