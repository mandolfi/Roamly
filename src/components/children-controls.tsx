"use client";
import { useState } from "react";
import { Minus, Plus, Trash2, Undo2 } from "lucide-react";
import { inputCls, labelCls, useApp } from "@/components/app-shell";
import {
  MAX_CHILDREN, childAge, childWithAge, makeChild, type ChildState,
} from "@/lib/local-state";

/** Children count stepper (0–6) + per-child name/age + undo on removal.
 *  Used in My Year and Family so the count can be changed wherever the
 *  family is shown; every change recalculates windows, costs and plans. */
export function ChildrenControls({ compact = false }: { compact?: boolean }) {
  const { t, state, update } = useApp();
  const h = state.household;
  const [removed, setRemoved] = useState<{ child: ChildState; index: number } | null>(null);

  const setChildren = (children: ChildState[]) => update((s) => ({
    ...s, isDemo: false,
    household: { ...s.household, children },
    profile: { ...s.profile, withChildren: children.length > 0 ? true : s.profile.withChildren },
  }));
  const addChild = () => {
    if (h.children.length >= MAX_CHILDREN) return;
    setRemoved(null);
    setChildren([...h.children, makeChild(h.country, h.region, state.year)]);
  };
  const removeChild = (child: ChildState) => {
    setRemoved({ child, index: h.children.findIndex((c) => c.id === child.id) });
    setChildren(h.children.filter((c) => c.id !== child.id));
  };
  const undoRemove = () => {
    if (!removed) return;
    const next = [...h.children];
    next.splice(Math.min(removed.index, next.length), 0, removed.child);
    setChildren(next);
    setRemoved(null);
  };
  const stepBtn = "grid h-11 w-11 shrink-0 place-items-center rounded-full bg-sand text-ink transition hover:bg-sky focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ocean disabled:opacity-40";

  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <span className="text-sm font-extrabold">{t("childrenCount")}</span>
        <span className="inline-flex items-center gap-1.5">
          <button type="button" aria-label={t("removeChild")} disabled={h.children.length === 0}
            className={stepBtn} onClick={() => removeChild(h.children[h.children.length - 1])}>
            <Minus size={16} />
          </button>
          <span aria-live="polite" className="w-10 text-center text-xl font-extrabold">{h.children.length}</span>
          <button type="button" aria-label={t("addChild")} disabled={h.children.length >= MAX_CHILDREN}
            className={stepBtn} onClick={addChild}>
            <Plus size={16} />
          </button>
        </span>
      </div>
      <p className="mt-1.5 text-xs leading-5 text-ink/70">
        {h.children.length === 0 ? t("noChildren") : t("childrenAffectCosts")}
      </p>
      {removed && (
        <p className="mt-3 flex flex-wrap items-center gap-3 rounded-2xl bg-[#FFF3D6] px-4 py-3 text-sm font-semibold text-amber-900" role="status">
          {t("childRemoved").replace("{name}", removed.child.name)}
          <button type="button" onClick={undoRemove}
            className="inline-flex min-h-11 items-center gap-1.5 rounded-full bg-white px-4 text-sm font-extrabold text-ink shadow-sm transition hover:bg-sky focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ocean">
            <Undo2 size={15} />{t("undo")}
          </button>
        </p>
      )}
      <div className="mt-4 space-y-4">
        {h.children.map((child) => (
          <div key={child.id} className={compact ? "" : "rounded-[1.4rem] border border-ink/5 bg-sand/50 p-4 sm:p-5"}>
            <div className="grid grid-cols-[1fr_auto] items-end gap-2">
              <label className={labelCls}>{t("childName")}
                <input className={inputCls} value={child.name} aria-label={t("childName")}
                  onChange={(e) => setChildren(h.children.map((c) => c.id === child.id ? { ...c, name: e.target.value } : c))} />
              </label>
              <button type="button" aria-label={`${t("removeChild")}: ${child.name}`} title={t("removeChild")}
                className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-red-50 text-red-700 transition hover:bg-red-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ocean"
                onClick={() => removeChild(child)}>
                <Trash2 size={15} />
              </button>
            </div>
            <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-semibold text-ink/80">{t("childAge")}</span>
              <span className="inline-flex items-center gap-1.5">
                <button type="button" aria-label={`${child.name} · ${t("childAge")} −1`} className={stepBtn}
                  disabled={childAge(child, state.year) <= 0}
                  onClick={() => setChildren(h.children.map((c) => c.id === child.id ? childWithAge(c, childAge(c, state.year) - 1, state.year) : c))}>
                  <Minus size={16} />
                </button>
                <span className="relative">
                  <input type="number" inputMode="numeric" min={0} max={17}
                    aria-label={`${child.name} · ${t("childAge")}`}
                    className="h-11 w-24 rounded-full border border-ink/10 bg-white px-3 text-center text-base font-extrabold text-ink outline-none transition focus:border-ocean focus:ring-2 focus:ring-ocean/25"
                    value={childAge(child, state.year)}
                    onChange={(e) => setChildren(h.children.map((c) => c.id === child.id ? childWithAge(c, Number(e.target.value), state.year) : c))} />
                </span>
                <button type="button" aria-label={`${child.name} · ${t("childAge")} +1`} className={stepBtn}
                  disabled={childAge(child, state.year) >= 17}
                  onClick={() => setChildren(h.children.map((c) => c.id === child.id ? childWithAge(c, childAge(c, state.year) + 1, state.year) : c))}>
                  <Plus size={16} />
                </button>
                <span className="text-xs font-semibold text-ink/70">{t("yearsOld")}</span>
              </span>
            </div>
          </div>
        ))}
      </div>
      <button type="button" onClick={addChild} disabled={h.children.length >= MAX_CHILDREN}
        className="mt-4 inline-flex min-h-11 items-center gap-1.5 rounded-full bg-sand px-4 text-sm font-extrabold text-ink transition hover:bg-sky focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ocean disabled:opacity-40">
        <Plus size={15} />{t("addChild")}
      </button>
    </div>
  );
}
