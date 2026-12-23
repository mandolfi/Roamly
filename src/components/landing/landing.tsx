import { Bricolage_Grotesque } from "next/font/google";
import Image from "next/image";
import Link from "next/link";
import type { Locale } from "@/i18n";
import { PHOTOS } from "@/lib/photos";
import { LANDING_COPY } from "./copy";
import { YearRibbon, ribbonStats } from "./year-ribbon";

const display = Bricolage_Grotesque({ subsets: ["latin"], variable: "--font-bricolage", display: "swap" });

const cta =
  "inline-flex items-center justify-center rounded-md bg-coral px-6 py-3.5 font-display text-[17px] font-bold text-white shadow-[0_3px_0_#c94a14] transition-transform hover:-translate-y-px active:translate-y-px";

export function Landing({ locale }: { locale: Locale }) {
  const c = LANDING_COPY[locale];
  const stats = ribbonStats();
  const kinds = [PHOTOS.lagoonBoats, PHOTOS.braies, PHOTOS.rothenburg, PHOTOS.van];
  const ideaPhotos = [PHOTOS.venice, PHOTOS.alps, PHOTOS.vienna];

  return (
    <div className={`${display.variable} bg-sand text-deep`}>
      {/* Hero */}
      <section className="relative isolate min-h-[640px] overflow-hidden sm:min-h-[720px]">
        <Image src={PHOTOS.manarola.url} alt="" fill priority sizes="100vw" className="-z-10 object-cover saturate-[1.2]" />
        <div className="absolute inset-0 -z-10 bg-[linear-gradient(180deg,rgba(6,50,79,.55),rgba(6,50,79,.35))] sm:bg-[linear-gradient(90deg,rgba(6,50,79,.78)_0%,rgba(6,50,79,.35)_45%,rgba(6,50,79,0)_70%)]" />
        <div className="mx-auto max-w-6xl px-5 pb-40 pt-20 text-white sm:pt-28">
          <h1 className="max-w-[14ch] text-balance font-display text-[44px] font-extrabold leading-[1.02] tracking-[-0.02em] sm:text-[76px]">{c.title}</h1>
          <p className="mt-6 max-w-[46ch] text-[17px] leading-relaxed text-white/95 sm:text-lg">{c.lead}</p>
          <div className="mt-9 flex flex-wrap items-center gap-x-6 gap-y-3">
            <Link href="/login" className={cta}>{c.cta}</Link>
            <a href="#come-funziona" className="font-semibold text-white underline decoration-sun decoration-2 underline-offset-4">{c.how}</a>
          </div>
          <p className="mt-3 text-[13px] text-white/80">{c.ctaNote}</p>
        </div>
      </section>

      {/* The year at a glance: the signature element */}
      <section className="relative z-10 mx-auto -mt-28 max-w-6xl px-5">
        <div className="rounded-lg bg-white p-5 shadow-[0_18px_40px_-18px_rgba(6,50,79,.45)] sm:p-7">
          <div className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-1">
            <h2 className="font-display text-xl font-bold">{c.ribbonTitle}</h2>
            <p className="font-display text-[15px] font-semibold text-coral">{c.ribbonSummary(stats.trips, stats.away, stats.leave)}</p>
          </div>
          <div className="mt-4">
            <YearRibbon months={c.months} labels={c.trips} legend={c.legend} />
          </div>
        </div>
      </section>

      {/* Kinds of holiday */}
      <section className="mx-auto max-w-6xl px-5 pt-24">
        <h2 className="font-display text-[32px] font-extrabold leading-tight sm:text-[44px]">{c.kindsTitle}</h2>
        <div className="mt-8 grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
          {c.kinds.map((k, i) => (
            <figure key={k.title} className="relative aspect-[3/4] overflow-hidden rounded-lg">
              <Image src={kinds[i].url} alt="" fill sizes="(min-width:1024px) 25vw, 50vw" className="object-cover saturate-[1.15]" />
              <figcaption className="absolute inset-x-0 bottom-0 bg-[linear-gradient(0deg,rgba(6,50,79,.85),rgba(6,50,79,0))] p-4 pt-16 text-white">
                <span className="block font-display text-2xl font-bold">{k.title}</span>
                <span className="mt-1 block text-[13px] leading-snug text-white/90">{k.text}</span>
              </figcaption>
            </figure>
          ))}
        </div>
      </section>

      {/* The agent */}
      <section className="mx-auto grid max-w-6xl items-center gap-10 px-5 py-24 lg:grid-cols-[5fr_6fr]">
        <div>
          <h2 className="font-display text-[32px] font-extrabold leading-tight sm:text-[44px]">{c.agentTitle}</h2>
          <p className="mt-4 max-w-[44ch] text-[17px] leading-relaxed text-deep/80">{c.agentText}</p>
          <div className="mt-6 flex flex-wrap gap-2">
            {c.tweaks.map((t) => (
              <span key={t} className="rounded-md border-2 border-lagoon/60 bg-white px-3 py-1.5 text-[14px] font-semibold text-deep">{t}</span>
            ))}
          </div>
        </div>
        <div>
          <p className="mb-3 text-[14px] font-semibold text-deep/60">{c.agentContext}</p>
          <ul className="space-y-3">
            {c.ideas.map((idea, i) => (
              <li key={idea.name} className="flex gap-4 rounded-lg bg-white p-3 shadow-[0_8px_24px_-16px_rgba(6,50,79,.5)]">
                <div className="relative h-[84px] w-[112px] shrink-0 overflow-hidden rounded-md">
                  <Image src={ideaPhotos[i].url} alt="" fill sizes="112px" className="object-cover saturate-[1.15]" />
                </div>
                <div className="min-w-0 py-0.5">
                  <div className="flex flex-wrap items-baseline gap-x-3">
                    <span className="font-display text-lg font-bold">{idea.name}</span>
                    <span className="text-[13px] font-semibold text-ocean">{idea.travel}</span>
                  </div>
                  <p className="mt-1 text-[14px] leading-snug text-deep/75">{idea.why}</p>
                </div>
              </li>
            ))}
          </ul>
        </div>
      </section>

      {/* How it works: a real sequence */}
      <section id="come-funziona" className="scroll-mt-16 bg-ocean text-white">
        <div className="mx-auto max-w-6xl px-5 py-20">
          <h2 className="font-display text-[32px] font-extrabold sm:text-[44px]">{c.stepsTitle}</h2>
          <ol className="mt-10 grid gap-10 md:grid-cols-3">
            {c.steps.map((s, i) => (
              <li key={s.title}>
                <span className="font-display text-[56px] font-extrabold leading-none text-sun">{i + 1}</span>
                <h3 className="mt-3 font-display text-xl font-bold">{s.title}</h3>
                <p className="mt-2 max-w-[34ch] leading-relaxed text-white/85">{s.text}</p>
              </li>
            ))}
          </ol>
        </div>
      </section>

      {/* Pricing */}
      <section className="mx-auto max-w-6xl px-5 py-20">
        <h2 className="font-display text-[32px] font-extrabold sm:text-[44px]">{c.priceTitle}</h2>
        <div className="mt-8 grid gap-4 md:grid-cols-3">
          {c.prices.map((p, i) => (
            <div key={p.name} className={`rounded-lg bg-white p-6 ${i === 2 ? "ring-2 ring-coral" : ""}`}>
              <div className="font-display text-lg font-bold">{p.name}</div>
              <div className="mt-1 font-display text-4xl font-extrabold">{p.price}</div>
              <p className="mt-3 text-[15px] leading-snug text-deep/75">{p.text}</p>
            </div>
          ))}
        </div>
        <Link href="/pricing" className="mt-5 inline-block font-semibold text-ocean underline underline-offset-4">{c.priceLink}</Link>
      </section>

      {/* Closing */}
      <section className="relative isolate overflow-hidden">
        <Image src={PHOTOS.vernazza.url} alt="" fill sizes="100vw" className="-z-10 object-cover saturate-[1.15]" />
        <div className="absolute inset-0 -z-10 bg-deep/45" />
        <div className="mx-auto flex max-w-6xl flex-col items-start px-5 py-28 text-white">
          <h2 className="max-w-[16ch] font-display text-[36px] font-extrabold leading-tight sm:text-[56px]">{c.finalTitle}</h2>
          <Link href="/login" className={`${cta} mt-8`}>{c.cta}</Link>
        </div>
      </section>
      <p className="px-5 py-4 text-center text-[12px] text-deep/50">{{ it: "Foto", de: "Fotos", en: "Photos" }[locale]}: Unsplash</p>
    </div>
  );
}
