"use client";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { Button, Notice } from "@/components/ui";
import { agentAction } from "@/app/viaggi/actions";

export function GenerateMission({ tripId }: { tripId: string }) {
  const [pending, start] = useTransition();
  const [err, setErr] = useState<string | null>(null);
  const router = useRouter();
  return (
    <div className="mx-auto max-w-md py-16 text-center text-sm">
      <p className="mb-4">L&apos;agente scrive la Missione sul vostro viaggio reale: tappe, sfide, quiz e prime parole nella lingua del posto.</p>
      <Button variant="primary" disabled={pending} onClick={() => start(async () => {
        const r = await agentAction(tripId, "mission");
        if (r.ok) router.refresh();
        else setErr(r.error === "agent" ? r.message ?? "Errore" : r.error === "paywall" ? "Serve il Pass Anno o il Viaggio singolo." : "Non disponibile.");
      })}>{pending ? "Scrivo la missione… (fino a un minuto)" : "Crea la Missione"}</Button>
      {err && <div className="mt-3"><Notice>{err}</Notice></div>}
    </div>
  );
}
