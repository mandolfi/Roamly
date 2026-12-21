"use client";
import { useState, useTransition } from "react";
import { Button, inputCls } from "@/components/ui";
import { createInviteAction } from "./actions";

export function InviteBox() {
  const [url, setUrl] = useState<string | null>(null);
  const [pending, start] = useTransition();
  return (
    <div className="space-y-2">
      <Button disabled={pending} onClick={() => start(async () => {
        const r = await createInviteAction();
        setUrl(r.url.startsWith("http") ? r.url : window.location.origin + r.url);
      })}>{pending ? "Creo il link…" : "Crea un link di invito"}</Button>
      {url && (
        <div className="flex gap-2">
          <input readOnly className={inputCls} value={url} onFocus={(e) => e.target.select()} />
          <Button onClick={() => navigator.clipboard.writeText(url)}>Copia</Button>
        </div>
      )}
      {url && <p className="text-xs text-muted">Valido 7 giorni, si usa una volta. Chi lo apre entra nella vostra famiglia e vede tutti i viaggi.</p>}
    </div>
  );
}
