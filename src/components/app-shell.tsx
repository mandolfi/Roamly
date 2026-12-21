"use client";
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  BadgeCheck, ChevronDown, Globe, Heart, Info, Menu, SlidersHorizontal,
  Sparkles, UserRound, Users, X,
} from "lucide-react";
import { LANGUAGES, translate, type AppLanguage, type MessageKey } from "@/i18n/messages";
import { loadState, saveState, type RoamlyState } from "@/lib/local-state";
import { imageForDestination } from "@/lib/images";

/* ------------------------------------------------------------------ */
/* App context — contract used by every page (unchanged).              */
/* ------------------------------------------------------------------ */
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

/* Primary navigation stays short; family/profile/account live in the
 * profile menu (desktop) and in the full mobile menu. */
const PRIMARY_NAV: Array<{ href: string; key: MessageKey }> = [
  { href: "/", key: "navHome" },
  { href: "/year", key: "navYear" },
  { href: "/trip", key: "navTrip" },
  { href: "/trips", key: "navTrips" },
  { href: "/discovery", key: "navDiscovery" },
  { href: "/advisor", key: "navAdvisor" },
];
const SECONDARY_NAV: Array<{ href: string; key: MessageKey; icon: typeof Users }> = [
  { href: "/profile", key: "navProfile", icon: Users },
  { href: "/travel-profile", key: "navTravelProfile", icon: SlidersHorizontal },
  { href: "/account", key: "navAccount", icon: UserRound },
];

function isActive(pathname: string | null, href: string): boolean {
  if (!pathname) return false;
  return href === "/" ? pathname === "/" : pathname === href || pathname.startsWith(`${href}/`);
}

/** Roamly mark: a sun rising over two peaks, in a deep-sea rounded square. */
export function RoamlyLogo({ light = false }: { light?: boolean }) {
  return (
    <span className="inline-flex items-center gap-2.5">
      <svg width="38" height="38" viewBox="0 0 40 40" aria-hidden="true" className="shrink-0 drop-shadow-sm">
        <defs>
          <linearGradient id="roamly-mark" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#00A9CE" />
            <stop offset="100%" stopColor="#006BA6" />
          </linearGradient>
        </defs>
        <rect width="40" height="40" rx="12" fill="url(#roamly-mark)" />
        <circle cx="27.5" cy="12.5" r="3.4" fill="#FFB703" />
        <path d="M6 30 L16.5 15 L22 23 L25.5 18.5 L34 30 Z" fill="#FFFFFF" />
        <path d="M6 30 L16.5 15 L19.5 19.5 L13 30 Z" fill="#C9F0FF" />
      </svg>
      <span className={`text-[22px] font-extrabold tracking-tight ${light ? "text-white" : "text-deep"}`}>
        Roamly<span className="text-ember">.</span>
      </span>
    </span>
  );
}

export function AppShell({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const [language, setLanguageState] = useState<AppLanguage>("en");
  const [state, setState] = useState<RoamlyState>(() => loadState());
  const [ready, setReady] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);

  useEffect(() => {
    const saved = window.localStorage.getItem("roamly-language");
    if (saved === "en" || saved === "it" || saved === "de") setLanguageState(saved);
    setState(loadState()); setReady(true);
  }, []);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 8);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  useEffect(() => { setMenuOpen(false); setProfileOpen(false); }, [pathname]);

  useEffect(() => {
    if (!profileOpen && !menuOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") { setProfileOpen(false); setMenuOpen(false); }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [profileOpen, menuOpen]);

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
  const initial = (state.household.adults[0]?.name ?? "R").trim().charAt(0).toUpperCase() || "R";

  return (
    <Ctx.Provider value={value}>
      <div className="min-h-screen bg-sand font-sans text-ink">
        <a href="#main" className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-4 focus:z-[60] focus:rounded-full focus:bg-deep focus:px-5 focus:py-2.5 focus:text-sm focus:font-bold focus:text-white">
          {t("skipToContent")}
        </a>

        <header className={`sticky top-0 z-40 print:hidden transition-shadow duration-300 ${scrolled ? "shadow-header" : ""}`}>
          <div className="border-b border-ink/5 bg-cream/90 backdrop-blur-xl">
            <div className="mx-auto flex h-[72px] max-w-7xl items-center justify-between gap-3 px-4 sm:px-6 lg:px-8">
              <Link href="/" aria-label="Roamly" className="shrink-0 rounded-2xl">
                <RoamlyLogo />
              </Link>

              <nav className="hidden items-center gap-1 lg:flex" aria-label={t("mainNav")}>
                {PRIMARY_NAV.map((item) => {
                  const active = isActive(pathname, item.href);
                  return (
                    <Link key={item.href} href={item.href} aria-current={active ? "page" : undefined}
                      className={`inline-flex min-h-[44px] items-center rounded-full px-4 py-2 text-sm font-bold transition ${
                        active ? "bg-deep text-white shadow-soft" : "text-ink/65 hover:bg-sky/70 hover:text-deep"
                      }`}>
                      {t(item.key)}
                    </Link>
                  );
                })}
              </nav>

              <div className="flex items-center gap-2 sm:gap-3">
                <div className="relative">
                  <Globe size={16} aria-hidden="true" className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-ocean" />
                  <label className="sr-only" htmlFor="language-select">{t("languageLabel")}</label>
                  <select id="language-select" value={language}
                    onChange={(e) => setLanguage(e.target.value as AppLanguage)}
                    className="min-h-[44px] cursor-pointer appearance-none rounded-full border border-ink/10 bg-white py-2 pl-9 pr-8 text-sm font-extrabold uppercase tracking-wide text-deep shadow-soft transition hover:border-ocean/40">
                    {LANGUAGES.map((l) => <option key={l} value={l}>{l}</option>)}
                  </select>
                  <ChevronDown size={15} aria-hidden="true" className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-ink/70" />
                </div>

                <div className="relative hidden lg:block">
                  <button type="button" aria-haspopup="menu" aria-expanded={profileOpen} aria-label={t("profileMenu")}
                    onClick={() => setProfileOpen((v) => !v)}
                    className="flex min-h-[44px] items-center gap-1.5 rounded-full border border-ink/10 bg-white py-1.5 pl-1.5 pr-3 shadow-soft transition hover:border-ocean/40">
                    <span className="grid h-8 w-8 place-items-center rounded-full bg-gradient-to-br from-lagoon to-deep text-sm font-extrabold text-white">{initial}</span>
                    <ChevronDown size={15} aria-hidden="true" className={`text-ink/70 transition-transform ${profileOpen ? "rotate-180" : ""}`} />
                  </button>
                  {profileOpen && (
                    <>
                      <button type="button" aria-hidden="true" tabIndex={-1} onClick={() => setProfileOpen(false)}
                        className="fixed inset-0 z-40 cursor-default" />
                      <div role="menu" aria-label={t("profileMenu")}
                        className="absolute right-0 z-50 mt-2 w-60 overflow-hidden rounded-3xl border border-ink/5 bg-white p-2 shadow-lift">
                        {SECONDARY_NAV.map((item) => {
                          const Icon = item.icon;
                          const active = isActive(pathname, item.href);
                          return (
                            <Link key={item.href} href={item.href} role="menuitem"
                              aria-current={active ? "page" : undefined}
                              className={`flex min-h-[44px] items-center gap-3 rounded-2xl px-3.5 py-2.5 text-sm font-bold transition ${
                                active ? "bg-sky text-deep" : "text-ink/75 hover:bg-mist hover:text-deep"
                              }`}>
                              <Icon size={17} aria-hidden="true" className="text-ocean" />
                              {t(item.key)}
                            </Link>
                          );
                        })}
                      </div>
                    </>
                  )}
                </div>

                <Link href="/login"
                  className="hidden min-h-[44px] items-center rounded-full bg-gradient-to-b from-coral to-ember px-5 py-2.5 text-sm font-extrabold text-white shadow-glow transition hover:brightness-105 sm:inline-flex">
                  {t("signIn")}
                </Link>

                <button type="button" aria-expanded={menuOpen} aria-controls="mobile-nav"
                  aria-label={menuOpen ? t("closeMenu") : t("menuLabel")}
                  onClick={() => setMenuOpen((v) => !v)}
                  className="grid h-11 w-11 place-items-center rounded-full border border-ink/10 bg-white text-deep shadow-soft lg:hidden">
                  {menuOpen ? <X size={20} aria-hidden="true" /> : <Menu size={20} aria-hidden="true" />}
                </button>
              </div>
            </div>

            {menuOpen && (
              <nav id="mobile-nav" aria-label={t("mobileNav")} className="border-t border-ink/5 px-4 pb-5 pt-3 sm:px-6 lg:hidden">
                <div className="grid gap-1.5">
                  {PRIMARY_NAV.map((item) => {
                    const active = isActive(pathname, item.href);
                    return (
                      <Link key={item.href} href={item.href} aria-current={active ? "page" : undefined}
                        className={`flex min-h-[48px] items-center rounded-2xl px-4 py-3 text-[15px] font-bold transition ${
                          active ? "bg-deep text-white" : "bg-white text-ink/80 shadow-soft"
                        }`}>
                        {t(item.key)}
                      </Link>
                    );
                  })}
                </div>
                <div className="mt-4 grid gap-1.5 border-t border-ink/5 pt-4">
                  {SECONDARY_NAV.map((item) => {
                    const Icon = item.icon;
                    const active = isActive(pathname, item.href);
                    return (
                      <Link key={item.href} href={item.href} aria-current={active ? "page" : undefined}
                        className={`flex min-h-[48px] items-center gap-3 rounded-2xl px-4 py-3 text-[15px] font-bold transition ${
                          active ? "bg-sky text-deep" : "text-ink/75 hover:bg-white"
                        }`}>
                        <Icon size={18} aria-hidden="true" className="text-ocean" />
                        {t(item.key)}
                      </Link>
                    );
                  })}
                  <Link href="/login"
                    className="mt-2 inline-flex min-h-[48px] items-center justify-center rounded-full bg-gradient-to-b from-coral to-ember px-5 py-3 text-sm font-extrabold text-white shadow-glow">
                    {t("signIn")}
                  </Link>
                </div>
              </nav>
            )}
          </div>
        </header>

        <main id="main">{children}</main>

        <footer className="print:hidden bg-gradient-to-br from-abyss via-deep to-lagoon text-white">
          <div className="mx-auto grid max-w-7xl gap-10 px-4 py-14 sm:px-6 md:grid-cols-[1.4fr_1fr_1fr] lg:px-8">
            <div>
              <RoamlyLogo light />
              <p className="mt-4 max-w-sm text-sm leading-6 text-white/70">{t("tagline")}</p>
              <p className="mt-3 flex max-w-sm items-start gap-2 text-xs leading-5 text-white/50">
                <Heart size={14} aria-hidden="true" className="mt-0.5 shrink-0 text-coral" />
                {t("footerNote")}
              </p>
            </div>
            <nav aria-label={t("mainNav")}>
              <h2 className="text-[11px] font-extrabold uppercase tracking-[0.18em] text-sky/70">{t("mainNav")}</h2>
              <ul className="mt-4 space-y-1">
                {PRIMARY_NAV.map((item) => (
                  <li key={item.href}>
                    <Link href={item.href} className="inline-flex min-h-[40px] items-center rounded-lg text-sm font-semibold text-white/80 transition hover:text-white">
                      {t(item.key)}
                    </Link>
                  </li>
                ))}
              </ul>
            </nav>
            <nav aria-label={t("profileMenu")}>
              <h2 className="text-[11px] font-extrabold uppercase tracking-[0.18em] text-sky/70">{t("profileMenu")}</h2>
              <ul className="mt-4 space-y-1">
                {SECONDARY_NAV.map((item) => (
                  <li key={item.href}>
                    <Link href={item.href} className="inline-flex min-h-[40px] items-center rounded-lg text-sm font-semibold text-white/80 transition hover:text-white">
                      {t(item.key)}
                    </Link>
                  </li>
                ))}
                <li>
                  <Link href="/login" className="inline-flex min-h-[40px] items-center rounded-lg text-sm font-semibold text-white/80 transition hover:text-white">
                    {t("signIn")}
                  </Link>
                </li>
              </ul>
            </nav>
          </div>
          <div className="border-t border-white/10">
            <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-x-6 gap-y-2 px-4 py-5 text-xs text-white/50 sm:px-6 lg:px-8">
              <span>{t("indicativeEstimate")}</span>
              <a href="https://unsplash.com" target="_blank" rel="noreferrer"
                className="inline-flex min-h-[40px] items-center rounded-lg font-semibold text-white/70 underline-offset-4 transition hover:text-white hover:underline">
                {t("photoCredits")}
              </a>
            </div>
          </div>
        </footer>
      </div>
    </Ctx.Provider>
  );
}

/* ------------------------------------------------------------------ */
/* Shared building blocks — signatures kept compatible for all pages.  */
/* ------------------------------------------------------------------ */
export function Badge({ kind, children, className = "" }: {
  kind: "verified" | "estimate" | "ai" | "neutral";
  children: ReactNode;
  className?: string;
}) {
  const styles = {
    verified: "bg-moss text-emerald-950 ring-leaf/30",
    estimate: "bg-[#FFEFC4] text-[#7A4D00] ring-sun/50",
    ai: "bg-[#F3E8FF] text-[#5B21B6] ring-violet-500/30",
    neutral: "bg-sky/70 text-ink/80 ring-ocean/20",
  } as const;
  const Icon = kind === "verified" ? BadgeCheck : kind === "ai" ? Sparkles : kind === "estimate" ? Info : null;
  return (
    <span className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-[11px] font-extrabold leading-none ring-1 ring-inset ${styles[kind]} ${className}`}>
      {Icon && <Icon size={13} aria-hidden="true" />}
      {children}
    </span>
  );
}

const FALLBACK_GRADIENTS = [
  "linear-gradient(140deg,#006BA6 0%,#00A9CE 55%,#2EE6A8 100%)",
  "linear-gradient(140deg,#E8490F 0%,#FF6B2C 50%,#FFB703 100%)",
  "linear-gradient(140deg,#0B7A43 0%,#12B76A 55%,#A6F4C5 100%)",
  "linear-gradient(140deg,#0057B8 0%,#0096D6 55%,#7FDBFF 100%)",
  "linear-gradient(140deg,#7C3AED 0%,#C026D3 55%,#FF5C8A 100%)",
  "linear-gradient(140deg,#B45309 0%,#F59E0B 55%,#FFD166 100%)",
];

/**
 * A real destination photo (Unsplash, via src/lib/images.ts) over a rich
 * gradient fallback. If the photo fails to load it hides itself and the
 * gradient — never a broken-image icon — remains.
 *
 * Contract: { name, className } as before; src/alt/credit/creditUrl/
 * priority/showCredit are optional overrides for hero and category use.
 */
export function DestinationPhoto({
  name, className = "h-40", src, alt, credit, creditUrl, priority = false, showCredit = false,
}: {
  name: string;
  className?: string;
  src?: string;
  alt?: string;
  credit?: string;
  creditUrl?: string;
  priority?: boolean;
  showCredit?: boolean;
}) {
  const resolved = src ? null : imageForDestination(name);
  const imgSrc = src ?? resolved?.src;
  const imgAlt = alt ?? resolved?.alt ?? name;
  const imgCredit = credit ?? resolved?.credit;
  const imgCreditUrl = creditUrl ?? resolved?.creditUrl;
  const [failedSrc, setFailedSrc] = useState<string | null>(null);
  const seed = [...name].reduce((a, c) => a + c.charCodeAt(0), 0);
  const positioned = /\b(absolute|fixed|sticky)\b/.test(className);
  return (
    <div className={`${positioned ? "" : "relative"} overflow-hidden bg-deep ${className}`}
      style={{ background: FALLBACK_GRADIENTS[seed % FALLBACK_GRADIENTS.length] }}>
      {imgSrc && failedSrc !== imgSrc && (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={imgSrc} alt={imgAlt}
          loading={priority ? "eager" : "lazy"}
          fetchPriority={priority ? "high" : undefined}
          decoding="async"
          className="vibrant-photo absolute inset-0 h-full w-full object-cover"
          onError={() => setFailedSrc(imgSrc)} />
      )}
      {showCredit && imgCredit && failedSrc !== imgSrc && (
        <span className="absolute bottom-3 right-3 z-10 rounded-full bg-abyss/45 px-2.5 py-1 text-[10px] font-semibold text-white/90 backdrop-blur-sm">
          {imgCreditUrl ? (
            <a href={imgCreditUrl} target="_blank" rel="noreferrer" className="underline-offset-2 hover:underline">
              {imgCredit}
            </a>
          ) : imgCredit}
        </span>
      )}
    </div>
  );
}

export function Card({ children, className = "" }: { children: ReactNode; className?: string }) {
  return (
    <section className={`rounded-4xl border border-ink/5 bg-white p-6 shadow-card sm:p-7 ${className}`}>
      {children}
    </section>
  );
}

export const inputCls =
  "min-h-[48px] w-full rounded-2xl border border-ink/10 bg-cream px-4 py-3 text-[15px] text-ink shadow-[inset_0_1px_2px_rgba(6,50,79,0.04)] outline-none transition placeholder:text-ink/80 hover:border-ink/20 focus:border-ocean focus:bg-white focus:ring-4 focus:ring-ocean/15";
export const labelCls = "block text-[11px] font-extrabold uppercase tracking-[0.14em] text-ink/75";
