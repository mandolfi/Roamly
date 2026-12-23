"use server";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { getT } from "@/i18n";
import { confirmationWarnings, MAX_PDF_BYTES, MAX_TEXT, type Confirmation, type Warning } from "@/domain/trips/confirmation";
import type { Trip } from "@/domain/trips/types";
import { agentEnabled } from "@/server/agent/core";
import { readConfirmation, type DocumentInput } from "@/server/agent/confirmation";
import { BudgetError, metered } from "@/server/agent/meter";
import { check } from "@/server/billing";
import { fileName } from "@/server/confirmation-files";
import { requireHousehold } from "@/server/session";

async function load(tripId: string, bookingId: string) {
  const s = await requireHousehold();
  const trip = await s.store.getTrip(s.household.id, tripId);
  const booking = trip?.bookings.find((b) => b.id === bookingId);
  if (!trip || !booking) throw new Error("Booking not found");
  return { ...s, trip, booking };
}

/** The pasted text or the uploaded PDF, checked by size and by what it really is. */
async function document(form: FormData): Promise<DocumentInput | "big" | "type" | null> {
  const file = form.get("file");
  if (file instanceof File && file.size) {
    if (file.size > MAX_PDF_BYTES) return "big";
    const pdf = Buffer.from(await file.arrayBuffer());
    return pdf.subarray(0, 5).toString("latin1") === "%PDF-" ? { pdf } : "type";
  }
  const text = String(form.get("text") ?? "").trim().slice(0, MAX_TEXT);
  return text ? { text } : null;
}

export type ReadResult = { ok: true; data: Confirmation; warnings: Warning[] } | { ok: false; message: string };

/** Reads, never saves: the family checks the fields first. */
export async function readConfirmationAction(tripId: string, bookingId: string, form: FormData): Promise<ReadResult> {
  const { store, household, trip, booking } = await load(tripId, bookingId);
  const { t } = await getT();
  if (!agentEnabled()) return { ok: false, message: t("The agent is not active on this installation yet.") };
  if (!(await check(store, household.id, "tripPlanning", trip.year, trip.id)).ok) return { ok: false, message: t("This needs the Year Pass or the Single trip.") };
  const doc = await document(form);
  if (doc === "big") return { ok: false, message: t("The file is too large: at most 4 MB.") };
  if (doc === "type") return { ok: false, message: t("That file is not a PDF.") };
  if (!doc) return { ok: false, message: t("Paste the text or choose a PDF.") };
  try {
    const data = await metered({ store, householdId: household.id, task: "confirmation", tripId }, () => readConfirmation(doc));
    if (!data) return { ok: false, message: t("This does not look like a booking confirmation.") };
    const warnings = confirmationWarnings(data, booking, trip, { people: trip.travellers.length || household.adults.length + household.children.length, home: household.homeCity });
    return { ok: true, data, warnings };
  } catch (e) {
    console.error("readConfirmation", e);
    if (e instanceof BudgetError) return { ok: false, message: t("The agent has reached this month’s limit for your family. It starts again next month.") };
    return { ok: false, message: t("The agent did not answer. Try again in a moment.") };
  }
}

const date = z.union([z.string().regex(/^\d{4}-\d{2}-\d{2}$/), z.literal("")]);
const FieldsZ = z.object({
  confirmation: z.string().max(80), realPrice: z.number().min(0).max(1_000_000).optional(), cancelBy: date, on: date, until: date,
});
export type ConfirmedFields = z.infer<typeof FieldsZ>;

/** The family checked the fields: the booking is done. */
export async function saveConfirmationAction(tripId: string, bookingId: string, raw: ConfirmedFields, form: FormData): Promise<{ ok: true; trip: Trip } | { ok: false; message: string }> {
  const { store, household, trip } = await load(tripId, bookingId);
  const { t } = await getT();
  const p = FieldsZ.safeParse(raw);
  if (!p.success) return { ok: false, message: t("Invalid data") };
  const f = p.data;
  // Keep the original, now that the family confirmed it belongs to this booking.
  const doc = await document(form);
  let original: "pdf" | "text" | undefined;
  if (doc && typeof doc === "object") {
    original = "pdf" in doc ? "pdf" : "text";
    try {
      await store.putFile(household.id, `${trip.id}/${fileName(bookingId, original)}`, "pdf" in doc ? doc.pdf : Buffer.from(doc.text), original === "pdf" ? "application/pdf" : "text/plain; charset=utf-8");
    } catch (e) {
      console.error("saveConfirmation", e);
      return { ok: false, message: t("The confirmation could not be stored. Try again.") };
    }
  }
  trip.bookings = trip.bookings.map((b) => (b.id === bookingId ? {
    ...b, status: "prenotato", skipped: undefined, later: undefined, original: original ?? b.original,
    confirmation: f.confirmation.trim() || b.confirmation, realPrice: f.realPrice ?? b.realPrice,
    cancelBy: f.cancelBy || b.cancelBy, on: f.on || b.on, until: f.until || b.until,
  } : b));
  trip.updatedAt = new Date().toISOString();
  await store.saveTrip(trip);
  revalidatePath(`/trips/${tripId}`);
  revalidatePath(`/year/${trip.year}`);
  return { ok: true, trip };
}
