import { useState } from "react";
import { cn } from "@/lib/utils";

const AVATAR_PALETTE = [
  "bg-blue-600",
  "bg-emerald-600",
  "bg-violet-600",
  "bg-amber-600",
  "bg-rose-600",
  "bg-cyan-600",
  "bg-indigo-600",
  "bg-teal-600",
];

function getInitials(name: string): string {
  const parts = name
    .trim()
    .replace(/^@+/, "")
    .split(/\s+/)
    .filter(Boolean);
  if (parts.length === 0) return "X";
  if (parts.length === 1) return parts[0]!.slice(0, 2).toUpperCase();
  return `${parts[0]![0] ?? ""}${parts[parts.length - 1]![0] ?? ""}`.toUpperCase();
}

function getColorClass(seed: string): string {
  let hash = 0;
  for (let i = 0; i < seed.length; i += 1) {
    hash = (hash * 31 + seed.charCodeAt(i)) >>> 0;
  }
  return AVATAR_PALETTE[hash % AVATAR_PALETTE.length]!;
}

const SIZE_CLASSES = {
  sm: "h-7 w-7 text-[11px]",
  md: "h-9 w-9 text-xs",
  lg: "h-16 w-16 text-lg",
} as const;

export interface AvatarProps {
  src?: string | null;
  name: string;
  seed?: string;
  size?: keyof typeof SIZE_CLASSES;
  className?: string;
}

export function Avatar({
  src,
  name,
  seed,
  size = "md",
  className,
}: AvatarProps) {
  const [failed, setFailed] = useState(false);
  const showImage = Boolean(src) && !failed;
  const initials = getInitials(name);
  const colorClass = getColorClass(seed ?? name);

  return (
    <span
      className={cn(
        "relative inline-flex shrink-0 items-center justify-center overflow-hidden rounded-full font-semibold text-white select-none",
        SIZE_CLASSES[size],
        !showImage && colorClass,
        className,
      )}
    >
      {showImage ? (
        <img
          src={src!}
          alt={name}
          onError={() => setFailed(true)}
          className="h-full w-full object-cover"
        />
      ) : (
        <span aria-hidden="true">{initials}</span>
      )}
    </span>
  );
}
