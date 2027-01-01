import { cn } from "@/lib/utils";
import type { AtividadeTipo } from "@/types/database";

interface ActivityIconSvgProps {
  className?: string;
}

export const ACTIVITY_ICON_COLORS: Record<AtividadeTipo, string> = {
  flashcard: "text-sky-600 dark:text-sky-400",
  flipcard: "text-violet-600 dark:text-violet-400",
  quiz: "text-emerald-600 dark:text-emerald-400",
  quiz_escrito: "text-amber-600 dark:text-amber-400",
  simulado: "text-rose-600 dark:text-rose-400",
};

/**
 * Flashcard — cartões empilhados de revisão rápida com tópicos curtos.
 */
export function FlashcardIcon({ className }: ActivityIconSvgProps) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={cn("h-4 w-4 shrink-0", className)}
      aria-hidden="true"
    >
      <rect
        x="6"
        y="3"
        width="14"
        height="13"
        rx="2.5"
        fill="currentColor"
        fillOpacity="0.12"
      />
      <rect
        x="4"
        y="7"
        width="14"
        height="14"
        rx="2.5"
        fill="var(--background)"
      />
      <path d="M7.5 11.5h7" />
      <path d="M7.5 14.5h5" />
      <path d="M7.5 17.5h3.5" />
    </svg>
  );
}

/**
 * Flipcard — cartão frente/verso com seta curva de giro.
 */
export function FlipcardIcon({ className }: ActivityIconSvgProps) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={cn("h-4 w-4 shrink-0", className)}
      aria-hidden="true"
    >
      <rect
        x="3.5"
        y="6.5"
        width="11.5"
        height="13"
        rx="2"
        fill="currentColor"
        fillOpacity="0.14"
      />
      <path d="M10.5 6.5V5a1.5 1.5 0 0 1 1.5-1.5h6.5A1.5 1.5 0 0 1 20 5v10a1.5 1.5 0 0 1-1.5 1.5H15" />
      <path d="M14.5 10.5c1.5-2.2 4.2-2.2 5 0" />
      <path d="M18 9.2l1.6 1.4-2 .8" />
      <path d="M6.5 11.5h5.5" />
      <path d="M6.5 14.5h3.5" />
    </svg>
  );
}

/**
 * Quiz — folha de múltipla escolha com opções e marcação de acerto.
 */
export function QuizIcon({ className }: ActivityIconSvgProps) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={cn("h-4 w-4 shrink-0", className)}
      aria-hidden="true"
    >
      <rect
        x="4"
        y="3.5"
        width="16"
        height="17"
        rx="2.5"
        fill="currentColor"
        fillOpacity="0.1"
      />
      <circle cx="8" cy="8.5" r="1" fill="currentColor" stroke="none" />
      <path d="M11 8.5h5.5" />
      <circle cx="8" cy="12.5" r="1" fill="currentColor" stroke="none" />
      <path d="M11 12.5h5.5" />
      <path d="M7.2 16.4l1.3 1.3 2.5-2.6" />
      <path d="M13 16.5h3.5" />
    </svg>
  );
}

/**
 * Quiz Escrito — folha discursiva com linhas e caneta.
 */
export function QuizEscritoIcon({ className }: ActivityIconSvgProps) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={cn("h-4 w-4 shrink-0", className)}
      aria-hidden="true"
    >
      <path
        d="M14 3.5H6.5a2 2 0 0 0-2 2v13a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V12"
        fill="currentColor"
        fillOpacity="0.08"
      />
      <path d="M7.5 8.5h5" />
      <path d="M7.5 12h3.5" />
      <path d="M7.5 15.5h6" />
      <path d="M18.8 3.7a1.7 1.7 0 0 1 2.4 2.4l-6.4 6.4-3.1.8.8-3.1 6.3-6.5Z" />
    </svg>
  );
}

/**
 * Simulado — cronômetro de prova com indicador de validação.
 */
export function SimuladoIcon({ className }: ActivityIconSvgProps) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={cn("h-4 w-4 shrink-0", className)}
      aria-hidden="true"
    >
      <path d="M9.5 3h5" />
      <path d="M12 3v2.5" />
      <circle
        cx="12"
        cy="13.5"
        r="7.5"
        fill="currentColor"
        fillOpacity="0.1"
      />
      <path d="M12 10v3.5l2.3 1.4" />
      <path d="M17.2 6.8l1.6-1.4" />
    </svg>
  );
}

export function ActivityIcon({
  tipo,
  className,
  colored = true,
}: {
  tipo: AtividadeTipo;
  className?: string;
  colored?: boolean;
}) {
  const colorClass = colored ? ACTIVITY_ICON_COLORS[tipo] : "";
  const combined = cn(colorClass, className);

  switch (tipo) {
    case "flashcard":
      return <FlashcardIcon className={combined} />;
    case "flipcard":
      return <FlipcardIcon className={combined} />;
    case "quiz":
      return <QuizIcon className={combined} />;
    case "quiz_escrito":
      return <QuizEscritoIcon className={combined} />;
    case "simulado":
      return <SimuladoIcon className={combined} />;
  }
}
