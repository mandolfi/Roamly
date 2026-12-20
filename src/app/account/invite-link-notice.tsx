"use client";

import { useSearchParams } from "next/navigation";
import { useState } from "react";

export default function InviteLinkNotice() {
  const params = useSearchParams();
  const token = params.get("invite");
  const [copied,setCopied] = useState(false);
  if (!token) return null;
  const url = typeof window === "undefined" ? "" : window.location.origin + "/invite#token=" + encodeURIComponent(token);
  return <div className="mt-4 rounded-2xl border border-leaf/20 bg-[#EAF2ED] p-4">
    <strong className="text-sm text-leaf">Invitation link created</strong>
    <p className="mt-1 break-all text-xs leading-5 text-ink/60">{url}</p>
    <button onClick={()=>{navigator.clipboard.writeText(url).then(()=>setCopied(true));}} className="mt-3 rounded-full bg-leaf px-4 py-2 text-xs font-bold text-white">{copied?"Copied":"Copy invitation link"}</button>
    <p className="mt-2 text-[10px] text-ink/50">Share privately. This link grants access to the household for the invited email address and expires in seven days.</p>
  </div>;
}
