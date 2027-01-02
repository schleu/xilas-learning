import { Fragment, useMemo, type ReactNode } from "react";
import { Tooltip } from "@/components/ui/tooltip";
import {
  parseMarkdownBlocks,
  type MarkdownBlock,
} from "@/lib/markdownParser";
import {
  CITATION_TOKEN_REGEX,
  parseCitationToken,
  toSuperscript,
} from "@/lib/studyCitations";
import { cn } from "@/lib/utils";
import type { StudyReference } from "@/types/database";

export { parseMarkdownBlocks, type MarkdownBlock };

const INLINE_TOKEN_REGEX = /(\*\*[^*]+\*\*|`[^`]+`|\*[^*\n]+\*)/g;

interface CitationContext {
  references?: StudyReference[];
  onCitationClick?: (refIndex: number) => void;
}

function renderTextWithCitations(
  text: string,
  keyPrefix: string,
  citations?: CitationContext,
): ReactNode {
  const refs = citations?.references;
  if (!refs || refs.length === 0) return text;
  const parts = text.split(CITATION_TOKEN_REGEX);
  if (parts.length === 1) return text;
  return parts.map((part, idx) => {
    const refNum = idx % 2 === 1 ? parseCitationToken(part) : null;
    const ref = refNum && refNum <= refs.length ? refs[refNum - 1] : null;
    if (!ref || !refNum) return <Fragment key={`${keyPrefix}-t-${idx}`}>{part}</Fragment>;
    const tip = `${refNum}. ${ref.titulo}${ref.autor_ou_orgao ? ` — ${ref.autor_ou_orgao}` : ""}`;
    return (
      <sup key={`${keyPrefix}-c-${idx}`} className="ml-0.5 align-super">
        <Tooltip content={tip} wrap>
          <button
            type="button"
            onClick={() => citations?.onCitationClick?.(refNum - 1)}
            aria-label={`Ver referência ${refNum}: ${ref.titulo}`}
            className="inline-flex cursor-pointer items-center rounded px-0.5 text-[11px] font-semibold leading-none text-primary hover:bg-primary/15 hover:underline"
          >
            {toSuperscript(refNum)}
          </button>
        </Tooltip>
      </sup>
    );
  });
}

function renderInline(text: string, keyPrefix: string, citations?: CitationContext): ReactNode[] {
  return text.split(INLINE_TOKEN_REGEX).map((part, idx) => {
    const key = `${keyPrefix}-${idx}`;
    if (part.startsWith("**") && part.endsWith("**") && part.length > 4) {
      return <strong key={key} className="font-semibold text-foreground">{renderTextWithCitations(part.slice(2, -2), key, citations)}</strong>;
    }
    if (part.startsWith("`") && part.endsWith("`") && part.length > 2) {
      return <code key={key} className="rounded bg-muted px-1.5 py-0.5 font-mono text-[0.85em] text-foreground">{part.slice(1, -1)}</code>;
    }
    if (part.startsWith("*") && part.endsWith("*") && part.length > 2) {
      return <em key={key} className="italic">{renderTextWithCitations(part.slice(1, -1), key, citations)}</em>;
    }
    return <Fragment key={key}>{renderTextWithCitations(part, key, citations)}</Fragment>;
  });
}

export function StudyMarkdown({
  content,
  compact = false,
  className,
  references,
  onCitationClick,
}: {
  content: string;
  compact?: boolean;
  className?: string;
  references?: StudyReference[];
  onCitationClick?: (refIndex: number) => void;
}) {
  const blocks = useMemo(() => parseMarkdownBlocks(content), [content]);
  const citations: CitationContext | undefined =
    references && references.length > 0
      ? { references, onCitationClick }
      : undefined;

  return (
    <div
      className={cn(
        compact
          ? "space-y-1.5 text-xs leading-relaxed text-muted-foreground"
          : "space-y-3 text-sm leading-relaxed",
        className,
      )}
    >
      {blocks.map((block, idx) => {
        const key = `md-${idx}`;
        switch (block.type) {
          case "hr":
            return (
              <hr
                key={key}
                className={cn("border-border", compact ? "my-2" : "my-4")}
              />
            );

          case "heading": {
            const headingClasses = compact
              ? {
                  1: "text-sm font-bold tracking-tight pt-1 text-foreground",
                  2: "text-xs font-semibold tracking-tight pt-1 text-foreground",
                  3: "text-xs font-semibold pt-0.5 text-foreground",
                  4: "text-xs font-medium pt-0.5 text-foreground",
                }
              : {
                  1: "text-xl font-bold tracking-tight pt-2",
                  2: "text-lg font-semibold tracking-tight pt-3 border-b pb-1",
                  3: "text-base font-semibold pt-2",
                  4: "text-sm font-semibold pt-1.5",
                };
            const Tag = (`h${block.level}` as "h1" | "h2" | "h3" | "h4");
            return (
              <Tag key={key} className={headingClasses[block.level]}>
                {renderInline(block.text, key, citations)}
              </Tag>
            );
          }

          case "paragraph":
            return (
              <p
                key={key}
                className={compact ? "text-muted-foreground" : "text-foreground/90"}
              >
                {renderInline(block.text, key, citations)}
              </p>
            );

          case "ul":
            return (
              <ul
                key={key}
                className={cn(
                  "list-disc",
                  compact
                    ? "space-y-1 pl-4 text-muted-foreground"
                    : "space-y-1.5 pl-5 text-foreground/90",
                )}
              >
                {block.items.map((item, i) => (
                  <li key={`${key}-li-${i}`}>
                    {renderInline(item, `${key}-li-${i}`, citations)}
                  </li>
                ))}
              </ul>
            );

          case "ol":
            return (
              <ol
                key={key}
                className={cn(
                  "list-decimal",
                  compact
                    ? "space-y-1 pl-4 text-muted-foreground"
                    : "space-y-1.5 pl-5 text-foreground/90",
                )}
              >
                {block.items.map((item, i) => (
                  <li key={`${key}-li-${i}`}>
                    {renderInline(item, `${key}-li-${i}`, citations)}
                  </li>
                ))}
              </ol>
            );

          case "blockquote":
            return (
              <blockquote
                key={key}
                className={cn(
                  "rounded-r-lg border-l-4 border-primary/50 bg-primary/5",
                  compact
                    ? "space-y-1 px-3 py-1.5 text-muted-foreground"
                    : "space-y-1.5 px-4 py-3 text-foreground/90",
                )}
              >
                {block.lines.map((line, i) =>
                  line.trim() ? (
                    <p key={`${key}-q-${i}`}>
                      {renderInline(line, `${key}-q-${i}`, citations)}
                    </p>
                  ) : null,
                )}
              </blockquote>
            );

          case "table":
            return (
              <div
                key={key}
                className="overflow-x-auto rounded-lg border border-border"
              >
                <table className={cn("w-full", compact ? "text-xs" : "text-sm")}>
                  <thead>
                    <tr className="border-b bg-muted/50 text-left text-xs font-semibold">
                      {block.headers.map((header, hi) => (
                        <th
                          key={`${key}-h-${hi}`}
                          className={compact ? "px-2 py-1.5" : "px-3 py-2"}
                        >
                          {renderInline(header, `${key}-h-${hi}`, citations)}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody className="divide-y">
                    {block.rows.map((row, ri) => (
                      <tr key={`${key}-r-${ri}`} className="hover:bg-muted/20">
                        {block.headers.map((_, ci) => (
                          <td
                            key={`${key}-r-${ri}-c-${ci}`}
                            className={cn(
                              "align-top",
                              compact ? "px-2 py-1.5" : "px-3 py-2",
                            )}
                          >
                            {renderInline(
                              row[ci] ?? "",
                              `${key}-r-${ri}-c-${ci}`,
                              citations,
                            )}
                          </td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            );
        }
      })}
    </div>
  );
}
