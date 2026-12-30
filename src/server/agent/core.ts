import "server-only";
import Anthropic from "@anthropic-ai/sdk";
import type { z } from "zod";
import { DEFAULT_MODEL, HAIKU_LONG } from "@/domain/agent-cost";
import { demoMode } from "@/lib/supabase/env";
import { meter, ownKey } from "./meter";

/** Canned answers for local development without an API key. Never in production. */
export const fakeAgent = () =>
  !process.env.ANTHROPIC_API_KEY && process.env.ROAMLY_FAKE_AGENT === "1" && (process.env.NODE_ENV !== "production" || demoMode());

export const agentEnabled = () => !!process.env.ANTHROPIC_API_KEY || fakeAgent();

export class AgentError extends Error {}

type SubmitTool = { name: string; description: string; input_schema: Record<string, unknown> };

/**
 * One agent task: Claude may search the web, then must hand the result to `tool`
 * (strict schema). The result is validated again with zod before use.
 */
export async function runAgent<T>(opts: {
  system: string;
  prompt: string;
  tool: SubmitTool;
  schema: z.ZodType<T>;
  maxSearches?: number;
  effort?: "low" | "medium" | "high";
  /** An untrusted document to read; sent as a document block, never as part of the instructions. */
  document?: { pdf: Buffer } | { text: string };
  /** Only the submit tool: nothing in a document can make the agent go elsewhere. */
  noSearch?: boolean;
}): Promise<T> {
  const apiKey = ownKey.getStore();
  if (!apiKey && !process.env.ANTHROPIC_API_KEY) throw new AgentError("Agente non configurato");
  const client = new Anthropic(apiKey ? { apiKey } : {});
  const submit = { ...opts.tool, strict: true };
  const model = meter.getStore()?.model ?? DEFAULT_MODEL;
  const haiku = model === "claude-haiku-5-5";
  // Haiku gets the plain search tool, and the API has no server-side fallback for it.
  const tools = opts.noSearch ? [submit] : [{ type: haiku ? "web_search_20250305" as const : "web_search_20260318" as const, name: "web_search" as const, max_uses: opts.maxSearches ?? 5 }, submit];
  const doc = opts.document;
  const messages: Anthropic.Beta.BetaMessageParam[] = [{
    role: "user",
    content: doc
      ? [
        {
          type: "document",
          source: "pdf" in doc
            ? { type: "base64", media_type: "application/pdf", data: doc.pdf.toString("base64") }
            : { type: "text", media_type: "text/plain", data: doc.text },
        },
        { type: "text", text: opts.prompt },
      ]
      : opts.prompt,
  }];
  let container: string | undefined;
  let nudged = false;

  for (let i = 0; i < 8; i++) {
    const res = await client.beta.messages.create({
      model,
      max_tokens: 16000,
      ...(haiku ? {} : { betas: ["server-side-fallback-2026-07-01" as const], fallbacks: "default" as const }),
      system: [{ type: "text", text: opts.system, cache_control: { type: "ephemeral" } }],
      output_config: { effort: opts.effort ?? "medium" },
      tools: tools as Anthropic.Beta.BetaToolUnion[],
      messages,
      ...(container ? { container } : {}),
    });
    container = res.container?.id ?? container;
    const used = meter.getStore();
    if (used) {
      used.input += res.usage.input_tokens;
      used.output += res.usage.output_tokens;
      used.cacheRead += res.usage.cache_read_input_tokens ?? 0;
      used.cacheWrite += res.usage.cache_creation_input_tokens ?? 0;
      used.searches += res.usage.server_tool_use?.web_search_requests ?? 0;
      if (res.usage.input_tokens + (res.usage.cache_read_input_tokens ?? 0) + (res.usage.cache_creation_input_tokens ?? 0) > HAIKU_LONG) used.long = true;
    }
    if (res.stop_reason === "refusal") throw new AgentError("Richiesta rifiutata");

    const call = res.content.find((b) => b.type === "tool_use" && b.name === opts.tool.name);
    if (call && call.type === "tool_use") {
      const parsed = opts.schema.safeParse(call.input);
      if (!parsed.success) throw new AgentError("Risposta dell'agente non valida");
      return parsed.data;
    }
    messages.push({ role: "assistant", content: res.content });
    if (res.stop_reason === "pause_turn") continue;
    if (res.stop_reason === "max_tokens" || nudged) break;
    nudged = true;
    messages.push({ role: "user", content: `Ora chiama ${opts.tool.name} con il risultato.` });
  }
  throw new AgentError("L'agente non ha prodotto un risultato");
}
