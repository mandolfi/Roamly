"use client";
import { useState, useTransition } from "react";
import { Button, inputCls, Notice } from "@/components/ui";
import { useT } from "@/i18n/client";
import { MAX_PDF_BYTES, type Warning } from "@/domain/trips/confirmation";
import type { Trip } from "@/domain/trips/types";
import { readConfirmationAction, saveConfirmationAction, type ConfirmedFields, type ReadResult } from "@/app/trips/confirmation-actions";

/** Paste the confirmation mail or upload its PDF, check what was read, save. */
export function ReadConfirmation({ tripId, bookingId, onSaved }: { tripId: string; bookingId: string; onSaved: (t: Trip) => void }) {
  const { t, f } = useT();
  const [text, setText] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [read, setRead] = useState<Extract<ReadResult, { ok: true }> | null>(null);
  const [fields, setFields] = useState<ConfirmedFields | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();

  const form = () => {
    const d = new FormData();
    if (file) d.set("file", file);
    else d.set("text", text);
    return d;
  };
  const doRead = () => {
    setError(null);
    if (file && file.size > MAX_PDF_BYTES) return setError(t("The file is too large: at most 4 MB."));
    start(async () => {
      const r = await readConfirmationAction(tripId, bookingId, form());
      if (!r.ok) return setError(r.message);
      setRead(r);
      const d = r.data;
      setFields({ confirmation: d.number, realPrice: d.currency === "EUR" || !d.currency ? d.price : undefined, cancelBy: d.cancelBy ?? "", on: d.from ?? "", until: d.to ?? "" });
    });
  };
  const save = () => start(async () => {
    const r = await saveConfirmationAction(tripId, bookingId, fields!, form());
    if (r.ok) onSaved(r.trip);
    else setError(r.message);
  });

  const warn = (w: Warning) =>
    w.kind === "date" ? t("The date {date} does not fit this booking.", { date: f.date(w.found) })
      : w.kind === "place" ? t("The place “{place}” does not match the trip.", { place: w.found })
        : w.kind === "people" ? t("It is for {found} people, you are {expected}.", { found: w.found, expected: w.expected })
          : w.kind === "price" ? t("It costs {found}, more than the {expected} expected.", { found: f.euro(w.found), expected: f.euro(w.expected) })
            : t("The price is in {currency}: enter it in euro yourself.", { currency: w.found });

  const field = (k: "confirmation" | "cancelBy" | "on" | "until", label: string, type = "date") => (
    <label className="text-xs text-muted">{label}
      <input type={type} className={inputCls} value={fields![k]} onChange={(e) => setFields({ ...fields!, [k]: e.target.value })} />
    </label>
  );

  return (
    <div className="space-y-2 text-[13px]">
      {!read ? (
        <>
          <textarea aria-label={t("Confirmation text")} className={`${inputCls} h-24`} placeholder={t("Paste the confirmation mail here…")} value={text} disabled={!!file} onChange={(e) => setText(e.target.value)} />
          <label className="block text-xs text-muted">{t("Or upload the PDF (max 4 MB)")}
            <input type="file" accept="application/pdf" className="block" onChange={(e) => setFile(e.target.files?.[0] ?? null)} />
          </label>
          <Button disabled={pending || (!file && !text.trim())} onClick={doRead}>{pending ? t("Reading…") : t("Read it")}</Button>
        </>
      ) : (
        <>
          <p className="font-bold">{t("Check what was read")}{read.data.provider ? ` · ${read.data.provider}` : ""}</p>
          {read.data.names.length > 0 && <p className="text-muted">{read.data.names.join(", ")}</p>}
          {read.warnings.map((w) => <Notice key={w.kind}>{warn(w)}</Notice>)}
          <div className="grid gap-2 sm:grid-cols-3">
            {field("confirmation", t("Confirmation no."), "text")}
            <label className="text-xs text-muted">{t("Real price")}
              <input type="number" min={0} className={inputCls} value={fields!.realPrice ?? ""} onChange={(e) => setFields({ ...fields!, realPrice: e.target.value === "" ? undefined : Number(e.target.value) })} />
            </label>
            {field("cancelBy", t("Cancel by"))}
            {field("on", t("From"))}
            {field("until", t("To"))}
          </div>
          <div className="flex gap-2">
            <Button variant="primary" disabled={pending} onClick={save}>{t("Save as booked")}</Button>
            <Button onClick={() => { setRead(null); setFields(null); }}>{t("Discard")}</Button>
          </div>
        </>
      )}
      {error && <Notice>{error}</Notice>}
    </div>
  );
}
