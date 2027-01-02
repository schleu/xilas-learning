import { useEffect, useRef } from "react";

export function useFocusGuard(enabled: boolean, onLeave: () => void) {
  const onLeaveRef = useRef(onLeave);
  onLeaveRef.current = onLeave;
  const triggeredRef = useRef(false);

  useEffect(() => {
    if (!enabled) {
      triggeredRef.current = false;
      return;
    }

    const trigger = () => {
      if (triggeredRef.current) return;
      triggeredRef.current = true;
      onLeaveRef.current();
    };

    const handleVisibility = () => {
      if (document.hidden) trigger();
    };
    const handleBlur = () => trigger();

    document.addEventListener("visibilitychange", handleVisibility);
    window.addEventListener("blur", handleBlur);

    return () => {
      document.removeEventListener("visibilitychange", handleVisibility);
      window.removeEventListener("blur", handleBlur);
    };
  }, [enabled]);
}
