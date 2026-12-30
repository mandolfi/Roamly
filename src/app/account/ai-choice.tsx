"use client";
import clsx from "clsx";
import { useState, useTransition } from "react";
import { Button, inputCls } from "@/components/ui";
import { MODELS, type ModelId } from "@/domain/agent-cost";
import { useT } from "@/i18n/client";
import { msg } from "@/i18n/core";
import type { AiMode } from "@/server/agent/settings";
import { newTokenAction, removeKeyAction, revokeTokenAction, saveKeyAction, saveModelAction, setAiModeAction } from "./ai-actions";

const MODES: Array<[AiMode, string, string]> = [
  ["included", msg("AI included"), msg("We use our key, up to a monthly limit.")],
  ["own", msg("Your own API key"), msg("Your Anthropic key: no limit from us, you pay Anthropic directly.")],
  ["claude", msg("Your Claude (MCP)"), msg("Connect your Claude to Roamly: it does the work, we only save the results. No API costs.")],
];

const MODEL_LABEL: Record<ModelId, string> = {
  "claude-sonnet-5-5": msg("Sonnet 5.5 (balanced, about $0.75 a trip)"),
  "claude-opus-5-5": msg("Opus 5.5 (the most capable, about $1.35 a trip)"),
  "claude-haiku-5-5": msg("Haiku 5.5 (cheapest, about $0.18 a trip, simpler proposals)"),
};

function ModelChoice({ model, limitUsd, spent }: { model: ModelId; limitUsd?: number; spent: number }) {
  const { t } = useT();
  const [pending, start] = useTransition();
  const [chosen, setChosen] = useState(model);
  const [limit, setLimit] = useState(limitUsd?.toString() ?? "");
  const [note, setNote] = useState<{ error?: string } | null>(null);
  return (
    <form className="space-y-2 border-t border-line pt-3" onSubmit={(e) => { e.preventDefault(); start(async () => setNote(await saveModelAction(chosen, limit))); }}>
      <label className="block">
        <span className="font-semibold">{t("Model")}</span>
        <select className={inputCls} value={chosen} onChange={(e) => { setChosen(e.target.value as ModelId); setNote(null); }}>
          {MODELS.map((m) => <option key={m} value={m}>{t(MODEL_LABEL[m])}</option>)}
        </select>
      </label>
      <label className="block">
        <span className="font-semibold">{t("Monthly spending limit ($)")}</span>
        <input inputMode="decimal" className={inputCls} placeholder={t("No limit of your own")} value={limit} onChange={(e) => { setLimit(e.target.value); setNote(null); }} />
      </label>
      <p className="text-muted">{t("Spent this month: about {amount} $.", { amount: spent.toFixed(2) })}</p>
      <p className="text-xs text-muted">{t("Costs are estimates; the exact amount is on your Anthropic bill.")}</p>
      <div className="flex items-center gap-3">
        <Button disabled={pending}>{t("Save")}</Button>
        {note && (note.error ? <span className="text-hol">{note.error}</span> : <span className="text-muted">{t("Saved")}</span>)}
      </div>
    </form>
  );
}

export function AiChoice({ mode: saved, keyLast4, tokenDate, mcpUrl, model, limitUsd, spent }: { model: ModelId; limitUsd?: number; spent: number; mode: AiMode; keyLast4?: string; tokenDate?: string; mcpUrl: string }) {
  const { t } = useT();
  const [pending, start] = useTransition();
  // The choice shows at once; the server catches up.
  const [mode, setMode] = useState(saved);
  const [key, setKey] = useState("");
  const [token, setToken] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const code = "block break-all rounded-md border border-line bg-white px-2.5 py-1.5 text-xs select-all";

  return (
    <div className="space-y-2">
      {MODES.map(([v, title, text]) => (
        <label key={v} className={clsx("flex cursor-pointer gap-3 rounded-md border p-3", mode === v ? "border-green bg-[#f2faf6]" : "border-line")}>
          <input type="radio" name="ai-mode" checked={mode === v} disabled={pending} onChange={() => { setMode(v); start(() => setAiModeAction(v)); }} />
          <span><b>{t(title)}</b><br /><span className="text-muted">{t(text)}</span></span>
        </label>
      ))}

      {mode === "own" && (
        <form className="space-y-2 pt-2" onSubmit={(e) => { e.preventDefault(); start(async () => { const r = await saveKeyAction(key); setError(r.error ?? null); if (!r.error) setKey(""); }); }}>
          {keyLast4 && <p>{t("Key saved, ending in {last}.", { last: keyLast4 })} <button type="button" className="text-hol underline" onClick={() => start(removeKeyAction)}>{t("Remove")}</button></p>}
          <div className="flex gap-2">
            <input type="password" autoComplete="off" aria-label={t("Anthropic API key")} placeholder="sk-ant-…" className={inputCls} value={key} onChange={(e) => setKey(e.target.value)} />
            <Button className="shrink-0 whitespace-nowrap" disabled={pending || !key.trim()}>{t("Save key")}</Button>
          </div>
          {error && <p className="text-hol">{error}</p>}
          <p className="text-xs text-muted">{t("It is stored encrypted and never shown again. Create it at platform.claude.com.")}</p>
        </form>
      )}

      {mode !== "claude" && <ModelChoice model={model} limitUsd={limitUsd} spent={spent} />}

      {mode === "claude" && (
        <div className="space-y-2 pt-2">
          <p>{t("1. Create an access token. 2. Add the address as a connector in Claude. 3. Ask Claude, for example: “Plan our next trip in Roamly”.")}</p>
          <Button disabled={pending} onClick={() => start(async () => setToken((await newTokenAction()).token))}>{tokenDate ? t("Create a new token") : t("Create an access token")}</Button>
          {token && (
            <div className="space-y-2">
              <p className="font-semibold">{t("Copy it now: it is shown only once. Keep it private, it gives access to your trips.")}</p>
              <p>{t("Connector address for Claude")}</p>
              <code className={code}>{`${mcpUrl}?token=${token}`}</code>
              <p>{t("In Claude Code")}</p>
              <code className={code}>{`claude mcp add --transport http roamly ${mcpUrl} --header "Authorization: Bearer ${token}"`}</code>
            </div>
          )}
          {tokenDate && !token && <p className="text-muted">{t("A token is active since {date}.", { date: tokenDate })} <button type="button" className="text-hol underline" onClick={() => start(revokeTokenAction)}>{t("Revoke")}</button></p>}
        </div>
      )}
    </div>
  );
}
