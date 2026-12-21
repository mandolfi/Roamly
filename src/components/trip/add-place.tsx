"use client";
import { useState, useTransition } from "react";
import { Button, inputCls } from "@/components/ui";
import type { Place } from "@/domain/trips/types";
import { geocodeAction } from "@/app/viaggi/actions";

export function AddPlace({ onAdd, placeholder, near, children }: { onAdd: (p: Place) => void; placeholder: string; near?: string; children?: React.ReactNode }) {
  const [q, setQ] = useState("");
  const [err, setErr] = useState<string | null>(null);
  const [pending, start] = useTransition();
  return (
    <form
      className="flex flex-wrap items-center gap-2"
      onSubmit={(e) => {
        e.preventDefault();
        start(async () => {
          const r = await geocodeAction(q, near);
          if (!r) return setErr("Luogo non trovato: prova ad aggiungere la città o il paese.");
          setErr(null);
          setQ("");
          onAdd(r);
        });
      }}
    >
      <input className={`${inputCls} max-w-72`} value={q} onChange={(e) => setQ(e.target.value)} placeholder={placeholder} maxLength={120} />
      {children}
      <Button disabled={pending || !q.trim()}>{pending ? "Cerco…" : "Aggiungi"}</Button>
      {err && <span className="text-xs text-hol">{err}</span>}
    </form>
  );
}
