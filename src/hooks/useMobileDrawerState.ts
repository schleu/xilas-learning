import { useEffect } from "react";

export function useMobileDrawerState(
  open: boolean,
  onClose: () => void,
  desktopBreakpointPx = 768,
) {
  useEffect(() => {
    if (!open) return;

    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        onClose();
      }
    };

    const mediaQuery =
      typeof window !== "undefined" && typeof window.matchMedia === "function"
        ? window.matchMedia(`(min-width: ${desktopBreakpointPx}px)`)
        : null;

    const handleMediaChange = (event: MediaQueryListEvent) => {
      if (event.matches) onClose();
    };

    window.addEventListener("keydown", handleKeyDown);
    mediaQuery?.addEventListener?.("change", handleMediaChange);

    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener("keydown", handleKeyDown);
      mediaQuery?.removeEventListener?.("change", handleMediaChange);
    };
  }, [open, onClose, desktopBreakpointPx]);
}
