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
  const expiredRef = useRef(false);
  const onExpireRef = useRef(onExpire);
  onExpireRef.current = onExpire;

  const reset = useCallback(
    (nextSeconds?: number) => {
      expiredRef.current = false;
      setSecondsLeft(
        Math.max(0, Math.round(nextSeconds ?? initialSeconds)),
      );
    },
    [initialSeconds],
  );

  useEffect(() => {
    if (!running) return;
    if (secondsLeft <= 0) {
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
          if (!expiredRef.current) {
            expiredRef.current = true;
            onExpireRef.current?.();
          }
          return 0;
        }
        return prev - 1;
      });
    }, 1000);

    return () => window.clearInterval(id);
  }, [running, secondsLeft]);

  return { secondsLeft, reset };
}
