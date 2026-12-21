import type { ReactNode } from "react";
import type { RoamlyImage } from "@/lib/images";

/**
 * Shared visual building blocks for the inner pages (Filone C).
 * Photo-first, mockup-aligned: big rounded photographic bands, soft
 * shadows, ocean/coral/leaf/ink/sand palette. No client hooks, so these
 * work in server components (account) and client pages alike.
 */

export function PageHero({
  image,
  eyebrow,
  title,
  subtitle,
  children,
  size = "md",
  className = "",
}: {
  image: RoamlyImage;
  eyebrow?: ReactNode;
  title: ReactNode;
  subtitle?: ReactNode;
  /** Optional actions / stat pills rendered under the subtitle. */
  children?: ReactNode;
  size?: "sm" | "md" | "lg";
  className?: string;
}) {
  const heights = {
    sm: "min-h-[13rem] sm:min-h-[15rem]",
    md: "min-h-[16rem] sm:min-h-[20rem]",
    lg: "min-h-[20rem] sm:min-h-[26rem]",
  } as const;
  return (
    <header
      className={`group relative isolate overflow-hidden rounded-[2rem] bg-ink shadow-soft ${heights[size]} ${className}`}
    >
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={image.src}
        alt={image.alt}
        className="vibrant-photo absolute inset-0 -z-20 h-full w-full object-cover transition-transform duration-700 ease-out group-hover:scale-[1.03]"
      />
      {/* AA-friendly scrim: strong at the text side, clear over the photo */}
      <div
        aria-hidden
        className="absolute inset-0 -z-10 bg-gradient-to-t from-abyss/70 via-abyss/25 to-transparent sm:bg-gradient-to-r sm:from-abyss/75 sm:via-abyss/30 sm:to-transparent"
      />
      <div className="flex min-h-[inherit] flex-col justify-end p-6 sm:p-10">
        {eyebrow ? (
          <div className="mb-4 flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-3.5 py-1.5 text-[11px] font-extrabold uppercase tracking-[0.16em] text-white backdrop-blur-md">
              {eyebrow}
            </span>
          </div>
        ) : null}
        <h1 className="max-w-2xl text-3xl font-extrabold leading-[1.05] tracking-tight text-white drop-shadow-sm sm:text-5xl">
          {title}
        </h1>
        {subtitle ? (
          <p className="mt-3 max-w-xl text-sm leading-6 text-white/90 sm:text-base sm:leading-7">
            {subtitle}
          </p>
        ) : null}
        {children ? <div className="mt-6">{children}</div> : null}
      </div>
      {image.credit ? (
        <a
          href={image.creditUrl}
          target="_blank"
          rel="noreferrer"
          className="absolute bottom-2.5 right-4 text-[10px] font-medium text-white/60 underline-offset-2 hover:text-white hover:underline"
        >
          {image.credit}
        </a>
      ) : null}
    </header>
  );
}

/** Mockup-style stat pill: tinted card, big number, small label. */
export function StatPill({
  icon,
  value,
  label,
  tone = "sky",
  className = "",
}: {
  icon?: ReactNode;
  value: ReactNode;
  label: ReactNode;
  tone?: "sky" | "sand" | "coral" | "leaf" | "white";
  className?: string;
}) {
  const tones = {
    sky: "bg-sky text-ink [&_.stat-icon]:bg-ocean/20 [&_.stat-icon]:text-ocean",
    sand: "bg-[#FFEFC4] text-ink [&_.stat-icon]:bg-sun/35 [&_.stat-icon]:text-[#8A5A00]",
    coral: "bg-[#FFE0D1] text-ink [&_.stat-icon]:bg-coral/30 [&_.stat-icon]:text-ember",
    leaf: "bg-moss text-ink [&_.stat-icon]:bg-leaf/25 [&_.stat-icon]:text-leaf",
    white: "bg-white text-ink shadow-soft [&_.stat-icon]:bg-sky [&_.stat-icon]:text-ocean",
  } as const;
  return (
    <div className={`flex items-center gap-3 rounded-[1.4rem] px-4 py-3.5 ${tones[tone]} ${className}`}>
      {icon ? (
        <span className="stat-icon grid h-10 w-10 shrink-0 place-items-center rounded-2xl">{icon}</span>
      ) : null}
      <span className="min-w-0">
        <span className="block truncate text-xl font-extrabold leading-tight tracking-tight sm:text-2xl">
          {value}
        </span>
        <span className="block text-[11px] font-semibold uppercase tracking-wide text-ink/75">
          {label}
        </span>
      </span>
    </div>
  );
}

/** Airy white section card matching the new radius/shadow language. */
export function SectionCard({
  children,
  className = "",
}: {
  children: ReactNode;
  className?: string;
}) {
  return (
    <section className={`rounded-[1.75rem] bg-white p-5 shadow-soft sm:p-7 ${className}`}>
      {children}
    </section>
  );
}

export function SectionTitle({
  icon,
  children,
  action,
}: {
  icon?: ReactNode;
  children: ReactNode;
  action?: ReactNode;
}) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-3">
      <h2 className="flex items-center gap-2.5 text-lg font-extrabold tracking-tight text-ink">
        {icon ? (
          <span className="grid h-9 w-9 place-items-center rounded-2xl bg-sky text-ocean">
            {icon}
          </span>
        ) : null}
        {children}
      </h2>
      {action}
    </div>
  );
}

/** Photographic empty state — inviting instead of sad zeros. */
export function PhotoEmptyState({
  image,
  title,
  children,
}: {
  image: RoamlyImage;
  title?: ReactNode;
  children?: ReactNode;
}) {
  return (
    <div className="relative isolate overflow-hidden rounded-[1.75rem] bg-ink shadow-soft">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={image.src}
        alt={image.alt}
        loading="lazy"
        className="vibrant-photo absolute inset-0 -z-20 h-full w-full object-cover"
      />
      <div aria-hidden className="absolute inset-0 -z-10 bg-gradient-to-t from-abyss/70 via-abyss/20 to-transparent" />
      <div className="flex min-h-[16rem] flex-col items-start justify-end p-6 sm:p-8">
        {title ? (
          <p className="max-w-md text-xl font-extrabold tracking-tight text-white sm:text-2xl">{title}</p>
        ) : null}
        {children ? <div className="mt-4 flex flex-wrap gap-2.5">{children}</div> : null}
      </div>
      {image.credit ? (
        <a
          href={image.creditUrl}
          target="_blank"
          rel="noreferrer"
          className="absolute bottom-2.5 right-4 text-[10px] font-medium text-white/60 underline-offset-2 hover:text-white hover:underline"
        >
          {image.credit}
        </a>
      ) : null}
    </div>
  );
}

/** Shared button styles so CTAs stay consistent across inner pages. */
export const btnPrimary =
  "inline-flex min-h-11 items-center justify-center gap-2 rounded-full bg-gradient-to-b from-[#FF7A2F] via-coral to-ember px-5 py-2.5 text-sm font-bold text-white shadow-sm transition hover:brightness-105 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-coral focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-40";
export const btnOcean =
  "inline-flex min-h-11 items-center justify-center gap-2 rounded-full bg-ocean px-5 py-2.5 text-sm font-bold text-white shadow-sm transition hover:brightness-110 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ocean focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-40";
export const btnGhost =
  "inline-flex min-h-11 items-center justify-center gap-2 rounded-full border border-ink/15 bg-white px-5 py-2.5 text-sm font-bold text-ink transition hover:border-ocean/40 hover:text-ocean focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ocean/50 disabled:cursor-not-allowed disabled:opacity-40";
export const btnGhostOnPhoto =
  "inline-flex min-h-11 items-center justify-center gap-2 rounded-full bg-white/15 px-5 py-2.5 text-sm font-bold text-white backdrop-blur-md transition hover:bg-white/25 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/70";
