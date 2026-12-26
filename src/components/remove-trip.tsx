"use client";
import { useRouter } from "next/navigation";
import { useTransition } from "react";
import { removeTripAction } from "@/app/trips/actions";
import { useT } from "@/i18n/client";

/** Removing also deletes bookings and saved confirmations, so it always asks first. */
export function RemoveTrip({ id, title, then, className }: { id: string; title: string; then?: string; className?: string }) {
  const { t } = useT();
  const router = useRouter();
  const [pending, start] = useTransition();
  return (
    <button disabled={pending} className={className ?? "rounded-md border border-line bg-white px-2.5 py-1 text-[13px] font-semibold text-hol hover:border-hol disabled:opacity-50"}
      onClick={() => {
        if (!window.confirm(t("Remove the trip “{name}”? Its plan, bookings and saved confirmations are deleted.", { name: title }))) return;
        start(async () => {
          await removeTripAction(id);
          if (then) router.push(then);
          else router.refresh();
        });
      }}>
      {t("Remove")}
    </button>
  );
}
