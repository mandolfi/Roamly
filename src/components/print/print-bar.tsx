"use client";
import Link from "next/link";

export function PrintBar({ back }: { back: string }) {
  return (
    <div className="sticky top-0 z-10 flex items-center justify-between border-b border-line bg-white px-4 py-2 text-[13px] print:hidden">
      <Link href={back} className="text-blue2 underline">← Torna al viaggio</Link>
      <span className="text-muted">Nella finestra di stampa scegli &quot;Salva come PDF&quot;.</span>
      <button onClick={() => window.print()} className="rounded-md bg-blue px-3 py-1.5 font-semibold text-white">Stampa / Salva PDF</button>
    </div>
  );
}
