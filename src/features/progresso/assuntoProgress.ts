import type { AssuntoStatus } from "@/types/database";

export const REVIEW_INTERVALS_DAYS = [1, 7, 30, 90] as const;

export interface AssuntoProgressState {
  status: AssuntoStatus;
  estudado_em: string | null;
  ultima_revisao_em: string | null;
  revisoes_count: number;
  proxima_revisao_em: string | null;
}

export type AssuntoProgressEvent =
  | { type: "open_60s" }
  | { type: "mark_studied"; now?: Date }
  | { type: "register_review"; now?: Date }
  | { type: "unmark" };

export const EMPTY_ASSUNTO_PROGRESS: AssuntoProgressState = {
  status: "pendente",
  estudado_em: null,
  ultima_revisao_em: null,
  revisoes_count: 0,
  proxima_revisao_em: null,
};

export function toDateIso(date: Date): string {
  const y = date.getUTCFullYear();
  const m = String(date.getUTCMonth() + 1).padStart(2, "0");
  const d = String(date.getUTCDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

export function addDaysToDateIso(dateIso: string, days: number): string {
  const [y, m, d] = dateIso.split("-").map((n) => Number.parseInt(n, 10));
  const base = new Date(Date.UTC(y ?? 2027, (m ?? 1) - 1, d ?? 1));
  base.setUTCDate(base.getUTCDate() + days);
  return toDateIso(base);
}

/**
 * Intervalos de revisão: 1, 7, 30 e 90 dias (fixo em 90 após o 4º ciclo).
 */
export function nextReviewDate(
  revisoesCount: number,
  baseDate: Date = new Date(),
): string {
  const idx = Math.max(
    0,
    Math.min(REVIEW_INTERVALS_DAYS.length - 1, revisoesCount),
  );
  const intervalDays = REVIEW_INTERVALS_DAYS[idx] ?? 90;
  return addDaysToDateIso(toDateIso(baseDate), intervalDays);
}

export function transitionAssuntoProgress(
  current: AssuntoProgressState | undefined,
  event: AssuntoProgressEvent,
): AssuntoProgressState {
  const state = current ?? EMPTY_ASSUNTO_PROGRESS;

  switch (event.type) {
    case "open_60s":
      if (state.status !== "pendente") return state;
      return {
        ...state,
        status: "estudando",
      };

    case "mark_studied": {
      const now = event.now ?? new Date();
      return {
        status: "estudado",
        estudado_em: state.estudado_em ?? now.toISOString(),
        ultima_revisao_em: state.ultima_revisao_em,
        revisoes_count: state.revisoes_count,
        proxima_revisao_em: nextReviewDate(0, now),
      };
    }

    case "register_review": {
      const now = event.now ?? new Date();
      const nextCount = state.revisoes_count + 1;
      return {
        status: "revisado",
        estudado_em: state.estudado_em ?? now.toISOString(),
        ultima_revisao_em: now.toISOString(),
        revisoes_count: nextCount,
        proxima_revisao_em: nextReviewDate(nextCount, now),
      };
    }

    case "unmark":
      return { ...EMPTY_ASSUNTO_PROGRESS };
  }
}

export const ASSUNTO_STATUS_META: Record<
  AssuntoStatus,
  { label: string; badgeClass: string }
> = {
  pendente: {
    label: "Pendente",
    badgeClass: "border-muted-foreground/30 bg-muted text-muted-foreground",
  },
  estudando: {
    label: "Estudando",
    badgeClass:
      "border-sky-500/40 bg-sky-500/10 text-sky-700 dark:text-sky-300",
  },
  estudado: {
    label: "Estudado",
    badgeClass:
      "border-emerald-500/40 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300",
  },
  revisado: {
    label: "Revisado",
    badgeClass:
      "border-violet-500/40 bg-violet-500/10 text-violet-700 dark:text-violet-300",
  },
};
