"use client";
import { useState, useTransition } from "react";
import { Button, inputCls } from "@/components/ui";
import type { Place } from "@/domain/trips/types";
import { geocodeAction } from "@/app/trips/actions";
import { useT } from "@/i18n/client";

export function AddPlace({ onAdd, placeholder, near, children }: { onAdd: (p: Place) => void; placeholder: string; near?: string; children?: React.ReactNode }) {
  const { t } = useT();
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
          if (!r) return setErr(t("Place not found: try adding the city or the country."));
          setErr(null);
          setQ("");
          onAdd(r);
        });
      }}
    >
      <input className={`${inputCls} max-w-72`} value={q} onChange={(e) => setQ(e.target.value)} placeholder={placeholder} maxLength={120} />
      {children}
      <Button disabled={pending || !q.trim()}>{pending ? t("Searching…") : t("Add")}</Button>
      {err && <span className="text-xs text-hol">{err}</span>}
    </form>
  );
}
