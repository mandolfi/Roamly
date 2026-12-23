import { redirect } from "next/navigation";
import { Landing } from "@/components/landing/landing";
import { Shell } from "@/components/shell";
import { getLocale } from "@/i18n";
import { getUser } from "@/server/session";

export default async function Home() {
  if (await getUser()) redirect("/year");
  return (
    <Shell>
      <Landing locale={await getLocale()} />
    </Shell>
  );
}
