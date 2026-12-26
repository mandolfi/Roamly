import Link from "next/link";
import { getT } from "@/i18n";
import { demoMode } from "@/lib/supabase/env";
import { fakeAgent } from "@/server/agent/core";
import { pendingNotices } from "@/server/notifications";
import { getUser, loadHousehold, loadTrips } from "@/server/session";
import { defaultYear } from "@/lib/default-year";
import { Logo } from "./logo";
import { LocaleSwitch } from "./locale-switch";

export async function Shell({ children }: { children: React.ReactNode }) {
  const { t, locale } = await getT();
  const user = await getUser();
  let pending = 0;
  if (user) {
    const { household } = await loadHousehold(user.id);
    if (household) pending = pendingNotices(household, await loadTrips(household.id)).length;
  }
  const yearHref = `/year/${defaultYear(new Date())}`; // straight there, without the /year redirect
  return (
    <div className="min-h-screen">
      <header className="sticky top-0 z-40 border-b border-line bg-white/90 backdrop-blur print:hidden">
        <div className="mx-auto flex h-14 max-w-7xl items-center justify-between gap-4 px-4">
          <Link href={user ? yearHref : "/"} aria-label="Roamly"><Logo /></Link>
          <nav className="flex items-center gap-1 text-[13px] font-semibold">
            {user && (
              <>
                <Link className="rounded-md px-2.5 py-1.5 hover:bg-weekend" href={yearHref}>{t("nav.year")}</Link>
                <Link className="rounded-md px-2.5 py-1.5 hover:bg-weekend" href="/trips">{t("nav.trips")}</Link>
                <Link className="relative rounded-md px-2 py-1.5 hover:bg-weekend" href="/notifications" aria-label={pending ? t("{n} notifications", { n: pending }) : t("Notifications")} title={t("Notifications")}>
                  🔔{pending > 0 && <span className="absolute -right-0.5 -top-0.5 rounded-full bg-hol px-1 text-[10px] leading-4 text-white">{pending}</span>}
                </Link>
              </>
            )}
            <Link className="rounded-md px-2.5 py-1.5 hover:bg-weekend" href="/pricing">{t("nav.pricing")}</Link>
            {user ? (
              <Link className="rounded-md px-2.5 py-1.5 hover:bg-weekend" href="/account">{t("nav.account")}</Link>
            ) : (
              <Link className="rounded-md bg-blue px-3 py-1.5 text-white" href="/login">{t("nav.login")}</Link>
            )}
            <LocaleSwitch current={locale} />
          </nav>
        </div>
      </header>
      {demoMode() && (
        <div className="bg-leave/30 px-4 py-1 text-center text-xs print:hidden">
          {fakeAgent() ? t("Demo version: data is temporary and may disappear; the agent gives sample answers, not real searches.") : t("Demo version: data is temporary and may disappear.")}
        </div>
      )}
      {children}
    </div>
  );
}
