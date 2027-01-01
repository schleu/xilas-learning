import { useCallback, useEffect, useRef, useState } from "react";

export function useStopwatch(running: boolean) {
  const [elapsedMs, setElapsedMs] = useState(0);
  const startedAtRef = useRef<number | null>(null);
  const accumulatedRef = useRef(0);

  useEffect(() => {
    if (!running) {
      if (startedAtRef.current !== null) {
        accumulatedRef.current += Date.now() - startedAtRef.current;
        startedAtRef.current = null;
        setElapsedMs(accumulatedRef.current);
      }
      return;
    }

    startedAtRef.current = Date.now();
    const id = window.setInterval(() => {
      if (startedAtRef.current !== null) {
        setElapsedMs(accumulatedRef.current + (Date.now() - startedAtRef.current));
      }
    }, 250);

    return () => window.clearInterval(id);
  }, [running]);

  const reset = useCallback(() => {
    accumulatedRef.current = 0;
    startedAtRef.current = running ? Date.now() : null;
    setElapsedMs(0);
  }, [running]);

  const getElapsedMs = useCallback(() => {
    if (startedAtRef.current !== null) {
      return accumulatedRef.current + (Date.now() - startedAtRef.current);
    }
    return accumulatedRef.current;
  }, []);

  return {
    elapsedMs,
    elapsedSeconds: Math.floor(elapsedMs / 1000),
    getElapsedMs,
    reset,
  };
}
