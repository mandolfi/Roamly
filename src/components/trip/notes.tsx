"use client";
import { useState } from "react";
import { Button, Card, inputCls } from "@/components/ui";
import type { TripCtx } from "./trip-view";

export function NotesTab({ c }: { c: TripCtx }) {
  const t = c.trip;
  return (
    <div className="grid gap-4 md:grid-cols-2">
      <List title="Decisioni già prese" items={t.decisions} onChange={(decisions) => c.update({ decisions })} placeholder="es. Niente aereo: andiamo in auto" />
      <List title="Cose ancora da decidere" items={t.openQuestions} onChange={(openQuestions) => c.update({ openQuestions })} placeholder="es. Una notte in più a Colonia?"
        onMove={(i) => c.update({ openQuestions: t.openQuestions.filter((_, k) => k !== i), decisions: [...t.decisions, t.openQuestions[i]] })} />
    </div>
  );
}

function List({ title, items, onChange, placeholder, onMove }: { title: string; items: string[]; onChange: (v: string[]) => void; placeholder: string; onMove?: (i: number) => void }) {
  const [v, setV] = useState("");
  return (
    <Card className="p-4 text-[13px]">
      <h3 className="mb-2 text-sm font-bold">{title}</h3>
      <ul className="mb-3 space-y-1">
        {items.map((x, i) => (
          <li key={i} className="flex items-start gap-2">
            <span className="flex-1">• {x}</span>
            {onMove && <Button variant="ghost" onClick={() => onMove(i)}>Deciso</Button>}
            <Button variant="ghost" onClick={() => onChange(items.filter((_, k) => k !== i))}>Togli</Button>
          </li>
        ))}
      </ul>
      <form className="flex gap-2" onSubmit={(e) => { e.preventDefault(); if (v.trim()) { onChange([...items, v.trim().slice(0, 300)]); setV(""); } }}>
        <input className={inputCls} value={v} onChange={(e) => setV(e.target.value)} placeholder={placeholder} />
        <Button disabled={!v.trim()}>Aggiungi</Button>
      </form>
    </Card>
  );
}
