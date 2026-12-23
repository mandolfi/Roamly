import clsx from "clsx";
import Link from "next/link";
import type { ComponentProps, ReactNode } from "react";

type Variant = "primary" | "secondary" | "ghost" | "danger";

const base = "inline-flex items-center justify-center gap-1.5 rounded-md px-3 py-1.5 text-[13px] font-semibold transition-colors disabled:opacity-50 disabled:cursor-not-allowed";
const variants: Record<Variant, string> = {
  primary: "bg-blue text-white hover:bg-[#0b5788] border border-blue",
  secondary: "bg-white text-ink border border-line hover:border-blue2",
  ghost: "text-blue2 hover:underline px-1",
  danger: "bg-white text-hol border border-hol/40 hover:bg-hol/5",
};

export function Button({ variant = "secondary", className, ...p }: ComponentProps<"button"> & { variant?: Variant }) {
  return <button className={clsx(base, variants[variant], className)} {...p} />;
}

export function LinkButton({ variant = "secondary", className, ...p }: ComponentProps<typeof Link> & { variant?: Variant }) {
  return <Link className={clsx(base, variants[variant], className)} {...p} />;
}

export function Card({ className, ...p }: ComponentProps<"div">) {
  return <div className={clsx("rounded-lg border border-line bg-white", className)} {...p} />;
}

export function Pill({ tone = "green", children }: { tone?: "green" | "warn" | "blue" | "muted"; children: ReactNode }) {
  const tones = {
    green: "bg-green-soft text-[#1d5e4a]",
    warn: "bg-warn-soft text-warn",
    blue: "bg-[#e3f0f7] text-blue",
    muted: "bg-weekend text-muted",
  };
  return <span className={clsx("inline-block rounded-sm px-1.5 py-0.5 text-[11px] font-bold", tones[tone])}>{children}</span>;
}

export function Field({ label, hint, children }: { label: string; hint?: string; children: ReactNode }) {
  return (
    <label className="block">
      <span className="mb-1 block text-[13px] font-semibold">{label}</span>
      {children}
      {hint && <span className="mt-1 block text-xs text-muted">{hint}</span>}
    </label>
  );
}

export const inputCls = "w-full rounded-md border border-line bg-white px-2.5 py-1.5 text-sm focus:border-blue2 focus:outline-none";

export function Notice({ tone = "warn", children }: { tone?: "warn" | "info"; children: ReactNode }) {
  return (
    <div className={clsx("rounded-md border-l-4 px-3 py-2 text-[13px]", tone === "warn" ? "border-leave bg-[#fff8e6]" : "border-blue2 bg-[#eef6fa]")}>
      {children}
    </div>
  );
}

import { formats, type Locale } from "@/i18n/core";

/** Prefer f.euro from useT()/getT(): this one needs the locale passed. */
export const euro = (n: number, loc: Locale = "en") => formats(loc).euro(n);
