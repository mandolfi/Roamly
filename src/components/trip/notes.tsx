"use client";
import { useState } from "react";
import { Button, Card, inputCls } from "@/components/ui";
import { useT } from "@/i18n/client";
import type { TripCtx } from "./trip-view";

export function NotesTab({ c }: { c: TripCtx }) {
  const { t: tr } = useT();
  const t = c.trip;
  return (
    <div className="grid gap-4 md:grid-cols-2">
      <List title={tr("Decisions taken")} items={t.decisions} onChange={(decisions) => c.update({ decisions })} placeholder={tr("e.g. No flying: we go by car")} />
      <List title={tr("Still to decide")} items={t.openQuestions} onChange={(openQuestions) => c.update({ openQuestions })} placeholder={tr("e.g. One more night in Cologne?")}
        onMove={(i) => c.update({ openQuestions: t.openQuestions.filter((_, k) => k !== i), decisions: [...t.decisions, t.openQuestions[i]] })} />
    </div>
  );
}

function List({ title, items, onChange, placeholder, onMove }: { title: string; items: string[]; onChange: (v: string[]) => void; placeholder: string; onMove?: (i: number) => void }) {
  const { t } = useT();
  const [v, setV] = useState("");
  return (
    <Card className="p-4 text-[13px]">
      <h3 className="mb-2 text-sm font-bold">{title}</h3>
      <ul className="mb-3 space-y-1">
        {items.map((x, i) => (
          <li key={i} className="flex items-start gap-2">
            <span className="flex-1">• {x}</span>
            {onMove && <Button variant="ghost" onClick={() => onMove(i)}>{t("Decided")}</Button>}
            <Button variant="ghost" onClick={() => onChange(items.filter((_, k) => k !== i))}>{t("Remove")}</Button>
          </li>
        ))}
      </ul>
      <form className="flex gap-2" onSubmit={(e) => { e.preventDefault(); if (v.trim()) { onChange([...items, v.trim().slice(0, 300)]); setV(""); } }}>
        <input className={inputCls} value={v} onChange={(e) => setV(e.target.value)} placeholder={placeholder} />
        <Button disabled={!v.trim()}>{t("Add")}</Button>
      </form>
    </Card>
  );
}
