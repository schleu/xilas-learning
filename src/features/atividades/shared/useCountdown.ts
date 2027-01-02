import { useCallback, useEffect, useRef, useState } from "react";

export interface UseCountdownOptions {
  initialSeconds: number;
  running: boolean;
  onExpire?: () => void;
}

export function useCountdown({
  initialSeconds,
  running,
  onExpire,
}: UseCountdownOptions) {
  const [secondsLeft, setSecondsLeft] = useState(
    Math.max(0, Math.round(initialSeconds)),
  );
  const secondsLeftRef = useRef(secondsLeft);
  secondsLeftRef.current = secondsLeft;
  const expiredRef = useRef(false);
  const onExpireRef = useRef(onExpire);
  onExpireRef.current = onExpire;

  const reset = useCallback(
    (nextSeconds?: number) => {
      const normalized = Math.max(0, Math.round(nextSeconds ?? initialSeconds));
      expiredRef.current = false;
      secondsLeftRef.current = normalized;
      setSecondsLeft(normalized);
    },
    [initialSeconds],
  );

  useEffect(() => {
    if (!running) return;
    if (secondsLeftRef.current <= 0) {
      if (!expiredRef.current) {
        expiredRef.current = true;
        onExpireRef.current?.();
      }
      return;
    }

    const id = window.setInterval(() => {
      setSecondsLeft((prev) => {
        if (prev <= 1) {
          window.clearInterval(id);
          secondsLeftRef.current = 0;
          if (!expiredRef.current) {
            expiredRef.current = true;
            onExpireRef.current?.();
          }
          return 0;
        }
        const next = prev - 1;
        secondsLeftRef.current = next;
        return next;
      });
    }, 1000);

    return () => window.clearInterval(id);
  }, [running]);

  return { secondsLeft, reset };
}
