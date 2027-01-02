import { useCallback, useState } from "react";

export function useLocalStorageState<T>(
  key: string,
  initialValue: T,
  options: {
    serialize?: (value: T) => string;
    deserialize?: (raw: string) => T;
  } = {},
): [T, (next: T | ((prev: T) => T)) => void] {
  const serialize = options.serialize ?? JSON.stringify;
  const deserialize = options.deserialize ?? ((raw: string) => JSON.parse(raw) as T);

  const [value, setValue] = useState<T>(() => {
    if (typeof window === "undefined") return initialValue;
    try {
      const raw = window.localStorage.getItem(key);
      if (raw === null) return initialValue;
      return deserialize(raw);
    } catch {
      return initialValue;
    }
  });

  const updateValue = useCallback(
    (next: T | ((prev: T) => T)) => {
      setValue((prev) => {
        const resolved =
          typeof next === "function" ? (next as (p: T) => T)(prev) : next;
        try {
          window.localStorage.setItem(key, serialize(resolved));
        } catch {
          // ignore storage failures
        }
        return resolved;
      });
    },
    [key, serialize],
  );

  return [value, updateValue];
}
