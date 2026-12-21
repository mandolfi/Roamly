import { Shell } from "@/components/shell";
import { Button, Card, inputCls, Notice } from "@/components/ui";
import { hasPass, PRICES } from "@/domain/billing";
import { fmtRange } from "@/lib/format";
import { requireHousehold } from "@/server/session";
import { buyAction } from "./actions";

export default async function CheckoutPage({ searchParams }: { searchParams: Promise<{ kind?: string; year?: string; trip?: string }> }) {
  const q = await searchParams;
  const { household, store } = await requireHousehold("/checkout");
  const purchases = await store.listPurchases(household.id);
  const kind = q.kind === "trip" ? "trip" : "year";
  const year = Number(q.year) || new Date().getFullYear();
  const trips = (await store.listTrips(household.id)).filter((t) => !hasPass({ year: t.year, tripId: t.id, purchases, searchesUsed: 0 }));
  const owned = kind === "year" && purchases.some((p) => p.kind === "year" && p.year === year);
  return (
    <Shell>
      <div className="mx-auto max-w-lg px-4 py-8">
        <Card className="p-6">
          <h1 className="text-xl font-extrabold">{kind === "year" ? `Pass Anno ${year}` : "Viaggio singolo"}</h1>
          <p className="mt-1 text-3xl font-extrabold">{kind === "year" ? PRICES.year : PRICES.trip} €</p>
          <div className="mt-3"><Notice tone="info">Pagamento simulato: nessuna carta, nessun addebito. L&apos;acquisto viene registrato e sblocca davvero le funzioni.</Notice></div>
          {owned ? (
            <p className="mt-4 text-sm">Il Pass {year} è già attivo per la tua famiglia.</p>
          ) : (
            <form action={buyAction} className="mt-4 space-y-3">
              <input type="hidden" name="kind" value={kind} />
              {kind === "year" && <input type="hidden" name="year" value={year} />}
              {kind === "trip" && (trips.length ? (
                <label className="block text-[13px] font-semibold">Quale viaggio?
                  <select name="tripId" className={`${inputCls} mt-1`} defaultValue={q.trip}>
                    {trips.map((t) => <option key={t.id} value={t.id}>{t.title} · {fmtRange(t.from, t.to)} {t.year}</option>)}
                  </select>
                </label>
              ) : <p className="text-sm text-muted">Nessun viaggio da sbloccare: crea prima un viaggio dal planner.</p>)}
              <Button variant="primary" className="w-full" disabled={kind === "trip" && !trips.length}>Paga (simulato)</Button>
            </form>
          )}
        </Card>
      </div>
    </Shell>
  );
}
