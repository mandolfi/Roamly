"use client";
import { useState } from "react";
import { Download, Trash2 } from "lucide-react";
import { deleteMyData, exportMyData } from "./actions";
import { STORAGE_KEY, loadState } from "@/lib/local-state";

function download(name: string, text: string) {
  const url = URL.createObjectURL(new Blob([text], { type: "application/json" }));
  const a = document.createElement("a");
  a.href = url; a.download = name; a.click();
  URL.revokeObjectURL(url);
}
export default function GdprActions({ cloudConfigured }: { cloudConfigured: boolean }) {
  const [message, setMessage] = useState("");
  const [confirm, setConfirm] = useState("");
  async function exportAll() {
    setMessage("");
    download("roamly-local-data.json", JSON.stringify(loadState(), null, 2));
    if (cloudConfigured) {
      const result = await exportMyData();
      if (result.json) download("roamly-cloud-data.json", result.json);
      else setMessage(result.error ?? "Cloud export failed.");
    }
  }
  async function deleteAll() {
    setMessage("");
    if (confirm !== "DELETE") { setMessage("Type DELETE to confirm deletion."); return; }
    if (cloudConfigured) {
      const result = await deleteMyData(confirm);
      if (result.error) { setMessage(result.error); return; }
    }
    window.localStorage.removeItem(STORAGE_KEY);
    window.localStorage.removeItem("roamly-language");
    setMessage("Your Roamly data has been deleted. Reloading…");
    setTimeout(() => window.location.assign("/"), 800);
  }
  return (
    <section className="mt-6 rounded-3xl bg-white p-7 shadow-soft">
      <h2 className="text-lg font-extrabold">Privacy & your data (GDPR)</h2>
      <p className="mt-2 text-sm leading-6 text-ink/55">
        Export everything Roamly stores about your household, or delete it. Children have no accounts; only the minimum school context is stored.
      </p>
      <div className="mt-4 flex flex-wrap items-center gap-3">
        <button onClick={exportAll} className="inline-flex items-center gap-2 rounded-full bg-ocean px-5 py-2.5 text-xs font-bold text-white">
          <Download size={14} /> Export my data (JSON)
        </button>
        <label className="text-xs font-semibold text-ink/55">Type DELETE
          <input value={confirm} onChange={(e) => setConfirm(e.target.value)} className="ml-2 rounded-xl border border-ink/10 bg-sand px-3 py-2 text-sm" placeholder="DELETE" />
        </label>
        <button onClick={deleteAll} className="inline-flex items-center gap-2 rounded-full bg-red-600 px-5 py-2.5 text-xs font-bold text-white">
          <Trash2 size={14} /> Delete my data
        </button>
      </div>
      {message && <p role="alert" className="mt-3 text-sm text-ink/70">{message}</p>}
    </section>
  );
}
