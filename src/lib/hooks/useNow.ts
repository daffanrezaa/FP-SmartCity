"use client";
import { useEffect, useState } from "react";

/** Current time, refreshed every `intervalMs` (default 5 s). Use for status/volume calculations in render. */
export function useNow(intervalMs = 5000): number {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), intervalMs);
    return () => clearInterval(id);
  }, [intervalMs]);
  return now;
}
