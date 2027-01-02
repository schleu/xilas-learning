import { useMemo, useState } from "react";
import {
  ArrowUpRight,
  BookOpen,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  Circle,
  Loader2,
} from "lucide-react";
import { Link } from "react-router-dom";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  matchTopicToAssuntos,
  parseConteudoDescricao,
  type AssuntoMatchSource,
  type ConteudoStudyMatch,
} from "@/features/concursos/conteudoMatcher";
import { cn } from "@/lib/utils";
import type { ConteudoProgramatico } from "@/types/database";

const MAX_INITIAL_TOPICS = 6;

interface ConcursoConteudoItemProps {
  item: ConteudoProgramatico;
  concursoSlug: string;
  match: ConteudoStudyMatch<AssuntoMatchSource>;
  materiaSlugMap: Map<string, string>;
  workspaceAssuntoSlugMap: Map<string, string>;
  isConcluido: boolean;
  isPending: boolean;
  onToggleConcluido?: (conteudoId: string, nextValue: boolean) => void;
}

export function ConcursoConteudoItem({
  item,
  concursoSlug,
  match,
  materiaSlugMap,
  workspaceAssuntoSlugMap,
  isConcluido,
  isPending,
  onToggleConcluido,
}: ConcursoConteudoItemProps) {
  const [showAllTopics, setShowAllTopics] = useState(false);
  const [assuntosOpen, setAssuntosOpen] = useState(false);

  const parsed = useMemo(
    () => parseConteudoDescricao(item.descricao),
    [item.descricao],
  );

  const topicsWithMatches = useMemo(
    () =>
      parsed.items.map((topic) => ({
        topic,
        assuntos: matchTopicToAssuntos(topic, match.assuntos),
      })),
    [parsed.items, match.assuntos],
  );

  const firstAssunto = match.assuntos[0] ?? null;
  const firstAssuntoHref = firstAssunto
    ? `/concursos/${concursoSlug}/estudar/${workspaceAssuntoSlugMap.get(firstAssunto.id) ?? firstAssunto.id}`
    : null;

  const materiaHref = match.materia
    ? `/estudo/${materiaSlugMap.get(match.materia.id) ?? match.materia.id}`
    : null;

  const visibleTopics = showAllTopics
    ? topicsWithMatches
    : topicsWithMatches.slice(0, MAX_INITIAL_TOPICS);
  const hiddenTopicsCount = Math.max(
    0,
    topicsWithMatches.length - MAX_INITIAL_TOPICS,
  );

  return (
    <article
      className={cn(
        "rounded-xl border bg-card p-4 transition-colors",
        isConcluido && "bg-muted/25",
      )}
    >
      {/* Cabeçalho do conteúdo */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div className="flex min-w-0 items-start gap-2.5">
          <button
            type="button"
            disabled={!onToggleConcluido || isPending}
            onClick={() => onToggleConcluido?.(item.id, !isConcluido)}
            aria-label={
              isConcluido
                ? `Desmarcar "${item.titulo}" como concluído`
                : `Marcar "${item.titulo}" como concluído`
            }
            className="mt-0.5 shrink-0 cursor-pointer rounded-full text-muted-foreground transition-colors hover:text-primary disabled:cursor-wait disabled:opacity-60"
          >
            {isPending ? (
              <Loader2 className="h-4.5 w-4.5 animate-spin text-primary" />
            ) : isConcluido ? (
              <CheckCircle2 className="h-4.5 w-4.5 text-emerald-600" />
            ) : (
              <Circle className="h-4.5 w-4.5" />
            )}
          </button>

          <div className="min-w-0 space-y-1">
            <h3
              className={cn(
                "text-base font-semibold leading-snug",
                isConcluido && "text-muted-foreground line-through",
              )}
            >
              {item.titulo}
            </h3>
            {parsed.mode === "meta" && parsed.summaryText && (
              <p className="text-xs leading-relaxed text-muted-foreground">
                {parsed.summaryText}
              </p>
            )}
          </div>
        </div>

        {(match.materia || firstAssuntoHref) && (
          <div className="flex shrink-0 flex-wrap items-center gap-2 pl-7 sm:pl-0">
            {match.materia && materiaHref && (
              <Link
                to={materiaHref}
                className="inline-flex items-center gap-1.5 rounded-full border bg-muted/40 px-2.5 py-1 text-xs font-medium transition-colors hover:border-primary/60 hover:text-primary"
              >
                <span
                  className="h-2 w-2 shrink-0 rounded-full"
                  style={{ backgroundColor: match.materia.cor }}
                />
                <span className="max-w-[180px] truncate">
                  {match.materia.nome}
                </span>
                {match.source !== "direct" && (
                  <Badge
                    variant="secondary"
                    className="ml-0.5 px-1.5 py-0 text-[10px] font-normal"
                  >
                    Catálogo
                  </Badge>
                )}
              </Link>
            )}

            {firstAssuntoHref && (
              <Button size="sm" asChild className="h-8">
                <Link to={firstAssuntoHref}>
                  <BookOpen className="h-3.5 w-3.5" />
                  Estudar
                </Link>
              </Button>
            )}
          </div>
        )}
      </div>

      {/* Lista estruturada dos tópicos do edital */}
      {parsed.mode === "list" && (
        <div className="mt-3 space-y-2 border-t pt-3">
          <ul className="space-y-2">
            {visibleTopics.map(({ topic, assuntos }, idx) => {
              const firstMatched = assuntos[0] ?? null;
              const matchedHref = firstMatched
                ? `/concursos/${concursoSlug}/estudar/${workspaceAssuntoSlugMap.get(firstMatched.id) ?? firstMatched.id}`
                : null;
              const matchedTitle = assuntos.map((a) => a.titulo).join(" • ");

              return (
                <li
                  key={`${topic.code ?? "t"}-${idx}`}
                  className="flex flex-col gap-1.5 rounded-lg bg-muted/25 px-3 py-2 sm:flex-row sm:items-start sm:justify-between"
                >
                  <div className="min-w-0 flex-1 space-y-1.5">
                    <div className="flex items-start gap-2">
                      {topic.code && (
                        <Badge
                          variant="outline"
                          className="mt-0.5 shrink-0 px-1.5 py-0 font-mono text-[11px] font-medium"
                        >
                          {topic.code}
                        </Badge>
                      )}
                      <span className="text-sm leading-relaxed text-foreground/90">
                        {topic.text}
                      </span>
                    </div>

                    {topic.subitems.length > 0 && (
                      <ul className="ml-1 space-y-0.5 border-l-2 border-muted pl-3 text-xs leading-relaxed text-muted-foreground">
                        {topic.subitems.map((sub, subIdx) => (
                          <li key={subIdx}>{sub}</li>
                        ))}
                      </ul>
                    )}
                  </div>

                  {matchedHref && (
                    <Link
                      to={matchedHref}
                      title={matchedTitle}
                      className="inline-flex w-fit shrink-0 items-center gap-1 rounded-md border border-primary/25 bg-primary/5 px-2 py-1 text-xs font-medium text-primary transition-colors hover:bg-primary/10"
                    >
                      <BookOpen className="h-3 w-3" />
                      <span>
                        {assuntos.length > 1
                          ? `Estudar (${assuntos.length})`
                          : "Estudar"}
                      </span>
                    </Link>
                  )}
                </li>
              );
            })}
          </ul>

          {hiddenTopicsCount > 0 && (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              className="h-7 px-2 text-xs text-muted-foreground hover:text-foreground"
              onClick={() => setShowAllTopics((prev) => !prev)}
            >
              {showAllTopics
                ? "Mostrar menos"
                : `Mostrar mais ${hiddenTopicsCount} ${hiddenTopicsCount === 1 ? "tópico" : "tópicos"}`}
            </Button>
          )}
        </div>
      )}

      {/* Acordeão de assuntos disponíveis no Estudo */}
      {match.assuntos.length > 0 && (
        <div className="mt-3 border-t pt-3">
          <button
            type="button"
            aria-expanded={assuntosOpen}
            onClick={() => setAssuntosOpen((prev) => !prev)}
            className="flex w-full cursor-pointer items-center justify-between gap-2 rounded-md px-1 py-1 text-left text-xs font-medium text-muted-foreground transition-colors hover:text-foreground"
          >
            <span className="flex items-center gap-1.5">
              {assuntosOpen ? (
                <ChevronDown className="h-3.5 w-3.5" />
              ) : (
                <ChevronRight className="h-3.5 w-3.5" />
              )}
              <BookOpen className="h-3.5 w-3.5 text-primary" />
              <span>Assuntos para estudar ({match.assuntos.length})</span>
            </span>
          </button>

          {assuntosOpen && (
            <div className="mt-2 grid gap-1.5 sm:grid-cols-2">
              {match.assuntos.map((assunto) => {
                const assuntoHref = `/concursos/${concursoSlug}/estudar/${workspaceAssuntoSlugMap.get(assunto.id) ?? assunto.id}`;
                return (
                  <Link
                    key={assunto.id}
                    to={assuntoHref}
                    className="group flex items-center justify-between gap-2 rounded-lg border bg-background px-3 py-2 text-xs transition-colors hover:border-primary/50 hover:bg-primary/5"
                  >
                    <span className="flex min-w-0 items-center gap-1.5">
                      {assunto.codigo && (
                        <Badge
                          variant="secondary"
                          className="shrink-0 px-1.5 py-0 font-mono text-[10px] font-normal"
                        >
                          {assunto.codigo}
                        </Badge>
                      )}
                      <span className="line-clamp-1 text-foreground/90 group-hover:text-primary">
                        {assunto.titulo}
                      </span>
                    </span>
                    <ArrowUpRight className="h-3.5 w-3.5 shrink-0 text-muted-foreground transition-colors group-hover:text-primary" />
                  </Link>
                );
              })}
            </div>
          )}
        </div>
      )}
    </article>
  );
}
