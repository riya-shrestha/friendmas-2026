"use client";

import { useEffect, useRef, useState } from "react";

/** Fetch now and then every `ms` milliseconds. Keeps the last good value if one poll fails. */
export function usePoll<T>(load: () => Promise<T>, ms = 5000): { data: T | null; error: boolean } {
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState(false);
  const loadRef = useRef(load);
  loadRef.current = load;
  useEffect(() => {
    let alive = true;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const tick = async () => {
      try {
        const v = await loadRef.current();
        if (alive) {
          setData(v);
          setError(false);
        }
      } catch {
        if (alive) setError(true);
      }
      if (alive) timer = setTimeout(tick, ms);
    };
    tick();
    return () => {
      alive = false;
      if (timer) clearTimeout(timer);
    };
  }, [ms]);
  return { data, error };
}
