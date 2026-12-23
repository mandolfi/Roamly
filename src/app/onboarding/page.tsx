import { redirect } from "next/navigation";
import { PhotoHero } from "@/components/photo-hero";
import { Shell } from "@/components/shell";
import { Card } from "@/components/ui";
import { getLocale, getT } from "@/i18n";
import { PHOTOS } from "@/lib/photos";
import { getStore } from "@/server/store";
import { requireUser } from "@/server/session";
import { Wizard } from "./wizard";

export default async function Onboarding() {
  const user = await requireUser("/onboarding");
  const store = await getStore();
  if (await store.householdIdForUser(user.id)) redirect("/year");
  const { t } = await getT();
  return (
    <Shell>
      <PhotoHero photo={PHOTOS.coast.url}>
        <div>
          <h1 className="text-2xl font-extrabold">{t("Welcome to Roamly")}</h1>
          <p className="text-white/90">{t("Five steps and your year is ready.")}</p>
        </div>
      </PhotoHero>
      <main className="mx-auto max-w-3xl px-4 py-8">
        <Card className="p-6"><Wizard locale={await getLocale()} /></Card>
      </main>
    </Shell>
  );
}
