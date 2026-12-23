"use client";
import { useRef, useState } from "react";
import { planStepAction, startPlanAction, type PlanResult } from "@/app/trips/plan-actions";
import { nextStep, type PlanPrefs } from "@/domain/trips/plan";
import type { Trip } from "@/domain/trips/types";

/** Drives the planner one step at a time. Lives in the trip page, so changing tab does not stop or double it. */
export function usePlanner(trip: Trip, replace: (t: Trip) => void) {
  const [running, setRunning] = useState(false);
  const [result, setResult] = useState<PlanResult | null>(null);
  const busy = useRef(false);

  const drive = async (from: Trip) => {
    let t = from;
    for (let step = nextStep(t); step; step = nextStep(t)) {
      const r = await planStepAction(t.id, step);
      setResult(r);
      if (!r.ok) return;
      replace(r.trip);
      // A step that did not move on would loop forever.
      if (nextStep(r.trip) === step) return;
      t = r.trip;
    }
  };
  const guarded = async (fn: () => Promise<boolean>) => {
    if (busy.current) return false;
    busy.current = true;
    setRunning(true);
    setResult(null);
    try {
      return await fn();
    } finally {
      busy.current = false;
      setRunning(false);
    }
  };
  return {
    running,
    result,
    start: (prefs: PlanPrefs, onStarted?: () => void) => guarded(async () => {
      const r = await startPlanAction(trip.id, prefs);
      setResult(r);
      if (!r.ok) return false;
      replace(r.trip);
      onStarted?.();
      await drive(r.trip);
      return true;
    }),
    resume: () => guarded(async () => (await drive(trip), true)),
  };
}
export type Planner = ReturnType<typeof usePlanner>;
