import { redirect } from "next/navigation";
import { LinkButton } from "@/components/ui";
import { Shell } from "@/components/shell";
import { getT } from "@/i18n";
import { PHOTOS } from "@/lib/photos";
import { getUser } from "@/server/session";

export default async function Landing() {
  if (await getUser()) redirect("/anno");
  const { t } = await getT();
  const points = [1, 2, 3, 4] as const;
  return (
    <Shell>
      <section
        className="relative bg-cover bg-center text-white"
        style={{ backgroundImage: `linear-gradient(100deg, rgba(11,79,108,.92) 20%, rgba(46,139,110,.35)), url("${PHOTOS.lake.url}")` }}
      >
        <div className="mx-auto max-w-7xl px-4 py-24 sm:py-32">
          <h1 className="max-w-2xl text-4xl font-extrabold leading-tight sm:text-5xl">{t("landing.title")}</h1>
          <p className="mt-5 max-w-xl text-base leading-relaxed text-white/90">{t("landing.subtitle")}</p>
          <div className="mt-8">
            <LinkButton href="/login" className="!bg-white !text-blue !px-5 !py-2.5 !text-sm">{t("landing.cta")}</LinkButton>
          </div>
        </div>
      </section>
      <section className="mx-auto grid max-w-7xl gap-6 px-4 py-14 sm:grid-cols-2 lg:grid-cols-4">
        {points.map((i) => (
          <div key={i} className="border-t-2 border-green pt-4">
            <h2 className="text-base font-bold">{t(`landing.p${i}.t`)}</h2>
            <p className="mt-2 leading-relaxed text-muted">{t(`landing.p${i}.d`)}</p>
          </div>
        ))}
      </section>
    </Shell>
  );
}
