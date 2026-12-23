"use client";
import { createContext, useContext, useMemo, type ReactNode } from "react";
import { bindT, formats, type Locale } from "./core";

const Ctx = createContext<Locale>("en");

export function I18nProvider({ locale, children }: { locale: Locale; children: ReactNode }) {
  return <Ctx.Provider value={locale}>{children}</Ctx.Provider>;
}

/** Translation and formats for client components. */
export function useT() {
  const locale = useContext(Ctx);
  return useMemo(() => ({ locale, t: bindT(locale), f: formats(locale) }), [locale]);
}


export { rich } from "./rich";
