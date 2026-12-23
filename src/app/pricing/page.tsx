import { PhotoHero } from "@/components/photo-hero";
import { Shell } from "@/components/shell";
import { Card, LinkButton } from "@/components/ui";
import { FREE_SEARCHES, PRICES, TWEAKS_PER_SEARCH } from "@/domain/billing";
import { getT } from "@/i18n";
import { PHOTOS } from "@/lib/photos";
import { getUser } from "@/server/session";

export default async function PricingPage() {
  const user = await getUser();
  const { t, f } = await getT();
  const year = new Date().getMonth() >= 9 ? new Date().getFullYear() + 1 : new Date().getFullYear();
  const go = (q: string) => (user ? `/checkout?${q}` : `/login?next=${encodeURIComponent(`/checkout?${q}`)}`);
  const plans = [
    {
      name: t("Free of charge"), price: f.euro(0), note: t("forever"),
      items: [
        t("Year planner with leave, school and long weekends"), t("Rough budget for each option"),
        t("Trips made by hand, with map, status and booking checklist"),
        t("{n} destination searches with the agent per year (up to {tweaks} tweaks each)", { n: FREE_SEARCHES, tweaks: TWEAKS_PER_SEARCH }),
      ],
      cta: user ? null : { href: "/login", label: t("Start") },
    },
    {
      name: t("Single trip"), price: f.euro(PRICES.trip), note: t("for one trip"),
      items: [t("Agent for stops, things to see and lodging"), t("Trip PDF"), t("Kids’ Mission"), t("Everything for one trip")],
      cta: { href: go("kind=trip"), label: t("Unlock a trip") },
    },
    {
      name: t("Year Pass"), price: f.euro(PRICES.year), note: t("all trips in {year}", { year }), best: true,
      items: [t("Destination searches without practical limits"), t("Agent for stops, things to see and lodging"), t("PDF of every trip and Kids’ Mission"), t("Valid for the whole family")],
      cta: { href: go(`kind=year&year=${year}`), label: t("Get the {year} Pass", { year }) },
    },
  ];
  return (
    <Shell>
      <PhotoHero photo={PHOTOS.coast.url}>
        <div><h1 className="text-2xl font-extrabold">{t("nav.pricing")}</h1><p className="text-[13px] text-white/90">{t("The planner is free. You pay only if you want the agent to plan the trips.")}</p></div>
      </PhotoHero>
      <div className="mx-auto grid max-w-5xl gap-4 px-4 py-6 md:grid-cols-3">
        {plans.map((p) => (
          <Card key={p.name} className={`flex flex-col p-5 ${p.best ? "border-blue ring-1 ring-blue" : ""}`}>
            <h2 className="text-lg font-extrabold">{p.name}</h2>
            <div className="mt-1"><span className="text-3xl font-extrabold">{p.price}</span> <span className="text-sm text-muted">{p.note}</span></div>
            <ul className="mt-4 flex-1 space-y-1.5 text-[13px]">
              {p.items.map((i) => <li key={i}>✓ {i}</li>)}
            </ul>
            {p.cta && <LinkButton className="mt-5" variant={p.best ? "primary" : "secondary"} href={p.cta.href}>{p.cta.label}</LinkButton>}
          </Card>
        ))}
        <p className="text-xs text-muted md:col-span-3">{t("Trial version: payment is simulated, no card is charged. Purchases are valid for the whole family.")}</p>
      </div>
    </Shell>
  );
}
