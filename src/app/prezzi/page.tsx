import { PhotoHero } from "@/components/photo-hero";
import { Shell } from "@/components/shell";
import { Card, LinkButton } from "@/components/ui";
import { FREE_SEARCHES, PRICES, TWEAKS_PER_SEARCH } from "@/domain/billing";
import { PHOTOS } from "@/lib/photos";
import { getUser } from "@/server/session";

export default async function PricingPage() {
  const user = await getUser();
  const year = new Date().getMonth() >= 9 ? new Date().getFullYear() + 1 : new Date().getFullYear();
  const go = (q: string) => (user ? `/checkout?${q}` : `/login?next=${encodeURIComponent(`/checkout?${q}`)}`);
  const plans = [
    {
      name: "Gratis", price: "0 €", note: "per sempre",
      items: ["Planner dell'anno con ferie, scuola e ponti", "Budget di massima per ogni variante", "Viaggi creati a mano, con mappa, stati e checklist delle prenotazioni", `${FREE_SEARCHES} ricerche di meta con l'agente all'anno (fino a ${TWEAKS_PER_SEARCH} ritocchi ciascuna)`],
      cta: user ? null : { href: "/login", label: "Inizia" },
    },
    {
      name: "Viaggio singolo", price: `${PRICES.trip} €`, note: "per un viaggio",
      items: ["Agente per tappe, cose da vedere e alloggi", "PDF del viaggio", "Missione per i bambini", "Tutto per un solo viaggio"],
      cta: { href: go("kind=trip"), label: "Sblocca un viaggio" },
    },
    {
      name: "Pass Anno", price: `${PRICES.year} €`, note: `tutti i viaggi del ${year}`, best: true,
      items: ["Ricerche di meta senza limiti pratici", "Agente per tappe, cose da vedere e alloggi", "PDF di ogni viaggio e Missione per i bambini", "Vale per tutta la famiglia"],
      cta: { href: go(`kind=year&year=${year}`), label: `Prendi il Pass ${year}` },
    },
  ];
  return (
    <Shell>
      <PhotoHero photo={PHOTOS.coast.url}>
        <div><h1 className="text-2xl font-extrabold">Prezzi</h1><p className="text-[13px] text-white/90">Il planner è gratis. Paghi solo se vuoi l&apos;agente per pianificare i viaggi.</p></div>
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
        <p className="text-xs text-muted md:col-span-3">Versione di prova: il pagamento è simulato, nessuna carta viene addebitata. Gli acquisti valgono per tutta la famiglia.</p>
      </div>
    </Shell>
  );
}
