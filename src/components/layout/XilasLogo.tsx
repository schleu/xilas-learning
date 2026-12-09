import { cn } from "@/lib/utils";

interface XilasLogoProps {
  compact?: boolean;
  className?: string;
}

export function XilasLogo({ compact = false, className }: XilasLogoProps) {
  return (
    <div className={cn("flex items-center gap-2.5 select-none", className)}>
      <div className="relative flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-primary via-primary to-indigo-600 text-primary-foreground shadow-sm">
        <svg
          viewBox="0 0 36 36"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
          className="h-6 w-6"
          aria-hidden="true"
        >
          {/* Open book base arc */}
          <path
            d="M6 25.5C9.5 23.8 14 23.8 18 26.2C22 23.8 26.5 23.8 30 25.5"
            stroke="currentColor"
            strokeWidth="2.2"
            strokeLinecap="round"
            strokeLinejoin="round"
            opacity="0.85"
          />
          {/* Stylized X mark */}
          <path
            d="M11 9.5L25 22.5M25 9.5L11 22.5"
            stroke="currentColor"
            strokeWidth="3.1"
            strokeLinecap="round"
          />
          {/* Learning spark accent */}
          <circle cx="18" cy="7" r="2" fill="currentColor" />
        </svg>
      </div>
      {!compact && (
        <div className="flex flex-col leading-tight min-w-0">
          <span className="truncate font-bold tracking-tight text-base">
            Xilas Learning
          </span>
          <span className="truncate text-[10px] font-medium uppercase tracking-wider text-muted-foreground">
            Concursos
          </span>
        </div>
      )}
    </div>
  );
}
