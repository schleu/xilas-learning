import * as React from "react";
import { cn } from "@/lib/utils";

interface TooltipProps {
  content: string;
  side?: "top" | "right" | "bottom" | "left";
  disabled?: boolean;
  wrap?: boolean;
  children: React.ReactNode;
  className?: string;
}

export function Tooltip({
  content,
  side = "top",
  disabled = false,
  wrap = false,
  children,
  className,
}: TooltipProps) {
  if (disabled || !content) {
    return <>{children}</>;
  }

  const positionClasses = {
    top: "bottom-full left-1/2 -translate-x-1/2 mb-1.5",
    bottom: "top-full left-1/2 -translate-x-1/2 mt-1.5",
    right: "left-full top-1/2 -translate-y-1/2 ml-2",
    left: "right-full top-1/2 -translate-y-1/2 mr-2",
  }[side];

  return (
    <span className={cn("group/tooltip relative inline-flex", className)}>
      {children}
      <span
        role="tooltip"
        className={cn(
          "pointer-events-none absolute z-50 rounded-md bg-foreground px-2.5 py-1 text-xs font-medium text-background shadow-md opacity-0 transition-opacity duration-150 group-hover/tooltip:opacity-100 group-focus-within/tooltip:opacity-100",
          wrap ? "w-max max-w-xs whitespace-normal text-left" : "whitespace-nowrap",
          positionClasses,
        )}
      >
        {content}
      </span>
    </span>
  );
}
