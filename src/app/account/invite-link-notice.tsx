"use client";
import { useEffect, useState } from "react";

/** Reads the one-time invite token from a short-lived cookie set by the
 * server action, so the token never appears in a query string. */
export default function InviteLinkNotice() {
  const [copied, setCopied] = useState(false);
  const [url, setUrl] = useState("");
  useEffect(() => {
    const match = document.cookie.match(/(?:^|;\s*)roamly-invite-token=([^;]+)/);
    if (!match) return;
    const token = decodeURIComponent(match[1]);
    setUrl(window.location.origin + "/invite#token=" + encodeURIComponent(token));
    document.cookie = "roamly-invite-token=; Max-Age=0; Path=/account; SameSite=Lax";
  }, []);
  if (!url) return null;
  return (
    <div className="mt-4 rounded-2xl border border-leaf/20 bg-[#EAF2ED] p-4">
      <strong className="text-sm text-leaf">Invitation link created</strong>
      <p className="mt-1 break-all text-xs leading-5 text-ink/60">{url}</p>
      <button onClick={() => navigator.clipboard.writeText(url).then(() => setCopied(true))}
        className="mt-3 rounded-full bg-leaf px-4 py-2 text-xs font-bold text-white">{copied ? "Copied" : "Copy invitation link"}</button>
      <p className="mt-2 text-[10px] text-ink/50">Share privately. This link grants access to the household for the invited email address and expires in seven days.</p>
    </div>
  );
}
