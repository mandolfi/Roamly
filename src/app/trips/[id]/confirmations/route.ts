import { NextResponse } from "next/server";
import { travelOrder } from "@/domain/trips/queue";
import { getT } from "@/i18n";
import { fileName } from "@/server/confirmation-files";
import { confirmationsPdf, type Original } from "@/server/pdf/confirmations";
import { requireHousehold } from "@/server/session";

export async function GET(_: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { household, store } = await requireHousehold(`/trips/${id}`);
  const trip = await store.getTrip(household.id, id);
  if (!trip) return new NextResponse("Not found", { status: 404 });
  const { t, f } = await getT();
  const booked = travelOrder(trip);
  const originals: Original[] = [];
  for (const b of booked) {
    if (!b.original) continue;
    const data = await store.getFile(household.id, `${trip.id}/${fileName(b.id, b.original)}`);
    if (data) originals.push(b.original === "pdf" ? { title: b.title, pdf: data } : { title: b.title, text: data.toString("utf8") });
  }
  const pdf = await confirmationsPdf({
    title: `${t("Confirmations")} · ${trip.title} · ${f.range(trip.from, trip.to)} ${trip.year}`,
    headers: { what: t("What"), when: t("When"), number: t("Number"), paid: t("Paid"), cancelBy: t("Cancel by") },
    rows: booked.map((b) => ({
      what: b.title, when: b.on ? f.range(b.on, b.until ?? b.on) : b.dates ?? "", number: b.confirmation ?? "",
      paid: b.realPrice != null ? f.euro(b.realPrice) : "", cancelBy: b.cancelBy ? f.date(b.cancelBy) : "",
    })),
    originals,
    unreadable: t("This file could not be read: open the original from your mail."),
  });
  return new NextResponse(Buffer.from(pdf), {
    headers: { "Content-Type": "application/pdf", "Content-Disposition": `attachment; filename="roamly-confirmations-${trip.year}.pdf"`, "Cache-Control": "private, no-store" },
  });
}
