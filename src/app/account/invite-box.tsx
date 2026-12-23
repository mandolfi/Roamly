"use client";
import { useState, useTransition } from "react";
import { Button, inputCls } from "@/components/ui";
import { useT } from "@/i18n/client";
import { createInviteAction } from "./actions";

export function InviteBox() {
  const { t } = useT();
  const [url, setUrl] = useState<string | null>(null);
  const [pending, start] = useTransition();
  return (
    <div className="space-y-2">
      <Button disabled={pending} onClick={() => start(async () => {
        const r = await createInviteAction();
        setUrl(r.url.startsWith("http") ? r.url : window.location.origin + r.url);
      })}>{pending ? t("Creating the link…") : t("Create an invitation link")}</Button>
      {url && (
        <div className="flex gap-2">
          <input readOnly className={inputCls} value={url} onFocus={(e) => e.target.select()} />
          <Button onClick={() => navigator.clipboard.writeText(url)}>{t("Copy")}</Button>
        </div>
      )}
      {url && <p className="text-xs text-muted">{t("Valid for 7 days, single use. Whoever opens it joins your family and sees all trips.")}</p>}
    </div>
  );
}
