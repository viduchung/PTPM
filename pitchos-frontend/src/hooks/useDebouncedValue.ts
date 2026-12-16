import { useEffect, useState } from "react";

/** Tra ve gia tri sau khi nguoi dung ngung go trong `delayMs` (FR-U02: debounce khi tim kiem). */
export function useDebouncedValue<T>(value: T, delayMs = 400): T {
  const [debounced, setDebounced] = useState(value);

  useEffect(() => {
    const timer = window.setTimeout(() => setDebounced(value), delayMs);
    return () => window.clearTimeout(timer);
  }, [value, delayMs]);

  return debounced;
}
