import Link from "next/link";
import { Shell } from "@/components/shell";
import { Button, Card, inputCls, LinkButton, Notice, Pill } from "@/components/ui";
import { FREE_SEARCHES } from "@/domain/billing";
import { fmtDate } from "@/lib/format";
import { requireHousehold } from "@/server/session";
import { deleteAccountAction } from "./actions";
import { InviteBox } from "./invite-box";

export default async function AccountPage({ searchParams }: { searchParams: Promise<{ pagato?: string; errore?: string }> }) {
  const q = await searchParams;
  const { user, household, store } = await requireHousehold("/account");
  const [purchases, members, trips] = await Promise.all([store.listPurchases(household.id), store.members(household.id), store.listTrips(household.id)]);
  const year = new Date().getFullYear();
  const used = await store.searchesUsed(household.id, year + (new Date().getMonth() >= 9 ? 1 : 0));
  return (
    <Shell>
      <div className="mx-auto max-w-3xl space-y-4 px-4 py-6">
        <h1 className="text-2xl font-extrabold">Account</h1>
        {q.pagato && <Notice tone="info">Acquisto registrato (simulato). Le funzioni sono sbloccate.</Notice>}
        <Card className="p-5 text-[13px]">
          <h2 className="mb-2 text-sm font-bold">Tu</h2>
          <p>{user.name} · {user.email}</p>
          <form action="/auth/signout" method="post" className="mt-3"><Button>Esci</Button></form>
        </Card>
        <Card className="p-5 text-[13px]">
          <div className="mb-2 flex items-center justify-between"><h2 className="text-sm font-bold">Famiglia: {household.name}</h2><LinkButton href="/famiglia">Impostazioni della famiglia</LinkButton></div>
          <p className="text-muted">{members.length} {members.length === 1 ? "account collegato" : "account collegati"}. Invita il partner: vedrete e modificherete gli stessi piani.</p>
          <div className="mt-3"><InviteBox /></div>
        </Card>
        <Card className="p-5 text-[13px]">
          <h2 className="mb-2 text-sm font-bold">Piano</h2>
          {purchases.length === 0 ? <p>Gratis · ricerche con l&apos;agente usate quest&apos;anno: {used} di {FREE_SEARCHES}.</p> : (
            <ul className="space-y-1">
              {purchases.map((p) => (
                <li key={p.id}>
                  {p.kind === "year" ? `Pass Anno ${p.year}` : `Viaggio singolo: ${trips.find((t) => t.id === p.tripId)?.title ?? "viaggio eliminato"}`} · {p.amount} € · {fmtDate(p.createdAt.slice(0, 10))} {p.simulated && <Pill tone="muted">simulato</Pill>}
                </li>
              ))}
            </ul>
          )}
          <Link className="mt-2 inline-block text-blue2 underline" href="/prezzi">Vedi i prezzi</Link>
        </Card>
        <Card className="p-5 text-[13px]">
          <h2 className="mb-2 text-sm font-bold">I tuoi dati</h2>
          <a className="text-blue2 underline" href="/account/export">Scarica tutti i dati (JSON)</a>
          <form action={deleteAccountAction} className="mt-4 space-y-2 border-t border-line pt-4">
            <p>Elimina il tuo account. Se sei l&apos;ultimo membro della famiglia vengono eliminati anche famiglia, viaggi e acquisti. Scrivi <b>ELIMINA</b> per confermare.</p>
            {q.errore && <Notice>Scrivi ELIMINA per confermare.</Notice>}
            <div className="flex gap-2"><input name="confirm" className={`${inputCls} max-w-40`} /><Button variant="danger">Elimina account</Button></div>
          </form>
        </Card>
      </div>
    </Shell>
  );
}
