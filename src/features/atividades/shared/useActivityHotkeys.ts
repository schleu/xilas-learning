import { useEffect, useRef } from "react";

export type HotkeyMap = Record<string, (event: KeyboardEvent) => void>;

export interface UseActivityHotkeysOptions {
  enabled?: boolean;
}

function isEditableTarget(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  const tag = target.tagName.toLowerCase();
  if (tag === "input" || tag === "textarea" || tag === "select") {
    return true;
  }
  if (target.isContentEditable) return true;
  if (target.getAttribute("contenteditable") === "true") return true;
  return false;
}

function normalizeEventKey(event: KeyboardEvent): string {
  if (event.key === " ") return "Space";
  return event.key.length === 1 ? event.key.toLowerCase() : event.key;
}

export function useActivityHotkeys(
  map: HotkeyMap,
  options: UseActivityHotkeysOptions = {},
): void {
  const { enabled = true } = options;
  const mapRef = useRef(map);
  mapRef.current = map;

  useEffect(() => {
    if (!enabled) return;

    const handleKeyDown = (event: KeyboardEvent) => {
      if (isEditableTarget(event.target)) return;

      const key = normalizeEventKey(event);
      const combo = event.ctrlKey || event.metaKey ? `Ctrl+${key}` : key;
      const handler =
        mapRef.current[combo] ??
        mapRef.current[key] ??
        mapRef.current[event.key];

      if (handler) {
        handler(event);
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [enabled]);
}
