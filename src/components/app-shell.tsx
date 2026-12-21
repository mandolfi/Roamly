"use client";
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Compass, Menu, X } from "lucide-react";
import { LANGUAGES, translate, type AppLanguage, type MessageKey } from "@/i18n/messages";
import { loadState, saveState, type RoamlyState } from "@/lib/local-state";

interface AppContextValue {
  language: AppLanguage; setLanguage: (l: AppLanguage) => void;
  t: (key: MessageKey) => string;
  state: RoamlyState; update: (fn: (s: RoamlyState) => RoamlyState) => void; ready: boolean;
}
const Ctx = createContext<AppContextValue | null>(null);
export function useApp(): AppContextValue {
  const ctx = useContext(Ctx);
  if (!ctx) throw new Error("useApp must be used inside AppShell");
  return ctx;
}
const NAV: Array<{ href: string; key: MessageKey }> = [
  { href: "/", key: "navHome" }, { href: "/year", key: "navYear" }, { href: "/trip", key: "navTrip" },
  { href: "/trips", key: "navTrips" }, { href: "/discovery", key: "navDiscovery" }, { href: "/advisor", key: "navAdvisor" },
  { href: "/profile", key: "navProfile" }, { href: "/travel-profile", key: "navTravelProfile" }, { href: "/account", key: "navAccount" },
];
export function AppShell({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const [language, setLanguageState] = useState<AppLanguage>("en");
  const [state, setState] = useState<RoamlyState>(() => loadState());
  const [ready, setReady] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  useEffect(() => {
    const saved = window.localStorage.getItem("roamly-language");
    if (saved === "en" || saved === "it" || saved === "de") setLanguageState(saved);
    setState(loadState()); setReady(true);
  }, []);
  const setLanguage = useCallback((l: AppLanguage) => {
    setLanguageState(l);
    try { window.localStorage.setItem("roamly-language", l); } catch { /* ignore */ }
    document.documentElement.lang = l;
  }, []);
  const update = useCallback((fn: (s: RoamlyState) => RoamlyState) => {
    setState((prev) => { const next = fn(prev); saveState(next); return next; });
  }, []);
  const value = useMemo<AppContextValue>(() => ({
    language, setLanguage, t: (key) => translate(language, key), state, update, ready,
  }), [language, setLanguage, state, update, ready]);
  const t = value.t;
  return (
    <Ctx.Provider value={value}>
      <div className="min-h-screen bg-sand text-ink">
        <a href="#main" className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-4 focus:z-50 focus:rounded-full focus:bg-ink focus:px-4 focus:py-2 focus:text-white">Skip to content</a>
        <header className="sticky top-0 z-40 border-b border-ink/5 bg-sand/90 backdrop-blur print:hidden">
          <div className="mx-auto flex max-w-7xl items-center justify-between gap-3 px-4 py-3 sm:px-6">
            <Link href="/" className="flex items-center gap-2 text-xl font-extrabold tracking-tight" aria-label="Roamly home">
              <span className="grid h-9 w-9 place-items-center rounded-xl bg-ocean text-white"><Compass size={19} /></span>
              roamly<span className="-ml-2 text-coral">.</span>
            </Link>
            <nav className="hidden items-center gap-1 lg:flex" aria-label="Main">
              {NAV.map((item) => (
                <Link key={item.href} href={item.href} aria-current={pathname === item.href ? "page" : undefined}
                  className={`rounded-full px-3 py-2 text-[13px] font-semibold transition ${pathname === item.href ? "bg-ink text-white" : "text-ink/65 hover:bg-white hover:text-ink"}`}>
                  {t(item.key)}
                </Link>
              ))}
            </nav>
            <div className="flex items-center gap-2">
              <label className="sr-only" htmlFor="language-select">Language</label>
              <select id="language-select" value={language} onChange={(e) => setLanguage(e.target.value as AppLanguage)}
                className="rounded-full border border-ink/10 bg-white px-3 py-2 text-xs font-bold uppercase">
                {LANGUAGES.map((l) => <option key={l} value={l}>{l}</option>)}
              </select>
              <Link href="/login" className="hidden rounded-full bg-coral px-4 py-2 text-xs font-bold text-white sm:block">{t("signIn")}</Link>
              <button className="rounded-full border border-ink/10 bg-white p-2 lg:hidden" aria-expanded={menuOpen} aria-label="Menu" onClick={() => setMenuOpen(!menuOpen)}>
                {menuOpen ? <X size={18} /> : <Menu size={18} />}
              </button>
            </div>
          </div>
          {menuOpen && (
            <nav className="grid gap-1 px-4 pb-4 lg:hidden" aria-label="Mobile">
              {NAV.map((item) => (
                <Link key={item.href} href={item.href} onClick={() => setMenuOpen(false)}
                  className={`rounded-xl px-4 py-3 text-sm font-semibold ${pathname === item.href ? "bg-ink text-white" : "bg-white text-ink/70"}`}>{t(item.key)}</Link>
              ))}
            </nav>
          )}
        </header>
        <main id="main">{children}</main>
        <footer className="border-t border-ink/5 py-8 print:hidden">
          <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 text-xs text-ink/50 sm:px-6">
            <span><strong className="text-ink">roamly.</strong> {t("tagline")}</span>
            <span>{t("indicativeEstimate")} · {t("pricingFree")}</span>
          </div>
        </footer>
      </div>
    </Ctx.Provider>
  );
}
export function Badge({ kind, children }: { kind: "verified" | "estimate" | "ai" | "neutral"; children: ReactNode }) {
  const styles = {
    verified: "bg-emerald-100 text-emerald-900", estimate: "bg-amber-100 text-amber-900",
    ai: "bg-violet-100 text-violet-900", neutral: "bg-ink/5 text-ink/60",
  } as const;
  return <span className={`inline-flex items-center rounded-full px-2.5 py-1 text-[10px] font-bold ${styles[kind]}`}>{children}</span>;
}
const GRADIENTS = [
  "linear-gradient(135deg,#176B87,#7FC8BC)", "linear-gradient(135deg,#F28B62,#F6C177)",
  "linear-gradient(135deg,#477B62,#A9D3A0)", "linear-gradient(135deg,#2B4C7E,#8EC9E8)",
  "linear-gradient(135deg,#8E5EA2,#E8A2C8)", "linear-gradient(135deg,#C96F4A,#F2D492)",
];
export function DestinationPhoto({ name, className = "h-40" }: { name: string; className?: string }) {
  const seed = [...name].reduce((a, c) => a + c.charCodeAt(0), 0);
  return (
    <div className={`relative overflow-hidden ${className}`} style={{ background: GRADIENTS[seed % GRADIENTS.length] }} role="img" aria-label={name}>
      {/* Illustrative photo; gradient fallback stays visible if the image service is unavailable. */}
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={`https://picsum.photos/seed/roamly-${encodeURIComponent(name)}/900/560`} alt="" loading="lazy"
        className="absolute inset-0 h-full w-full object-cover" onError={(e) => { (e.target as HTMLImageElement).style.display = "none"; }} />
      <div className="absolute inset-0 bg-gradient-to-t from-black/35 to-transparent" />
    </div>
  );
}
export function Card({ children, className = "" }: { children: ReactNode; className?: string }) {
  return <section className={`rounded-3xl bg-white p-6 shadow-soft ${className}`}>{children}</section>;
}
export const inputCls = "w-full rounded-xl border border-ink/10 bg-sand/60 px-3 py-2.5 text-sm outline-none focus:border-ocean focus:ring-2 focus:ring-ocean/25";
export const labelCls = "block text-xs font-semibold text-ink/60";
