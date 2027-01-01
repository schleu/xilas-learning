import { Fragment, type ReactNode } from "react";
import { cn } from "@/lib/utils";

export type MarkdownBlock =
  | { type: "heading"; level: 1 | 2 | 3 | 4; text: string }
  | { type: "paragraph"; text: string }
  | { type: "ul"; items: string[] }
  | { type: "ol"; items: string[] }
  | { type: "blockquote"; lines: string[] }
  | { type: "table"; headers: string[]; rows: string[][] }
  | { type: "hr" };

function splitTableRow(line: string): string[] {
  const trimmed = line.trim().replace(/^\|/, "").replace(/\|$/, "");
  return trimmed.split("|").map((cell) => cell.trim());
}

function isTableSeparator(line: string): boolean {
  const trimmed = line.trim();
  if (!trimmed.includes("|")) return false;
  const cells = splitTableRow(trimmed);
  return (
    cells.length > 0 &&
    cells.every((cell) => /^:?-{2,}:?$/.test(cell.replace(/\s+/g, "")))
  );
}

export function parseMarkdownBlocks(markdown: string): MarkdownBlock[] {
  const normalized = markdown.replace(/\r\n/g, "\n").trim();
  if (!normalized) return [];

  const lines = normalized.split("\n");
  const blocks: MarkdownBlock[] = [];
  let i = 0;

  while (i < lines.length) {
    const rawLine = lines[i] ?? "";
    const trimmed = rawLine.trim();

    if (!trimmed) {
      i += 1;
      continue;
    }

    // Horizontal rule
    if (/^(?:-{3,}|\*{3,}|_{3,})$/.test(trimmed)) {
      blocks.push({ type: "hr" });
      i += 1;
      continue;
    }

    // Heading
    const headingMatch = trimmed.match(/^(#{1,4})\s+(.+)$/);
    if (headingMatch) {
      const level = headingMatch[1]!.length as 1 | 2 | 3 | 4;
      blocks.push({ type: "heading", level, text: headingMatch[2]!.trim() });
      i += 1;
      continue;
    }

    // Table
    if (
      trimmed.includes("|") &&
      i + 1 < lines.length &&
      isTableSeparator(lines[i + 1] ?? "")
    ) {
      const headers = splitTableRow(trimmed);
      i += 2;
      const rows: string[][] = [];
      while (i < lines.length) {
        const rowLine = (lines[i] ?? "").trim();
        if (!rowLine || !rowLine.includes("|")) break;
        rows.push(splitTableRow(rowLine));
        i += 1;
      }
      blocks.push({ type: "table", headers, rows });
      continue;
    }

    // Blockquote
    if (trimmed.startsWith(">")) {
      const quoteLines: string[] = [];
      while (i < lines.length) {
        const qLine = (lines[i] ?? "").trim();
        if (!qLine.startsWith(">")) break;
        quoteLines.push(qLine.replace(/^>\s?/, ""));
        i += 1;
      }
      blocks.push({ type: "blockquote", lines: quoteLines });
      continue;
    }

    // Unordered list
    if (/^[-*+]\s+/.test(trimmed)) {
      const items: string[] = [];
      while (i < lines.length) {
        const lLine = (lines[i] ?? "").trim();
        const match = lLine.match(/^[-*+]\s+(.+)$/);
        if (!match) break;
        items.push(match[1]!.trim());
        i += 1;
      }
      blocks.push({ type: "ul", items });
      continue;
    }

    // Ordered list
    if (/^\d+[.)]\s+/.test(trimmed)) {
      const items: string[] = [];
      while (i < lines.length) {
        const lLine = (lines[i] ?? "").trim();
        const match = lLine.match(/^\d+[.)]\s+(.+)$/);
        if (!match) break;
        items.push(match[1]!.trim());
        i += 1;
      }
      blocks.push({ type: "ol", items });
      continue;
    }

    // Paragraph (collect consecutive non-special lines)
    const paraLines: string[] = [];
    while (i < lines.length) {
      const pLine = (lines[i] ?? "").trim();
      if (
        !pLine ||
        /^(?:-{3,}|\*{3,}|_{3,})$/.test(pLine) ||
        /^#{1,4}\s+/.test(pLine) ||
        pLine.startsWith(">") ||
        /^[-*+]\s+/.test(pLine) ||
        /^\d+[.)]\s+/.test(pLine) ||
        (pLine.includes("|") &&
          i + 1 < lines.length &&
          isTableSeparator(lines[i + 1] ?? ""))
      ) {
        break;
      }
      paraLines.push(pLine);
      i += 1;
    }
    blocks.push({ type: "paragraph", text: paraLines.join(" ") });
  }

  return blocks;
}

const INLINE_TOKEN_REGEX = /(\*\*[^*]+\*\*|`[^`]+`|\*[^*\n]+\*)/g;

function renderInline(text: string, keyPrefix: string): ReactNode[] {
  const parts = text.split(INLINE_TOKEN_REGEX);
  return parts.map((part, idx) => {
    const key = `${keyPrefix}-${idx}`;
    if (part.startsWith("**") && part.endsWith("**") && part.length > 4) {
      return (
        <strong key={key} className="font-semibold text-foreground">
          {part.slice(2, -2)}
        </strong>
      );
    }
    if (part.startsWith("`") && part.endsWith("`") && part.length > 2) {
      return (
        <code
          key={key}
          className="rounded bg-muted px-1.5 py-0.5 font-mono text-[0.85em] text-foreground"
        >
          {part.slice(1, -1)}
        </code>
      );
    }
    if (part.startsWith("*") && part.endsWith("*") && part.length > 2) {
      return (
        <em key={key} className="italic">
          {part.slice(1, -1)}
        </em>
      );
    }
    return <Fragment key={key}>{part}</Fragment>;
  });
}

export function StudyMarkdown({
  content,
  compact = false,
  className,
}: {
  content: string;
  compact?: boolean;
  className?: string;
}) {
  const blocks = parseMarkdownBlocks(content);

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
                {renderInline(block.text, key)}
              </Tag>
            );
          }

          case "paragraph":
            return (
              <p
                key={key}
                className={compact ? "text-muted-foreground" : "text-foreground/90"}
              >
                {renderInline(block.text, key)}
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
                    {renderInline(item, `${key}-li-${i}`)}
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
                    {renderInline(item, `${key}-li-${i}`)}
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
                      {renderInline(line, `${key}-q-${i}`)}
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
                          {renderInline(header, `${key}-h-${hi}`)}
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
