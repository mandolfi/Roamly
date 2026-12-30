import { headers } from "next/headers";
import Link from "next/link";
import { Shell } from "@/components/shell";
import { Button, Card, inputCls, LinkButton, Notice, Pill } from "@/components/ui";
import { FREE_SEARCHES } from "@/domain/billing";
import { getT } from "@/i18n";
import { rich } from "@/i18n/rich";
import { DEFAULT_MODEL, totalUsd } from "@/domain/agent-cost";
import { aiSettings } from "@/server/agent/settings";
import { monthRuns } from "@/server/agent/meter";
import { requireHousehold } from "@/server/session";
import { deleteAccountAction } from "./actions";
import { AiChoice } from "./ai-choice";
import { InviteBox } from "./invite-box";

export default async function AccountPage({ searchParams }: { searchParams: Promise<{ pagato?: string; errore?: string }> }) {
  const q = await searchParams;
  const { user, household, store } = await requireHousehold("/account");
  const [purchases, members, trips] = await Promise.all([store.listPurchases(household.id), store.members(household.id), store.listTrips(household.id)]);
  const { t, f } = await getT();
  const runs = await monthRuns(store, household.id);
  const ai = await aiSettings(store, household.id);
  const head = await headers();
  const host = head.get("x-forwarded-host") ?? head.get("host") ?? "";
  const mcpUrl = `${head.get("x-forwarded-proto") ?? (host.startsWith("localhost") ? "http" : "https")}://${host}/api/mcp`;
  const year = new Date().getFullYear();
  const used = await store.searchesUsed(household.id, year + (new Date().getMonth() >= 9 ? 1 : 0));
  return (
    <Shell>
      <div className="mx-auto max-w-3xl space-y-4 px-4 py-6">
        <h1 className="text-2xl font-extrabold">{t("nav.account")}</h1>
        {q.pagato && <Notice tone="info">{t("Purchase recorded (simulated). The features are unlocked.")}</Notice>}
        <Card className="p-5 text-[13px]">
          <h2 className="mb-2 text-sm font-bold">{t("You")}</h2>
          <p>{user.name} · {user.email}</p>
          <form action="/auth/signout" method="post" className="mt-3"><Button>{t("nav.logout")}</Button></form>
        </Card>
        <Card className="p-5 text-[13px]">
          <div className="mb-2 flex items-center justify-between"><h2 className="text-sm font-bold">{t("Family: {name}", { name: household.name })}</h2><LinkButton href="/family">{t("Family settings")}</LinkButton></div>
          <p className="text-muted">{members.length === 1 ? t("1 linked account.") : t("{n} linked accounts.", { n: members.length })} {t("Invite your partner: you will see and edit the same plans.")}</p>
          <div className="mt-3"><InviteBox /></div>
        </Card>
        <Card className="p-5 text-[13px]">
          <h2 className="mb-2 text-sm font-bold">{t("How you use the AI")}</h2>
          <AiChoice model={ai.model ?? DEFAULT_MODEL} limitUsd={ai.limitUsd} spent={totalUsd(runs)} mode={ai.mode} keyLast4={ai.keyLast4} tokenDate={ai.tokenHash ? ai.tokenDate : undefined} mcpUrl={mcpUrl} />
        </Card>
        <Card className="p-5 text-[13px]">
          <h2 className="mb-2 text-sm font-bold">{t("Plan")}</h2>
          {purchases.length === 0 ? <p>{t("Free · agent searches used this year: {used} of {n}.", { used, n: FREE_SEARCHES })}</p> : (
            <ul className="space-y-1">
              {purchases.map((p) => (
                <li key={p.id}>
                  {p.kind === "year" ? t("Year Pass {year}", { year: p.year ?? "" }) : t("Single trip: {title}", { title: trips.find((x) => x.id === p.tripId)?.title ?? t("deleted trip") })} · {f.euro(p.amount)} · {f.date(p.createdAt.slice(0, 10))} {p.simulated && <Pill tone="muted">{t("simulated")}</Pill>}
                </li>
              ))}
            </ul>
          )}
          {runs.length > 0 && <p className="mt-2 text-muted">{t("Agent use this month: {n} runs, about {amount} $.", { n: runs.length, amount: totalUsd(runs).toFixed(2) })}</p>}
          <Link className="mt-2 inline-block text-blue2 underline" href="/pricing">{t("See the prices")}</Link>
        </Card>
        <Card className="p-5 text-[13px]">
          <h2 className="mb-2 text-sm font-bold">{t("Your data")}</h2>
          <a className="text-blue2 underline" href="/account/export">{t("Download all data (JSON)")}</a>
          <form action={deleteAccountAction} className="mt-4 space-y-2 border-t border-line pt-4">
            <p>{rich(t("Delete your account. If you are the last member of the family, the family, trips and purchases are deleted too. Type {word} to confirm."), { word: <b>{t("DELETE")}</b> })}</p>
            {q.errore && <Notice>{t("Type {word} to confirm.", { word: t("DELETE") })}</Notice>}
            <div className="flex gap-2"><input name="confirm" className={`${inputCls} max-w-40`} /><Button variant="danger">{t("Delete account")}</Button></div>
          </form>
        </Card>
      </div>
    </Shell>
  );
}
