"use client";
import clsx from "clsx";
import { useState } from "react";
import { inputCls } from "@/components/ui";

/** Text input that commits on blur or Enter, so every keystroke does not hit the server. */
export function TextIn({ value, onCommit, className, ...p }: { value?: string; onCommit: (v: string) => void; className?: string; placeholder?: string; type?: string; "aria-label"?: string }) {
  const [v, setV] = useState(value ?? "");
  const [prev, setPrev] = useState(value);
  if (prev !== value) {
    setPrev(value);
    setV(value ?? "");
  }
  return (
    <input
      {...p}
      className={clsx(inputCls, className)}
      value={v}
      onChange={(e) => setV(e.target.value)}
      onBlur={() => v !== (value ?? "") && onCommit(v)}
      onKeyDown={(e) => e.key === "Enter" && (e.target as HTMLInputElement).blur()}
    />
  );
}

export function NumIn({ value, onCommit, className, ...p }: { value?: number; onCommit: (v: number | undefined) => void; className?: string; placeholder?: string; step?: string; "aria-label"?: string }) {
  const [v, setV] = useState(value == null ? "" : String(value));
  const [prev, setPrev] = useState(value);
  if (prev !== value) {
    setPrev(value);
    setV(value == null ? "" : String(value));
  }
  return (
    <input
      {...p}
      inputMode="decimal"
      className={clsx(inputCls, "tabular-nums", className)}
      value={v}
      onChange={(e) => setV(e.target.value)}
      onBlur={() => {
        const n = v.trim() === "" ? undefined : Number(v.replace(",", "."));
        if (n !== undefined && (!Number.isFinite(n) || n < 0)) return setV(value == null ? "" : String(value));
        if (n !== value) onCommit(n);
      }}
      onKeyDown={(e) => e.key === "Enter" && (e.target as HTMLInputElement).blur()}
    />
  );
}

export function DateIn({ value, onCommit, className, min, max }: { value?: string; onCommit: (v: string | undefined) => void; className?: string; min?: string; max?: string }) {
  return <input type="date" className={clsx(inputCls, className)} value={value ?? ""} min={min} max={max} onChange={(e) => onCommit(e.target.value || undefined)} />;
}

export const uid = () => Math.random().toString(36).slice(2, 10);
