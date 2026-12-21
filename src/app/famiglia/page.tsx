import { Shell } from "@/components/shell";
import { COUNTRIES, REGIONS } from "@/domain/calendar/regions";
import { requireHousehold } from "@/server/session";
import { FamilyForm } from "./family-form";

export default async function FamilyPage() {
  const { household } = await requireHousehold("/famiglia");
  return (
    <Shell>
      <div className="mx-auto max-w-4xl px-4 py-6">
        <h1 className="mb-4 text-2xl font-extrabold">Impostazioni della famiglia</h1>
        <FamilyForm household={household} regions={REGIONS.map((r) => ({ code: r.code, name: r.name, country: r.country }))} countries={Object.entries(COUNTRIES).map(([code, name]) => ({ code, name }))} />
      </div>
    </Shell>
  );
}
