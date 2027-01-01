import { useEffect, useMemo, useState, type ReactNode } from "react";
import {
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
  PanelRightClose,
  PanelRightOpen,
  Play,
  Search,
  X,
} from "lucide-react";
import { Link, useNavigate } from "react-router-dom";
import { ActivityIcon } from "@/components/ui/activity-icons";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { StudyMarkdown } from "@/components/ui/study-markdown";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Tooltip } from "@/components/ui/tooltip";
import { LEVEL_LABELS } from "@/features/atividades/shared/scoring";
import {
  filterConcursoStudyContent,
  isSafeHttpUrl,
  normalizeStudyReferences,
  STUDY_REFERENCE_LABELS,
  type StudyMateriaGroup,
} from "@/features/concursos/studyHelpers";
import { hasAssuntoStudyContent } from "@/lib/studyContext";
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

export interface StudyWorkspaceProps {
  backTo: string;
  backLabel: string;
  title: string;
  titleLeading?: ReactNode;
  headerBadges?: ReactNode;
  headerActions?: ReactNode;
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
  emptyStateExtraActions?: ReactNode;
  unlinkedConteudos?: ConteudoProgramatico[];
}

export function StudyWorkspace({
  backTo,
  backLabel,
  title,
  titleLeading,
  headerBadges,
  headerActions,
  materias,
  assuntos,
  flashcards,
  flipcards,
  questoes,
  enabledActivities,
  selectedAssunto,
  onSelectAssunto,
  getMateriaHref,
  emptyStateExtraActions,
  unlinkedConteudos = [],
}: StudyWorkspaceProps) {
  const navigate = useNavigate();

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

  const buildAssuntoRows = (assuntoId: string) => {
    const rows: Array<{
      tipo: AssuntoAtividadeTipo;
      label: string;
      routeSlug: string;
      nivel: AtividadeNivel;
      quantidade: number;
    }> = [];

    for (const act of visibleAssuntoAtividades) {
      for (const nivel of NIVEIS) {
        const qty = itemCountsMap.get(`${assuntoId}:${act.tipo}:${nivel}`) ?? 0;
        if (qty > 0) {
          rows.push({
            tipo: act.tipo,
            label: act.label,
            routeSlug: act.routeSlug,
            nivel,
            quantidade: qty,
          });
        }
      }
    }
    return rows;
  };

  const viewResumo = selectedAssunto?.resumo ?? "";
  const viewConteudoCompleto = selectedAssunto?.conteudo_completo ?? "";
  const viewReferencias = normalizeStudyReferences(
    selectedAssunto?.referencias,
  );
  const assuntoRows = selectedAssunto
    ? buildAssuntoRows(selectedAssunto.id)
    : [];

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
                {progressStats.withContent}/{progressStats.total} assuntos com
                conteúdo
              </Badge>
            </div>
          </div>
        </div>

        {headerActions && <div className="shrink-0">{headerActions}</div>}
      </div>

      {/* Layout de 2 colunas: Conteúdo (Esquerda) + Lista do Conteúdo (Direita / Tela cheia no mobile) */}
      <div className="flex flex-col gap-6 lg:flex-row lg:items-start">
        <section className="order-2 min-w-0 flex-1 space-y-4 lg:order-1">
          {!selectedAssunto || !selectedMateria ? (
            <Card className="border-dashed">
              <CardContent className="flex flex-col items-center justify-center py-14 text-center">
                <BookOpen className="mb-3 h-10 w-10 text-primary/70" />
                <h2 className="text-lg font-semibold">
                  Selecione um assunto para estudar
                </h2>
                <p className="mt-1 max-w-md text-sm text-muted-foreground">
                  {materias.length > 0
                    ? "Escolha um assunto na Lista do Conteúdo para iniciar a leitura e as atividades."
                    : "Ainda não há matérias ou assuntos publicados para este conteúdo."}
                </p>
                {emptyStateExtraActions && (
                  <div className="mt-5 flex flex-wrap justify-center gap-2">
                    {emptyStateExtraActions}
                  </div>
                )}
              </CardContent>
            </Card>
          ) : (
            <Card>
              <CardHeader className="space-y-2 border-b pb-4">
                <Link
                  to={getMateriaHref(selectedMateria.id)}
                  className="inline-flex w-fit items-center gap-1.5 rounded-full border bg-muted/40 px-2.5 py-0.5 text-xs font-medium hover:border-primary/60 hover:text-primary"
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
                {selectedAssunto.descricao &&
                  selectedAssunto.descricao.trim() !==
                    selectedAssunto.titulo.trim() && (
                    <div className="mt-2 rounded-lg border bg-muted/25 px-3.5 py-2.5">
                      <StudyMarkdown
                        content={selectedAssunto.descricao}
                        compact
                      />
                    </div>
                  )}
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

                  <TabsContent value="resumo" className="space-y-4 pt-4">
                    {viewResumo.trim() ? (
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
                          Resumo ainda não disponível
                        </h3>
                        <p className="mt-1 max-w-sm text-sm text-muted-foreground">
                          Este assunto ainda não possui um resumo publicado no
                          catálogo geral.
                        </p>
                      </div>
                    )}
                  </TabsContent>

                  <TabsContent
                    value="conteudo_completo"
                    className="space-y-4 pt-4"
                  >
                    {viewConteudoCompleto.trim() ? (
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
                          Conteúdo completo ainda não disponível
                        </h3>
                        <p className="mt-1 max-w-sm text-sm text-muted-foreground">
                          O material completo deste assunto ainda será publicado
                          no catálogo geral.
                        </p>
                      </div>
                    )}
                  </TabsContent>

                  <TabsContent value="referencias" className="space-y-4 pt-4">
                    {viewReferencias.length > 0 ? (
                      <div className="space-y-3">
                        {viewReferencias.map((ref, idx) => (
                          <div
                            key={`${ref.titulo}-${idx}`}
                            className="flex flex-col gap-2 rounded-lg border p-3.5 sm:flex-row sm:items-start sm:justify-between"
                          >
                            <div className="space-y-1">
                              <div className="flex flex-wrap items-center gap-2">
                                <Badge
                                  variant="secondary"
                                  className="text-[11px]"
                                >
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
                          As referências oficiais e bibliográficas deste assunto
                          aparecerão aqui quando publicadas.
                        </p>
                      </div>
                    )}
                  </TabsContent>

                  <TabsContent value="atividades" className="space-y-4 pt-4">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <h3 className="text-sm font-semibold">
                          Atividades deste assunto
                        </h3>
                        <p className="text-xs text-muted-foreground">
                          Pratique os itens disponíveis para fixar o conteúdo.
                        </p>
                      </div>
                      <div className="flex flex-wrap items-center gap-2">
                        <Button variant="outline" size="sm" asChild>
                          <Link to={getMateriaHref(selectedMateria.id)}>
                            Ver Matéria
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

                    {assuntoRows.length === 0 ? (
                      <p className="rounded-lg border border-dashed p-6 text-center text-xs text-muted-foreground">
                        Nenhuma atividade disponível para este assunto ainda.
                      </p>
                    ) : (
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
                            </tr>
                          </thead>
                          <tbody className="divide-y">
                            {assuntoRows.map((row) => (
                              <tr
                                key={`${row.tipo}-${row.nivel}`}
                                className="hover:bg-muted/20"
                              >
                                <td className="px-2 py-1.5 text-center">
                                  <Tooltip
                                    content={`Jogar ${row.label} (${LEVEL_LABELS[row.nivel]})`}
                                  >
                                    <Button
                                      type="button"
                                      variant="ghost"
                                      size="icon"
                                      className="h-7 w-7 text-primary"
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
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    )}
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
                    <Badge
                      variant="secondary"
                      className="text-[11px] font-normal"
                    >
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
                      const isCollapsed = Boolean(
                        collapsedMaterias[materia.id],
                      );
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
                                      onClick={() =>
                                        handleSelectAssunto(assunto.id)
                                      }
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
                            </div>
                          )}
                        </div>
                      );
                    })}

                    {filteredUnlinked.length > 0 && (
                      <div className="space-y-2 rounded-lg border border-dashed bg-muted/20 p-3">
                        <span className="text-xs font-semibold">
                          Outros tópicos do edital ({filteredUnlinked.length})
                        </span>
                        <div className="space-y-1.5">
                          {filteredUnlinked.map((item) => (
                            <div
                              key={item.id}
                              className="flex items-center justify-between gap-2 rounded-md border bg-background px-2.5 py-2"
                            >
                              <span
                                className="truncate text-xs font-medium"
                                title={item.titulo}
                              >
                                {item.titulo}
                              </span>
                              <Badge
                                variant="outline"
                                className="shrink-0 px-1.5 py-0 text-[10px] font-normal"
                              >
                                {item.tipo === "geral" ? "Geral" : "Específico"}
                              </Badge>
                            </div>
                          ))}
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
    </div>
  );
}
