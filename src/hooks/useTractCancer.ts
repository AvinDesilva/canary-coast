"use client";

import { useState, useEffect } from "react";
import type { TractCancerResponse } from "@/types/safety";
import { DEMO_MODE } from "@/lib/constants";

export type TractCancerState =
  | { status: "loading" | "error" | "no_tract" }
  | { status: "ready"; data: TractCancerResponse };

type Result = { geoid: string; state: TractCancerState };

export function useTractCancer(geoid: string | null): TractCancerState {
  const [result, setResult] = useState<Result | null>(null);

  useEffect(() => {
    if (DEMO_MODE || !geoid) return;

    const controller = new AbortController();
    fetch(`/api/cancer/tract/${geoid}`, { signal: controller.signal })
      .then((res) => {
        if (!res.ok) throw new Error(`Cancer API returned ${res.status}`);
        return res.json() as Promise<TractCancerResponse>;
      })
      .then((data) => setResult({ geoid, state: { status: "ready", data } }))
      .catch((err) => {
        if (controller.signal.aborted) return;
        console.error(err);
        setResult({ geoid, state: { status: "error" } });
      });

    return () => controller.abort();
  }, [geoid]);

  if (!geoid) return { status: "no_tract" };
  // Ignore a previous listing's result while the new tract loads
  return result?.geoid === geoid ? result.state : { status: "loading" };
}
