import { useEffect, useMemo, useState, type FormEvent, type ReactNode } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  BookOpen,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  ExternalLink,
  FileText,
  Library,
  ListTree,
  Loader2,
  PanelRightClose,
  PanelRightOpen,
  Pencil,
  Play,
  Plus,
  Save,
  Search,
  SlidersHorizontal,
  Sparkles,
  Trash2,
  X,
} from "lucide-react";
import { Link, useNavigate } from "react-router-dom";
import { toast } from "sonner";
import { ActivityIcon } from "@/components/ui/activity-icons";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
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
import {
  filterConcursoStudyContent,
  isSafeHttpUrl,
  normalizeStudyReferences,
  STUDY_REFERENCE_LABELS,
  type StudyMateriaGroup,
} from "@/features/concursos/studyHelpers";
import {
  generateActivityContent,
  generateStudyContent,
  type GeneratedFlashcard,
  type GeneratedFlipcard,
  type GeneratedQuiz,
  type GeneratedQuizEscrito,
} from "@/lib/edgeFunctions";
import { hasAssuntoStudyContent } from "@/lib/studyContext";
import { supabase } from "@/lib/supabase";
import { cn } from "@/lib/utils";
import type {
  Assunto,
  AtividadeNivel,
  AtividadeTipo,
  ConteudoProgramatico,
  Flashcard,
  Flipcard,
  Materia,
  Questao,
  StudyReference,
  StudyReferenceTipo,
} from "@/types/database";

const CONTENT_LIST_STORAGE_KEY = "xilas_study_content_list_collapsed";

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

type StudyTab = "resumo" | "conteudo_completo" | "referencias" | "atividades";

function isMissingStudyColumnsError(error: unknown): boolean {
  const msg = error instanceof Error ? error.message : String(error ?? "");
  const lower = msg.toLowerCase();
  return (
    (lower.includes("column") || lower.includes("schema cache")) &&
    (lower.includes("resumo") ||
      lower.includes("conteudo_completo") ||
      lower.includes("referencias"))
  );
}

export interface StudyWorkspaceProps {
  backTo: string;
  backLabel: string;
  title: string;
  titleLeading?: ReactNode;
  headerBadges?: ReactNode;
  headerActions?: ReactNode;
  concursoTitulo?: string;
  bancaExaminadora?: string;
  materias: Materia[];
  assuntos: Assunto[];
  flashcards: Pick<
    Flashcard,
    "id" | "materia_id" | "assunto_id" | "nivel" | "topicos"
  >[];
  flipcards: Pick<
    Flipcard,
    "id" | "materia_id" | "assunto_id" | "nivel" | "pergunta"
  >[];
  questoes: Pick<
    Questao,
    "id" | "materia_id" | "assunto_id" | "tipo" | "nivel" | "enunciado"
  >[];
  enabledActivities: AtividadeTipo[];
  selectedAssunto: Assunto | null;
  onSelectAssunto: (assuntoId: string) => void;
  getMateriaHref: (materiaId: string) => string;
  invalidateKeysOnAssuntoChange: Array<readonly unknown[]>;
  invalidateKeysOnActivityChange: Array<readonly unknown[]>;
  emptyStateExtraActions?: ReactNode;
  // Optional: Conteúdos do Edital com flag "Preparar" para a IA (Antigravity)
  unlinkedConteudos?: ConteudoProgramatico[];
  onTogglePrepararIa?: (item: ConteudoProgramatico) => void;
  onPrepararTodosIa?: () => void;
  togglingConteudoId?: string | null;
  preparingAllIa?: boolean;
}

export function StudyWorkspace({
  backTo,
  backLabel,
  title,
  titleLeading,
  headerBadges,
  headerActions,
  concursoTitulo = "",
  bancaExaminadora = "",
  materias,
  assuntos,
  flashcards,
  flipcards,
  questoes,
  enabledActivities,
  selectedAssunto,
  onSelectAssunto,
  getMateriaHref,
  invalidateKeysOnAssuntoChange,
  invalidateKeysOnActivityChange,
  emptyStateExtraActions,
  unlinkedConteudos = [],
  onTogglePrepararIa,
  onPrepararTodosIa,
  togglingConteudoId = null,
  preparingAllIa = false,
}: StudyWorkspaceProps) {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { user } = useAuth();

  const [activeTab, setActiveTab] = useState<StudyTab>("resumo");
  const [search, setSearch] = useState("");
  const [collapsedMaterias, setCollapsedMaterias] = useState<
    Record<string, boolean>
  >({});
  const [desktopListCollapsed, setDesktopListCollapsed] = useState(() => {
    try {
      return localStorage.getItem(CONTENT_LIST_STORAGE_KEY) === "true";
    } catch {
      return false;
    }
  });
  const [mobileListOpen, setMobileListOpen] = useState(false);

  const toggleDesktopListCollapsed = () => {
    setDesktopListCollapsed((prev) => {
      const next = !prev;
      try {
        localStorage.setItem(CONTENT_LIST_STORAGE_KEY, String(next));
      } catch {
        // ignore storage failures
      }
      return next;
    });
  };

  const handleSelectAssunto = (assuntoId: string) => {
    onSelectAssunto(assuntoId);
    setMobileListOpen(false);
  };

  useEffect(() => {
    if (!mobileListOpen) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setMobileListOpen(false);
    };
    window.addEventListener("keydown", handleKeyDown);

    const mediaQuery =
      typeof window !== "undefined" && typeof window.matchMedia === "function"
        ? window.matchMedia("(min-width: 1024px)")
        : null;
    const handleMediaChange = (e: MediaQueryListEvent) => {
      if (e.matches) setMobileListOpen(false);
    };
    if (mediaQuery) {
      if (typeof mediaQuery.addEventListener === "function") {
        mediaQuery.addEventListener("change", handleMediaChange);
      } else if (typeof mediaQuery.addListener === "function") {
        mediaQuery.addListener(handleMediaChange);
      }
    }

    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener("keydown", handleKeyDown);
      if (mediaQuery) {
        if (typeof mediaQuery.removeEventListener === "function") {
          mediaQuery.removeEventListener("change", handleMediaChange);
        } else if (typeof mediaQuery.removeListener === "function") {
          mediaQuery.removeListener(handleMediaChange);
        }
      }
    };
  }, [mobileListOpen]);

  // Manual editing state
  const [isEditing, setIsEditing] = useState(false);
  const [draftDescricao, setDraftDescricao] = useState("");
  const [draftResumo, setDraftResumo] = useState("");
  const [draftConteudoCompleto, setDraftConteudoCompleto] = useState("");
  const [draftReferencias, setDraftReferencias] = useState<StudyReference[]>(
    [],
  );
  const [migrationMissingWarning, setMigrationMissingWarning] = useState(false);

  // AI study & activity generation state
  const [generatingStudy, setGeneratingStudy] = useState(false);
  const [aiConfigModalOpen, setAiConfigModalOpen] = useState(false);
  const [aiNivel, setAiNivel] = useState<AtividadeNivel>("intermediario");
  const [aiQuantidade, setAiQuantidade] = useState(5);
  const [aiLoading, setAiLoading] = useState<string | null>(null);

  // Inline new assunto state
  const [addingAssuntoForMateriaId, setAddingAssuntoForMateriaId] = useState<
    string | null
  >(null);
  const [newAssuntoTitle, setNewAssuntoTitle] = useState("");
  const [newAssuntoDesc, setNewAssuntoDesc] = useState("");

  const visibleAssuntoAtividades = useMemo(
    () =>
      ASSUNTO_ATIVIDADES.filter((a) => enabledActivities.includes(a.tipo)),
    [enabledActivities],
  );

  const materiaGroups: StudyMateriaGroup[] = useMemo(() => {
    const byMateria = new Map<string, Assunto[]>();
    for (const a of assuntos) {
      const list = byMateria.get(a.materia_id) ?? [];
      list.push(a);
      byMateria.set(a.materia_id, list);
    }
    return materias.map((materia) => ({
      materia,
      assuntos: byMateria.get(materia.id) ?? [],
    }));
  }, [materias, assuntos]);

  const { groups: filteredGroups, unlinkedConteudos: filteredUnlinked } =
    useMemo(
      () =>
        filterConcursoStudyContent(materiaGroups, unlinkedConteudos, search),
      [materiaGroups, unlinkedConteudos, search],
    );

  const selectedMateria = useMemo(() => {
    if (!selectedAssunto) return null;
    return materias.find((m) => m.id === selectedAssunto.materia_id) ?? null;
  }, [selectedAssunto, materias]);

  const activityTotalByAssunto = useMemo(() => {
    const map = new Map<string, number>();
    const inc = (assuntoId: string | null) => {
      if (!assuntoId) return;
      map.set(assuntoId, (map.get(assuntoId) ?? 0) + 1);
    };
    for (const fc of flashcards) inc(fc.assunto_id);
    for (const fl of flipcards) inc(fl.assunto_id);
    for (const q of questoes) inc(q.assunto_id);
    return map;
  }, [flashcards, flipcards, questoes]);

  const itemCountsMap = useMemo(() => {
    const map = new Map<string, number>();
    const inc = (
      assuntoId: string | null,
      tipo: AssuntoAtividadeTipo,
      nivel: AtividadeNivel,
    ) => {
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

  const progressStats = useMemo(() => {
    const total = assuntos.length;
    const withContent = assuntos.filter((a) =>
      hasAssuntoStudyContent(a),
    ).length;
    return { total, withContent };
  }, [assuntos]);

  const queuedIaCount = useMemo(
    () => unlinkedConteudos.filter((c) => Boolean(c.preparar_ia)).length,
    [unlinkedConteudos],
  );
  const allUnlinkedQueued =
    unlinkedConteudos.length > 0 && queuedIaCount === unlinkedConteudos.length;

  // Sync drafts when switching assunto
  useEffect(() => {
    setIsEditing(false);
    setDraftDescricao(selectedAssunto?.descricao ?? "");
    setDraftResumo(selectedAssunto?.resumo ?? "");
    setDraftConteudoCompleto(selectedAssunto?.conteudo_completo ?? "");
    setDraftReferencias(normalizeStudyReferences(selectedAssunto?.referencias));
  }, [
    selectedAssunto?.id,
    selectedAssunto?.descricao,
    selectedAssunto?.resumo,
    selectedAssunto?.conteudo_completo,
    selectedAssunto?.referencias,
  ]);

  const invalidateAssuntoQueries = () => {
    for (const key of invalidateKeysOnAssuntoChange) {
      queryClient.invalidateQueries({ queryKey: key });
    }
  };

  const invalidateActivityQueries = (materiaId: string) => {
    for (const key of invalidateKeysOnActivityChange) {
      queryClient.invalidateQueries({ queryKey: key });
    }
    queryClient.invalidateQueries({ queryKey: ["flashcards", materiaId] });
    queryClient.invalidateQueries({ queryKey: ["flipcards", materiaId] });
    queryClient.invalidateQueries({ queryKey: ["questoes", materiaId] });
    queryClient.invalidateQueries({ queryKey: ["estudo-counts"] });
  };

  const saveContentMutation = useMutation({
    mutationFn: async (payload: {
      assuntoId: string;
      descricao: string;
      resumo: string;
      conteudo_completo: string;
      referencias: StudyReference[];
    }) => {
      const cleanRefs = payload.referencias
        .map((r) => ({
          titulo: r.titulo.trim(),
          tipo: r.tipo,
          autor_ou_orgao: (r.autor_ou_orgao ?? "").trim(),
          url: isSafeHttpUrl(r.url ?? "") ? (r.url ?? "").trim() : "",
          observacao: (r.observacao ?? "").trim(),
        }))
        .filter((r) => r.titulo.length > 0);

      const { error } = await supabase
        .from("assuntos")
        .update({
          descricao: payload.descricao.trim(),
          resumo: payload.resumo,
          conteudo_completo: payload.conteudo_completo,
          referencias: cleanRefs,
        })
        .eq("id", payload.assuntoId);

      if (error) throw error;
      return cleanRefs;
    },
    onSuccess: (cleanRefs) => {
      setMigrationMissingWarning(false);
      setDraftReferencias(cleanRefs);
      setIsEditing(false);
      invalidateAssuntoQueries();
      toast.success("Conteúdo do assunto salvo!");
    },
    onError: (err) => {
      if (isMissingStudyColumnsError(err)) {
        setMigrationMissingWarning(true);
        toast.error(
          "Colunas de estudo ainda não existem no banco. Execute `npm run db:push` para aplicar a migration 202612090001_assunto_study_content.sql.",
        );
        return;
      }
      toast.error(
        err instanceof Error
          ? err.message
          : "Erro ao salvar conteúdo do assunto.",
      );
    },
  });

  const handleGenerateStudy = async () => {
    if (!selectedAssunto || !selectedMateria) return;
    const hasExisting =
      Boolean(selectedAssunto.resumo?.trim()) ||
      Boolean(selectedAssunto.conteudo_completo?.trim()) ||
      normalizeStudyReferences(selectedAssunto.referencias).length > 0;

    if (
      hasExisting &&
      !window.confirm(
        `Já existe material salvo para "${selectedAssunto.titulo}". Deseja gerar um novo conteúdo com IA e substituir o atual?`,
      )
    ) {
      return;
    }

    setGeneratingStudy(true);
    try {
      const generated = await generateStudyContent({
        concurso_titulo: concursoTitulo,
        banca_examinadora: bancaExaminadora,
        materia_nome: selectedMateria.nome,
        assunto_titulo: selectedAssunto.titulo,
        assunto_descricao: selectedAssunto.descricao ?? "",
      });

      const cleanRefs = normalizeStudyReferences(generated.referencias);
      setDraftResumo(generated.resumo);
      setDraftConteudoCompleto(generated.conteudo_completo);
      setDraftReferencias(cleanRefs);

      const { error } = await supabase
        .from("assuntos")
        .update({
          resumo: generated.resumo,
          conteudo_completo: generated.conteudo_completo,
          referencias: cleanRefs,
        })
        .eq("id", selectedAssunto.id);

      if (error) {
        if (isMissingStudyColumnsError(error)) {
          setMigrationMissingWarning(true);
          setIsEditing(true);
          toast.warning(
            "Conteúdo gerado pela IA! Porém, o banco ainda não tem as colunas novas — aplique a migration para salvar.",
          );
          return;
        }
        throw error;
      }

      setMigrationMissingWarning(false);
      setIsEditing(false);
      invalidateAssuntoQueries();
      toast.success("Material de estudo gerado e salvo com IA!");
    } catch (err) {
      toast.error(
        err instanceof Error
          ? err.message
          : "Erro ao gerar conteúdo de estudo com IA.",
      );
    } finally {
      setGeneratingStudy(false);
    }
  };

  const handleGenerateActivity = async (
    tipo: AssuntoAtividadeTipo,
    assunto: Assunto,
    targetNivel: AtividadeNivel,
  ) => {
    if (!user || !selectedMateria) return;
    const loadKey = `${tipo}-${assunto.id}-${targetNivel}`;
    const qtd = Math.min(Math.max(Number(aiQuantidade) || 5, 1), 15);
    setAiLoading(loadKey);

    try {
      if (tipo === "flashcard") {
        const existingItems = flashcards
          .filter(
            (f) => f.assunto_id === assunto.id && f.nivel === targetNivel,
          )
          .map((f) => f.topicos.join(" | "));
        const res = await generateActivityContent<GeneratedFlashcard>({
          tipo: "flashcard",
          materia_nome: selectedMateria.nome,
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
        const { error } = await supabase.from("flashcards").insert(
          res.items.map((item) => ({
            user_id: user.id,
            materia_id: selectedMateria.id,
            assunto_id: assunto.id,
            nivel: targetNivel,
            topicos: item.topicos,
          })),
        );
        if (error) throw error;
        toast.success(`${res.items.length} flashcard(s) gerado(s)!`);
      } else if (tipo === "flipcard") {
        const existingItems = flipcards
          .filter(
            (f) => f.assunto_id === assunto.id && f.nivel === targetNivel,
          )
          .map((f) => f.pergunta);
        const res = await generateActivityContent<GeneratedFlipcard>({
          tipo: "flipcard",
          materia_nome: selectedMateria.nome,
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
        const { error } = await supabase.from("flipcards").insert(
          res.items.map((item) => ({
            user_id: user.id,
            materia_id: selectedMateria.id,
            assunto_id: assunto.id,
            nivel: targetNivel,
            pergunta: item.pergunta,
            resposta: item.resposta,
          })),
        );
        if (error) throw error;
        toast.success(`${res.items.length} flipcard(s) gerado(s)!`);
      } else if (tipo === "quiz") {
        const existingItems = questoes
          .filter(
            (q) =>
              q.assunto_id === assunto.id &&
              q.tipo === "multipla_escolha" &&
              q.nivel === targetNivel,
          )
          .map((q) => q.enunciado);
        const res = await generateActivityContent<GeneratedQuiz>({
          tipo: "quiz",
          materia_nome: selectedMateria.nome,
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
          toast.info("Nenhuma questão de Quiz inédita retornada pela IA.");
          return;
        }
        const { error } = await supabase.from("questoes").insert(
          res.items.map((item) => ({
            user_id: user.id,
            materia_id: selectedMateria.id,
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
        if (error) throw error;
        toast.success(`${res.items.length} questão(ões) de Quiz gerada(s)!`);
      } else {
        const existingItems = questoes
          .filter(
            (q) =>
              q.assunto_id === assunto.id &&
              q.tipo === "escrita" &&
              q.nivel === targetNivel,
          )
          .map((q) => q.enunciado);
        const res = await generateActivityContent<GeneratedQuizEscrito>({
          tipo: "quiz_escrito",
          materia_nome: selectedMateria.nome,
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
        const { error } = await supabase.from("questoes").insert(
          res.items.map((item) => ({
            user_id: user.id,
            materia_id: selectedMateria.id,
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
        if (error) throw error;
        toast.success(
          `${res.items.length} questão(ões) de Quiz Escrito gerada(s)!`,
        );
      }

      invalidateActivityQueries(selectedMateria.id);
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : "Erro ao gerar atividade com IA.",
      );
    } finally {
      setAiLoading(null);
    }
  };

  const createAssuntoInline = useMutation({
    mutationFn: async (materiaId: string) => {
      if (!user) throw new Error("Usuário não autenticado.");
      const existingCount = assuntos.filter(
        (a) => a.materia_id === materiaId,
      ).length;
      const { data, error } = await supabase
        .from("assuntos")
        .insert({
          user_id: user.id,
          materia_id: materiaId,
          titulo: newAssuntoTitle.trim(),
          descricao: newAssuntoDesc.trim(),
          ordem: existingCount,
        })
        .select("id")
        .single();
      if (error || !data) throw error ?? new Error("Erro ao criar assunto.");
      return data.id as string;
    },
    onSuccess: (createdId) => {
      setAddingAssuntoForMateriaId(null);
      setNewAssuntoTitle("");
      setNewAssuntoDesc("");
      invalidateAssuntoQueries();
      queryClient.invalidateQueries({ queryKey: ["estudo-counts"] });
      handleSelectAssunto(createdId);
      toast.success("Assunto adicionado!");
    },
    onError: (err) => {
      toast.error(
        err instanceof Error ? err.message : "Erro ao criar assunto.",
      );
    },
  });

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

  const handleStartEdit = () => {
    setDraftDescricao(selectedAssunto?.descricao ?? "");
    setDraftResumo(selectedAssunto?.resumo ?? "");
    setDraftConteudoCompleto(selectedAssunto?.conteudo_completo ?? "");
    setDraftReferencias(normalizeStudyReferences(selectedAssunto?.referencias));
    setIsEditing(true);
  };

  const handleCancelEdit = () => {
    setDraftDescricao(selectedAssunto?.descricao ?? "");
    setDraftResumo(selectedAssunto?.resumo ?? "");
    setDraftConteudoCompleto(selectedAssunto?.conteudo_completo ?? "");
    setDraftReferencias(normalizeStudyReferences(selectedAssunto?.referencias));
    setIsEditing(false);
  };

  const handleSaveEdit = () => {
    if (!selectedAssunto) return;
    saveContentMutation.mutate({
      assuntoId: selectedAssunto.id,
      descricao: draftDescricao.trim(),
      resumo: draftResumo,
      conteudo_completo: draftConteudoCompleto,
      referencias: draftReferencias,
    });
  };

  const addDraftReference = () => {
    setDraftReferencias((prev) => [
      ...prev,
      {
        titulo: "",
        tipo: "site",
        autor_ou_orgao: "",
        url: "",
        observacao: "",
      },
    ]);
  };

  const updateDraftReference = (
    idx: number,
    patch: Partial<StudyReference>,
  ) => {
    setDraftReferencias((prev) =>
      prev.map((ref, i) => (i === idx ? { ...ref, ...patch } : ref)),
    );
  };

  const removeDraftReference = (idx: number) => {
    setDraftReferencias((prev) => prev.filter((_, i) => i !== idx));
  };

  const viewResumo = isEditing
    ? draftResumo
    : (selectedAssunto?.resumo ?? draftResumo);
  const viewConteudoCompleto = isEditing
    ? draftConteudoCompleto
    : (selectedAssunto?.conteudo_completo ?? draftConteudoCompleto);
  const viewReferencias = isEditing
    ? draftReferencias
    : normalizeStudyReferences(
        selectedAssunto?.referencias ?? draftReferencias,
      );

  return (
    <div className="space-y-6">
      {/* Cabeçalho */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-start gap-3">
          <Button variant="ghost" size="icon" asChild className="mt-0.5 shrink-0">
            <Link to={backTo} aria-label={backLabel}>
              <ArrowLeft className="h-4 w-4" />
            </Link>
          </Button>
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              {titleLeading}
              <h1 className="text-2xl font-bold tracking-tight">{title}</h1>
            </div>
            <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
              {headerBadges}
              <Badge variant="outline" className="gap-1 font-normal">
                <CheckCircle2 className="h-3 w-3 text-emerald-600" />
                {progressStats.withContent}/{progressStats.total} assuntos com conteúdo
              </Badge>
            </div>
          </div>
        </div>

        {headerActions && <div className="shrink-0">{headerActions}</div>}
      </div>

      {migrationMissingWarning && (
        <Alert variant="warning">
          <AlertTriangle className="h-4 w-4" />
          <AlertTitle>Atualização de banco necessária</AlertTitle>
          <AlertDescription className="text-xs">
            Para salvar resumo, conteúdo completo e referências no Supabase,
            aplique a migration{" "}
            <code>202612090001_assunto_study_content.sql</code>.
          </AlertDescription>
        </Alert>
      )}

      {/* Layout de 2 colunas: Conteúdo (Esquerda) + Lista do Conteúdo (Direita) */}
      <div className="flex flex-col gap-6 lg:flex-row lg:items-start">
        {/* ÁREA DO CONTEÚDO DO ASSUNTO (ESQUERDA) */}
        <section className="order-2 min-w-0 flex-1 space-y-4 lg:order-1">
          {!selectedAssunto || !selectedMateria ? (
            <Card className="border-dashed">
              <CardContent className="flex flex-col items-center justify-center py-14 text-center">
                <BookOpen className="mb-3 h-10 w-10 text-primary/70" />
                <h2 className="text-lg font-semibold">
                  Selecione ou prepare um assunto para estudar
                </h2>
                <p className="mt-1 max-w-md text-sm text-muted-foreground">
                  {unlinkedConteudos.length > 0
                    ? "Clique em \"Preparar\" na lista à direita para sinalizar quais conteúdos do edital a IA (Antigravity) deve criar."
                    : materias.length > 0
                      ? "Adicione um assunto na lista à direita para começar a estudar."
                      : "Ainda não há matérias ou assuntos vinculados."}
                </p>
                <div className="mt-5 flex flex-wrap justify-center gap-2">
                  {unlinkedConteudos.length > 0 && onPrepararTodosIa && (
                    <Button
                      type="button"
                      onClick={onPrepararTodosIa}
                      disabled={preparingAllIa || allUnlinkedQueued}
                    >
                      {preparingAllIa ? (
                        <Loader2 className="h-4 w-4 animate-spin" />
                      ) : (
                        <Sparkles className="h-4 w-4" />
                      )}
                      {allUnlinkedQueued
                        ? "Todos já sinalizados para a IA"
                        : `Sinalizar conteúdos para a IA (${unlinkedConteudos.length - queuedIaCount})`}
                    </Button>
                  )}
                  {emptyStateExtraActions}
                </div>
              </CardContent>
            </Card>
          ) : (
            <Card>
              <CardHeader className="space-y-3 border-b pb-4">
                <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                  <div className="min-w-0 flex-1 space-y-1.5">
                    <Link
                      to={getMateriaHref(selectedMateria.id)}
                      className="inline-flex items-center gap-1.5 rounded-full border bg-muted/40 px-2.5 py-0.5 text-xs font-medium hover:border-primary/60 hover:text-primary"
                    >
                      <span
                        className="h-2.5 w-2.5 rounded-full"
                        style={{ backgroundColor: selectedMateria.cor }}
                      />
                      {selectedMateria.nome}
                    </Link>
                    <CardTitle className="text-xl leading-snug">
                      {selectedAssunto.titulo}
                    </CardTitle>
                    {isEditing ? (
                      <div className="space-y-1.5 pt-1">
                        <Label htmlFor="draft-descricao" className="text-xs">
                          Descrição (suporta Markdown)
                        </Label>
                        <Textarea
                          id="draft-descricao"
                          rows={4}
                          value={draftDescricao}
                          onChange={(e) => setDraftDescricao(e.target.value)}
                          placeholder="- **Ponto-chave:** explicação objetiva..."
                          className="font-mono text-xs"
                        />
                      </div>
                    ) : (
                      selectedAssunto.descricao &&
                      selectedAssunto.descricao.trim() !==
                        selectedAssunto.titulo.trim() && (
                        <div className="mt-2 rounded-lg border bg-muted/25 px-3.5 py-2.5">
                          <StudyMarkdown
                            content={selectedAssunto.descricao}
                            compact
                          />
                        </div>
                      )
                    )}
                  </div>

                  <div className="flex shrink-0 flex-wrap items-center gap-2">
                    <Button
                      type="button"
                      size="sm"
                      onClick={handleGenerateStudy}
                      disabled={generatingStudy || saveContentMutation.isPending}
                    >
                      {generatingStudy ? (
                        <Loader2 className="h-4 w-4 animate-spin" />
                      ) : (
                        <Sparkles className="h-4 w-4" />
                      )}
                      Gerar com IA
                    </Button>

                    {!isEditing ? (
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={handleStartEdit}
                      >
                        <Pencil className="h-4 w-4" />
                        Editar
                      </Button>
                    ) : (
                      <>
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          onClick={handleCancelEdit}
                          disabled={saveContentMutation.isPending}
                        >
                          <X className="h-4 w-4" />
                          Cancelar
                        </Button>
                        <Button
                          type="button"
                          size="sm"
                          onClick={handleSaveEdit}
                          disabled={saveContentMutation.isPending}
                        >
                          {saveContentMutation.isPending ? (
                            <Loader2 className="h-4 w-4 animate-spin" />
                          ) : (
                            <Save className="h-4 w-4" />
                          )}
                          Salvar
                        </Button>
                      </>
                    )}
                  </div>
                </div>
              </CardHeader>

              <CardContent className="pt-4">
                <Tabs
                  value={activeTab}
                  onValueChange={(v) => setActiveTab(v as StudyTab)}
                >
                  <TabsList className="flex h-auto flex-wrap justify-start">
                    <TabsTrigger value="resumo">Resumo</TabsTrigger>
                    <TabsTrigger value="conteudo_completo">
                      Conteúdo completo
                    </TabsTrigger>
                    <TabsTrigger value="referencias">
                      Referência do conteúdo
                      {viewReferencias.length > 0 && (
                        <span className="ml-1.5 text-[11px] opacity-75">
                          ({viewReferencias.length})
                        </span>
                      )}
                    </TabsTrigger>
                    <TabsTrigger value="atividades">
                      Área das atividades
                      {(activityTotalByAssunto.get(selectedAssunto.id) ?? 0) >
                        0 && (
                        <span className="ml-1.5 text-[11px] opacity-75">
                          ({activityTotalByAssunto.get(selectedAssunto.id)})
                        </span>
                      )}
                    </TabsTrigger>
                  </TabsList>

                  {/* TAB: RESUMO */}
                  <TabsContent value="resumo" className="space-y-4 pt-4">
                    {isEditing ? (
                      <div className="space-y-2">
                        <Label htmlFor="draft-resumo">
                          Resumo do assunto (suporta Markdown)
                        </Label>
                        <Textarea
                          id="draft-resumo"
                          rows={10}
                          value={draftResumo}
                          onChange={(e) => setDraftResumo(e.target.value)}
                          placeholder="## Pontos principais&#10;- **Conceito-chave:** explicação direta..."
                          className="font-mono text-xs"
                        />
                        <div className="flex justify-end gap-2 pt-2">
                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            onClick={handleCancelEdit}
                          >
                            Cancelar
                          </Button>
                          <Button
                            type="button"
                            size="sm"
                            onClick={handleSaveEdit}
                            disabled={saveContentMutation.isPending}
                          >
                            <Save className="h-4 w-4" />
                            Salvar
                          </Button>
                        </div>
                      </div>
                    ) : viewResumo.trim() ? (
                      <div className="space-y-6">
                        <StudyMarkdown content={viewResumo} />
                        <div className="flex justify-end border-t pt-4">
                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            onClick={() => setActiveTab("conteudo_completo")}
                          >
                            Ler conteúdo completo
                            <ArrowRight className="h-4 w-4" />
                          </Button>
                        </div>
                      </div>
                    ) : (
                      <div className="flex flex-col items-center justify-center rounded-lg border border-dashed px-4 py-12 text-center">
                        <FileText className="mb-3 h-9 w-9 text-muted-foreground/70" />
                        <h3 className="font-semibold">
                          Nenhum resumo cadastrado ainda
                        </h3>
                        <p className="mt-1 max-w-sm text-sm text-muted-foreground">
                          Gere automaticamente resumo, conteúdo completo e
                          referências com IA ou escreva manualmente.
                        </p>
                        <div className="mt-4 flex flex-wrap justify-center gap-2">
                          <Button
                            type="button"
                            size="sm"
                            onClick={handleGenerateStudy}
                            disabled={generatingStudy}
                          >
                            {generatingStudy ? (
                              <Loader2 className="h-4 w-4 animate-spin" />
                            ) : (
                              <Sparkles className="h-4 w-4" />
                            )}
                            Gerar com IA
                          </Button>
                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            onClick={handleStartEdit}
                          >
                            <Pencil className="h-4 w-4" />
                            Escrever manualmente
                          </Button>
                        </div>
                      </div>
                    )}
                  </TabsContent>

                  {/* TAB: CONTEÚDO COMPLETO */}
                  <TabsContent
                    value="conteudo_completo"
                    className="space-y-4 pt-4"
                  >
                    {isEditing ? (
                      <div className="space-y-2">
                        <Label htmlFor="draft-conteudo-completo">
                          Conteúdo completo (suporta Markdown, tabelas e listas)
                        </Label>
                        <Textarea
                          id="draft-conteudo-completo"
                          rows={16}
                          value={draftConteudoCompleto}
                          onChange={(e) =>
                            setDraftConteudoCompleto(e.target.value)
                          }
                          placeholder="## Introdução&#10;Explicação completa do assunto..."
                          className="font-mono text-xs"
                        />
                        <div className="flex justify-end gap-2 pt-2">
                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            onClick={handleCancelEdit}
                          >
                            Cancelar
                          </Button>
                          <Button
                            type="button"
                            size="sm"
                            onClick={handleSaveEdit}
                            disabled={saveContentMutation.isPending}
                          >
                            <Save className="h-4 w-4" />
                            Salvar
                          </Button>
                        </div>
                      </div>
                    ) : viewConteudoCompleto.trim() ? (
                      <div className="space-y-6">
                        <StudyMarkdown content={viewConteudoCompleto} />
                        <div className="flex justify-end border-t pt-4">
                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            onClick={() => setActiveTab("atividades")}
                          >
                            Ir para área das atividades
                            <ArrowRight className="h-4 w-4" />
                          </Button>
                        </div>
                      </div>
                    ) : (
                      <div className="flex flex-col items-center justify-center rounded-lg border border-dashed px-4 py-12 text-center">
                        <BookOpen className="mb-3 h-9 w-9 text-muted-foreground/70" />
                        <h3 className="font-semibold">
                          Conteúdo completo ainda não preenchido
                        </h3>
                        <p className="mt-1 max-w-sm text-sm text-muted-foreground">
                          Use a IA para gerar uma aula estruturada com exemplos
                          e tabelas ou adicione suas próprias anotações.
                        </p>
                        <div className="mt-4 flex flex-wrap justify-center gap-2">
                          <Button
                            type="button"
                            size="sm"
                            onClick={handleGenerateStudy}
                            disabled={generatingStudy}
                          >
                            {generatingStudy ? (
                              <Loader2 className="h-4 w-4 animate-spin" />
                            ) : (
                              <Sparkles className="h-4 w-4" />
                            )}
                            Gerar com IA
                          </Button>
                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            onClick={handleStartEdit}
                          >
                            <Pencil className="h-4 w-4" />
                            Escrever manualmente
                          </Button>
                        </div>
                      </div>
                    )}
                  </TabsContent>

                  {/* TAB: REFERÊNCIA DO CONTEÚDO */}
                  <TabsContent value="referencias" className="space-y-4 pt-4">
                    {isEditing ? (
                      <div className="space-y-3">
                        <div className="flex items-center justify-between">
                          <Label>Referências bibliográficas e legais</Label>
                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            onClick={addDraftReference}
                          >
                            <Plus className="h-4 w-4" />
                            Adicionar referência
                          </Button>
                        </div>

                        {draftReferencias.length === 0 ? (
                          <p className="rounded-lg border border-dashed p-6 text-center text-sm text-muted-foreground">
                            Nenhuma referência adicionada. Clique em
                            &ldquo;Adicionar referência&rdquo; acima.
                          </p>
                        ) : (
                          <div className="space-y-3">
                            {draftReferencias.map((ref, idx) => (
                              <div
                                key={idx}
                                className="space-y-2.5 rounded-lg border bg-muted/20 p-3"
                              >
                                <div className="flex items-center justify-between gap-2">
                                  <span className="text-xs font-semibold text-muted-foreground">
                                    Referência #{idx + 1}
                                  </span>
                                  <Button
                                    type="button"
                                    variant="ghost"
                                    size="icon"
                                    className="h-7 w-7 text-destructive"
                                    onClick={() => removeDraftReference(idx)}
                                    aria-label="Remover referência"
                                  >
                                    <Trash2 className="h-3.5 w-3.5" />
                                  </Button>
                                </div>
                                <div className="grid gap-2.5 sm:grid-cols-3">
                                  <div className="space-y-1 sm:col-span-2">
                                    <Label className="text-xs">Título *</Label>
                                    <Input
                                      value={ref.titulo}
                                      onChange={(e) =>
                                        updateDraftReference(idx, {
                                          titulo: e.target.value,
                                        })
                                      }
                                      placeholder="Ex.: Lei Complementar nº 179/2021"
                                    />
                                  </div>
                                  <div className="space-y-1">
                                    <Label className="text-xs">Tipo</Label>
                                    <NativeSelect
                                      value={ref.tipo}
                                      onChange={(e) =>
                                        updateDraftReference(idx, {
                                          tipo: e.target
                                            .value as StudyReferenceTipo,
                                        })
                                      }
                                    >
                                      {(
                                        Object.keys(
                                          STUDY_REFERENCE_LABELS,
                                        ) as StudyReferenceTipo[]
                                      ).map((t) => (
                                        <option key={t} value={t}>
                                          {STUDY_REFERENCE_LABELS[t]}
                                        </option>
                                      ))}
                                    </NativeSelect>
                                  </div>
                                </div>
                                <div className="grid gap-2.5 sm:grid-cols-2">
                                  <div className="space-y-1">
                                    <Label className="text-xs">
                                      Autor / Órgão
                                    </Label>
                                    <Input
                                      value={ref.autor_ou_orgao ?? ""}
                                      onChange={(e) =>
                                        updateDraftReference(idx, {
                                          autor_ou_orgao: e.target.value,
                                        })
                                      }
                                      placeholder="Ex.: Presidência da República"
                                    />
                                  </div>
                                  <div className="space-y-1">
                                    <Label className="text-xs">
                                      Link oficial (https://)
                                    </Label>
                                    <Input
                                      type="url"
                                      value={ref.url ?? ""}
                                      onChange={(e) =>
                                        updateDraftReference(idx, {
                                          url: e.target.value,
                                        })
                                      }
                                      placeholder="https://www.planalto.gov.br"
                                    />
                                  </div>
                                </div>
                                <div className="space-y-1">
                                  <Label className="text-xs">Observação</Label>
                                  <Input
                                    value={ref.observacao ?? ""}
                                    onChange={(e) =>
                                      updateDraftReference(idx, {
                                        observacao: e.target.value,
                                      })
                                    }
                                    placeholder="Ex.: Foco nos arts. 1º a 6º"
                                  />
                                </div>
                              </div>
                            ))}
                          </div>
                        )}

                        <div className="flex justify-end gap-2 pt-2">
                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            onClick={handleCancelEdit}
                          >
                            Cancelar
                          </Button>
                          <Button
                            type="button"
                            size="sm"
                            onClick={handleSaveEdit}
                            disabled={saveContentMutation.isPending}
                          >
                            <Save className="h-4 w-4" />
                            Salvar
                          </Button>
                        </div>
                      </div>
                    ) : viewReferencias.length > 0 ? (
                      <div className="space-y-3">
                        {viewReferencias.map((ref, idx) => (
                          <div
                            key={`${ref.titulo}-${idx}`}
                            className="flex flex-col gap-2 rounded-lg border p-3.5 sm:flex-row sm:items-start sm:justify-between"
                          >
                            <div className="space-y-1">
                              <div className="flex flex-wrap items-center gap-2">
                                <Badge variant="secondary" className="text-[11px]">
                                  {STUDY_REFERENCE_LABELS[ref.tipo]}
                                </Badge>
                                <span className="text-sm font-medium">
                                  {ref.titulo}
                                </span>
                              </div>
                              {ref.autor_ou_orgao && (
                                <p className="text-xs text-muted-foreground">
                                  {ref.autor_ou_orgao}
                                </p>
                              )}
                              {ref.observacao && (
                                <p className="text-xs text-foreground/80">
                                  {ref.observacao}
                                </p>
                              )}
                            </div>

                            {ref.url && isSafeHttpUrl(ref.url) && (
                              <Button
                                variant="outline"
                                size="sm"
                                asChild
                                className="shrink-0"
                              >
                                <a
                                  href={ref.url}
                                  target="_blank"
                                  rel="noreferrer"
                                >
                                  <ExternalLink className="h-3.5 w-3.5" />
                                  Abrir fonte
                                </a>
                              </Button>
                            )}
                          </div>
                        ))}
                      </div>
                    ) : (
                      <div className="flex flex-col items-center justify-center rounded-lg border border-dashed px-4 py-12 text-center">
                        <Library className="mb-3 h-9 w-9 text-muted-foreground/70" />
                        <h3 className="font-semibold">
                          Nenhuma referência cadastrada
                        </h3>
                        <p className="mt-1 max-w-sm text-sm text-muted-foreground">
                          Adicione leis, livros, artigos ou portais oficiais de
                          apoio para este assunto.
                        </p>
                        <div className="mt-4 flex flex-wrap justify-center gap-2">
                          <Button
                            type="button"
                            size="sm"
                            onClick={handleGenerateStudy}
                            disabled={generatingStudy}
                          >
                            {generatingStudy ? (
                              <Loader2 className="h-4 w-4 animate-spin" />
                            ) : (
                              <Sparkles className="h-4 w-4" />
                            )}
                            Gerar com IA
                          </Button>
                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            onClick={() => {
                              handleStartEdit();
                              addDraftReference();
                            }}
                          >
                            <Plus className="h-4 w-4" />
                            Adicionar manualmente
                          </Button>
                        </div>
                      </div>
                    )}
                  </TabsContent>

                  {/* TAB: ÁREA DAS ATIVIDADES */}
                  <TabsContent value="atividades" className="space-y-4 pt-4">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="space-y-1.5">
                        <h3 className="text-sm font-semibold">
                          Atividades deste assunto
                        </h3>
                        <p className="text-xs text-muted-foreground">
                          Pratique os itens cadastrados ou gere novos com IA (
                          {aiQuantidade} itens • {LEVEL_LABELS[aiNivel]}).
                        </p>
                        {hasAssuntoStudyContent(selectedAssunto) ? (
                          <Badge
                            variant="secondary"
                            className="gap-1.5 border border-emerald-500/30 bg-emerald-500/10 text-[11px] font-normal text-emerald-700 dark:text-emerald-300"
                          >
                            <CheckCircle2 className="h-3 w-3" />
                            IA usando o conteúdo deste assunto como base
                          </Badge>
                        ) : (
                          <Badge
                            variant="outline"
                            className="text-[11px] font-normal text-muted-foreground"
                          >
                            Sem conteúdo base ainda — gere o resumo/conteúdo
                            para atividades mais precisas
                          </Badge>
                        )}
                      </div>
                      <div className="flex flex-wrap items-center gap-2">
                        <Tooltip
                          content={`Configurar geração IA (${aiQuantidade} itens • ${LEVEL_LABELS[aiNivel]})`}
                        >
                          <Button
                            type="button"
                            variant="outline"
                            size="icon"
                            className="h-8 w-8"
                            onClick={() => setAiConfigModalOpen(true)}
                            aria-label="Configuração da Geração de Atividades com IA"
                          >
                            <SlidersHorizontal className="h-4 w-4" />
                          </Button>
                        </Tooltip>
                        <Button variant="outline" size="sm" asChild>
                          <Link to={getMateriaHref(selectedMateria.id)}>
                            Gerenciar na Matéria
                          </Link>
                        </Button>
                        {enabledActivities.includes("simulado") && (
                          <Button size="sm" asChild>
                            <Link
                              to={`/atividades/simulado?materia=${selectedMateria.id}`}
                            >
                              <ActivityIcon
                                tipo="simulado"
                                className="h-3.5 w-3.5"
                                colored={false}
                              />
                              Simulado
                            </Link>
                          </Button>
                        )}
                      </div>
                    </div>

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
                          {buildAssuntoRows(selectedAssunto.id).map((row) => {
                            const loadKey = `${row.tipo}-${selectedAssunto.id}-${row.nivel}`;
                            const isGenerating = aiLoading === loadKey;
                            return (
                              <tr
                                key={`${row.tipo}-${row.nivel}`}
                                className="hover:bg-muted/20"
                              >
                                <td className="px-2 py-1.5 text-center">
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
                                          `/atividades/${row.routeSlug}?materia=${selectedMateria.id}&assunto=${selectedAssunto.id}&nivel=${row.nivel}`,
                                        )
                                      }
                                      aria-label={`Jogar ${row.label}`}
                                    >
                                      <Play className="h-3.5 w-3.5" />
                                    </Button>
                                  </Tooltip>
                                </td>
                                <td className="px-2 py-1.5 text-center">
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
                                <td className="px-2 py-1.5">
                                  <Badge
                                    variant="secondary"
                                    className="px-1.5 py-0 text-[11px] font-normal"
                                  >
                                    {LEVEL_LABELS[row.nivel]}
                                  </Badge>
                                </td>
                                <td className="px-2 py-1.5 text-center font-mono text-xs">
                                  {row.quantidade}
                                </td>
                                <td className="px-2 py-1.5 text-center">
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
                                        handleGenerateActivity(
                                          row.tipo,
                                          selectedAssunto,
                                          row.nivel,
                                        )
                                      }
                                      aria-label={`Gerar ${row.label} com IA`}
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
                  </TabsContent>
                </Tabs>
              </CardContent>
            </Card>
          )}
        </section>

        {/* GATILHO RETRÁTIL DA LISTA DO CONTEÚDO (MOBILE) */}
        <div className="order-1 lg:hidden">
          <Card>
            <button
              type="button"
              onClick={() => setMobileListOpen(true)}
              aria-expanded={mobileListOpen}
              aria-controls="study-content-list-panel"
              className="flex w-full cursor-pointer items-center justify-between gap-2 rounded-xl px-4 py-3 text-left transition-colors hover:bg-accent/40"
            >
              <span className="flex min-w-0 items-center gap-2">
                <ListTree className="h-4 w-4 shrink-0 text-primary" />
                <span className="truncate text-sm font-semibold">
                  Lista do Conteúdo
                </span>
              </span>
              <span className="flex shrink-0 items-center gap-2">
                <Badge variant="secondary" className="text-[11px] font-normal">
                  {materias.length}{" "}
                  {materias.length === 1 ? "matéria" : "matérias"} •{" "}
                  {assuntos.length}{" "}
                  {assuntos.length === 1 ? "assunto" : "assuntos"}
                </Badge>
                <ChevronDown className="h-4 w-4 shrink-0 text-muted-foreground" />
              </span>
            </button>
          </Card>
        </div>

        {/* BARRA LATERAL RETRÁTIL DA LISTA DO CONTEÚDO (DESKTOP) */}
        {desktopListCollapsed && (
          <aside className="hidden lg:order-2 lg:sticky lg:top-6 lg:block lg:w-12 lg:shrink-0">
            <Card className="flex flex-col items-center gap-3 py-3">
              <Tooltip content="Expandir lista do conteúdo" side="left">
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  className="h-8 w-8 text-muted-foreground"
                  onClick={toggleDesktopListCollapsed}
                  aria-label="Expandir lista do conteúdo"
                  aria-expanded={false}
                  aria-controls="study-content-list-panel"
                >
                  <PanelRightOpen className="h-4 w-4" />
                </Button>
              </Tooltip>
              <button
                type="button"
                onClick={toggleDesktopListCollapsed}
                aria-label="Abrir lista do conteúdo"
                className="flex cursor-pointer flex-col items-center gap-2 py-1 text-muted-foreground transition-colors hover:text-foreground"
              >
                <span className="[writing-mode:vertical-rl] rotate-180 text-xs font-semibold tracking-wide">
                  Lista do Conteúdo
                </span>
                <Badge
                  variant="secondary"
                  className="px-1.5 py-0 text-[10px] font-normal"
                >
                  {assuntos.length}
                </Badge>
              </button>
            </Card>
          </aside>
        )}

        {/* LISTA DO CONTEÚDO (DIREITA / TELA CHEIA NO MOBILE) */}
        {(mobileListOpen || !desktopListCollapsed) && (
        <aside
          id="study-content-list-panel"
          {...(mobileListOpen
            ? {
                role: "dialog",
                "aria-modal": true,
                "aria-label": "Lista do Conteúdo",
              }
            : {})}
          className={cn(
            mobileListOpen
              ? "fixed inset-0 z-40 flex h-dvh w-full flex-col bg-card"
              : "hidden",
            desktopListCollapsed
              ? "lg:hidden"
              : "lg:order-2 lg:sticky lg:top-6 lg:right-auto lg:bottom-auto lg:left-auto lg:z-auto lg:block lg:h-auto lg:w-[340px] lg:shrink-0 lg:bg-transparent xl:w-[370px]",
          )}
        >
          <Card
            className={cn(
              mobileListOpen &&
                "flex h-full flex-col rounded-none border-0 shadow-none lg:block lg:h-auto lg:rounded-xl lg:border lg:shadow-xs",
            )}
          >
            <CardHeader
              className={cn(
                "shrink-0 space-y-3 pb-3",
                mobileListOpen &&
                  "border-b px-4 pt-4 lg:border-b-0 lg:px-6 lg:pt-6",
              )}
            >
              <div className="flex items-center justify-between gap-2">
                <CardTitle className="text-base">Lista do Conteúdo</CardTitle>
                <div className="flex shrink-0 items-center gap-1.5">
                  <Badge variant="secondary" className="text-[11px] font-normal">
                    {materias.length}{" "}
                    {materias.length === 1 ? "matéria" : "matérias"} •{" "}
                    {assuntos.length}{" "}
                    {assuntos.length === 1 ? "assunto" : "assuntos"}
                  </Badge>
                  <Tooltip content="Recolher lista" side="left">
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      className="hidden h-7 w-7 text-muted-foreground lg:inline-flex"
                      onClick={toggleDesktopListCollapsed}
                      aria-label="Recolher lista do conteúdo"
                      aria-expanded={true}
                      aria-controls="study-content-list-panel"
                    >
                      <PanelRightClose className="h-4 w-4" />
                    </Button>
                  </Tooltip>
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    className="h-8 w-8 text-muted-foreground lg:hidden"
                    onClick={() => setMobileListOpen(false)}
                    aria-label="Fechar lista do conteúdo"
                  >
                    <X className="h-5 w-5" />
                  </Button>
                </div>
              </div>
              <div className="relative">
                <Search className="pointer-events-none absolute left-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                <Input
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Pesquisar matéria ou assunto..."
                  className="h-9 pl-8 text-sm"
                />
              </div>
            </CardHeader>

            <CardContent
              className={cn(
                "space-y-3 overflow-y-auto",
                mobileListOpen
                  ? "flex-1 px-4 py-4 lg:max-h-[calc(100vh-14rem)] lg:flex-none lg:px-6 lg:pt-0 lg:pr-2 lg:pb-6"
                  : "max-h-[calc(100vh-14rem)] pr-2",
              )}
            >
              {filteredGroups.length === 0 && filteredUnlinked.length === 0 ? (
                <p className="rounded-lg border border-dashed p-4 text-center text-xs text-muted-foreground">
                  {search.trim()
                    ? "Nenhum conteúdo encontrado para essa busca."
                    : "Nenhuma matéria ou assunto encontrado."}
                </p>
              ) : (
                <>
                  {filteredGroups.map(({ materia, assuntos: matAssuntos }) => {
                    const isCollapsed = Boolean(collapsedMaterias[materia.id]);
                    return (
                      <div
                        key={materia.id}
                        className="rounded-lg border bg-card"
                      >
                        <button
                          type="button"
                          onClick={() =>
                            setCollapsedMaterias((prev) => ({
                              ...prev,
                              [materia.id]: !prev[materia.id],
                            }))
                          }
                          className="flex w-full cursor-pointer items-center justify-between gap-2 rounded-t-lg px-3 py-2.5 text-left hover:bg-accent/40"
                        >
                          <div className="flex min-w-0 items-center gap-2">
                            {isCollapsed ? (
                              <ChevronRight className="h-4 w-4 shrink-0 text-muted-foreground" />
                            ) : (
                              <ChevronDown className="h-4 w-4 shrink-0 text-muted-foreground" />
                            )}
                            <span
                              className="h-2.5 w-2.5 shrink-0 rounded-full"
                              style={{ backgroundColor: materia.cor }}
                            />
                            <span className="truncate text-sm font-semibold">
                              {materia.nome}
                            </span>
                          </div>
                          <Badge
                            variant="outline"
                            className="shrink-0 text-[10px] font-normal"
                          >
                            {matAssuntos.length}
                          </Badge>
                        </button>

                        {!isCollapsed && (
                          <div className="space-y-1 border-t p-2">
                            {matAssuntos.length === 0 ? (
                              <p className="px-2 py-1.5 text-xs text-muted-foreground">
                                Nenhum assunto nesta matéria.
                              </p>
                            ) : (
                              matAssuntos.map((assunto) => {
                                const isSelected =
                                  selectedAssunto?.id === assunto.id;
                                const hasContent =
                                  hasAssuntoStudyContent(assunto);
                                const totalAct =
                                  activityTotalByAssunto.get(assunto.id) ?? 0;

                                return (
                                  <button
                                    key={assunto.id}
                                    type="button"
                                    onClick={() => handleSelectAssunto(assunto.id)}
                                    className={`flex w-full cursor-pointer items-start justify-between gap-2 rounded-md border px-2.5 py-2 text-left text-xs transition-colors ${
                                      isSelected
                                        ? "border-primary bg-primary/10 font-medium text-primary"
                                        : "border-transparent hover:bg-accent/60"
                                    }`}
                                  >
                                    <span className="line-clamp-2 flex-1">
                                      {assunto.titulo}
                                    </span>
                                    <span className="flex shrink-0 items-center gap-1 pt-0.5">
                                      {hasContent && (
                                        <CheckCircle2
                                          className="h-3.5 w-3.5 text-emerald-600"
                                          aria-label="Possui conteúdo de estudo"
                                        />
                                      )}
                                      {totalAct > 0 && (
                                        <Badge
                                          variant="secondary"
                                          className="px-1.5 py-0 text-[10px] font-normal"
                                        >
                                          {totalAct}
                                        </Badge>
                                      )}
                                    </span>
                                  </button>
                                );
                              })
                            )}

                            {/* Inline + Novo assunto */}
                            {addingAssuntoForMateriaId === materia.id ? (
                              <form
                                onSubmit={(e: FormEvent) => {
                                  e.preventDefault();
                                  if (!newAssuntoTitle.trim()) return;
                                  createAssuntoInline.mutate(materia.id);
                                }}
                                className="mt-1 space-y-1.5 rounded-md border bg-muted/30 p-2"
                              >
                                <Input
                                  placeholder="Título do assunto *"
                                  value={newAssuntoTitle}
                                  onChange={(e) =>
                                    setNewAssuntoTitle(e.target.value)
                                  }
                                  className="h-8 text-xs"
                                  autoFocus
                                  required
                                />
                                <Input
                                  placeholder="Descrição (opcional)"
                                  value={newAssuntoDesc}
                                  onChange={(e) =>
                                    setNewAssuntoDesc(e.target.value)
                                  }
                                  className="h-8 text-xs"
                                />
                                <div className="flex justify-end gap-1.5">
                                  <Button
                                    type="button"
                                    variant="ghost"
                                    size="sm"
                                    className="h-7 px-2 text-xs"
                                    onClick={() => {
                                      setAddingAssuntoForMateriaId(null);
                                      setNewAssuntoTitle("");
                                      setNewAssuntoDesc("");
                                    }}
                                  >
                                    Cancelar
                                  </Button>
                                  <Button
                                    type="submit"
                                    size="sm"
                                    className="h-7 px-2 text-xs"
                                    disabled={createAssuntoInline.isPending}
                                  >
                                    Adicionar
                                  </Button>
                                </div>
                              </form>
                            ) : (
                              <Button
                                type="button"
                                variant="ghost"
                                size="sm"
                                className="mt-1 h-7 w-full justify-start gap-1.5 text-xs text-muted-foreground hover:text-foreground"
                                onClick={() => {
                                  setAddingAssuntoForMateriaId(materia.id);
                                  setNewAssuntoTitle("");
                                  setNewAssuntoDesc("");
                                }}
                              >
                                <Plus className="h-3.5 w-3.5" />
                                Novo assunto
                              </Button>
                            )}
                          </div>
                        )}
                      </div>
                    );
                  })}

                  {/* Conteúdos do Edital com flag "Preparar" para a IA (Antigravity) */}
                  {filteredUnlinked.length > 0 && onTogglePrepararIa && (
                    <div className="space-y-2 rounded-lg border border-dashed bg-muted/20 p-3">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-semibold">
                          Conteúdos do Edital ({filteredUnlinked.length}
                          {queuedIaCount > 0 ? ` • ${queuedIaCount} p/ IA` : ""})
                        </span>
                        {onPrepararTodosIa && (
                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            className="h-7 px-2 text-[11px]"
                            onClick={onPrepararTodosIa}
                            disabled={preparingAllIa || allUnlinkedQueued}
                          >
                            {preparingAllIa ? (
                              <Loader2 className="h-3 w-3 animate-spin" />
                            ) : (
                              <Sparkles className="h-3 w-3" />
                            )}
                            Preparar todos
                          </Button>
                        )}
                      </div>

                      <div className="space-y-1.5">
                        {filteredUnlinked.map((item) => {
                          const isQueued = Boolean(item.preparar_ia);
                          return (
                            <div
                              key={item.id}
                              className={`flex items-center justify-between gap-2 rounded-md border px-2.5 py-2 transition-colors ${
                                isQueued
                                  ? "border-primary/50 bg-primary/5"
                                  : "bg-background"
                              }`}
                            >
                              <div className="min-w-0 flex-1 space-y-1">
                                <div
                                  className="truncate text-xs font-medium"
                                  title={item.titulo}
                                >
                                  {item.titulo}
                                </div>
                                <div className="flex flex-wrap items-center gap-1">
                                  <Badge
                                    variant="outline"
                                    className="px-1.5 py-0 text-[10px] font-normal"
                                  >
                                    {item.tipo === "geral"
                                      ? "Geral"
                                      : "Específico"}
                                  </Badge>
                                  {isQueued && (
                                    <Badge
                                      variant="secondary"
                                      className="gap-1 px-1.5 py-0 text-[10px] font-normal text-primary"
                                    >
                                      <Sparkles className="h-2.5 w-2.5" />
                                      Na fila da IA
                                    </Badge>
                                  )}
                                </div>
                              </div>
                              <Tooltip
                                content={
                                  isQueued
                                    ? "Cancelar solicitação para a IA (Antigravity)"
                                    : "Sinalizar para a IA (Antigravity) criar os assuntos e conteúdos"
                                }
                              >
                                <Button
                                  type="button"
                                  variant={isQueued ? "default" : "secondary"}
                                  size="sm"
                                  className="h-7 shrink-0 px-2 text-[11px]"
                                  disabled={
                                    togglingConteudoId === item.id ||
                                    preparingAllIa
                                  }
                                  onClick={() => onTogglePrepararIa(item)}
                                >
                                  {togglingConteudoId === item.id ? (
                                    <Loader2 className="h-3 w-3 animate-spin" />
                                  ) : isQueued ? (
                                    "Na fila"
                                  ) : (
                                    "Preparar"
                                  )}
                                </Button>
                              </Tooltip>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  )}
                </>
              )}
            </CardContent>
          </Card>
        </aside>
        )}
      </div>

      {/* Modal de Configuração da Geração de Atividades com IA */}
      <Dialog open={aiConfigModalOpen} onOpenChange={setAiConfigModalOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Configuração da Geração com IA</DialogTitle>
            <DialogDescription>
              Defina a quantidade de itens e o nível padrão ao gerar atividades
              neste assunto.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-2">
            <div className="space-y-1.5">
              <Label htmlFor="study-ai-nivel">Nível padrão</Label>
              <NativeSelect
                id="study-ai-nivel"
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
            <div className="space-y-1.5">
              <Label htmlFor="study-ai-qtd">Quantidade de itens (1 a 15)</Label>
              <Input
                id="study-ai-qtd"
                type="number"
                min={1}
                max={15}
                value={aiQuantidade}
                onChange={(e) =>
                  setAiQuantidade(
                    Math.min(Math.max(Number(e.target.value) || 1, 1), 15),
                  )
                }
              />
            </div>
          </div>
          <DialogFooter>
            <Button type="button" onClick={() => setAiConfigModalOpen(false)}>
              Concluir
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
