import { NextResponse } from "next/server";
import {
  checkRateLimit,
  clientIp,
  isRecord,
  jsonError,
  parseBoundedString,
  parseUuid,
  rateLimitedResponse,
  readJsonBody,
} from "@/lib/security";
import { getOptionalUser } from "@/lib/server/auth";
import {
  AdvisorError,
  askAdvisor,
  isAdvisorConfigured,
  parseAdvisorContext,
  parseAdvisorHistory,
} from "@/lib/server/ai-advisor";
import { createClient } from "@/lib/supabase/server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * POST /api/advisor
 * Body: { message, history?, context?, conversationId?, householdId? }
 * 200: { reply, source: "llm"|"deterministic-fallback", configured, demo,
 *        persisted, conversationId?, provider?, model?, disclaimer }
 * Auth: required when Supabase is configured (401 otherwise); when Supabase
 * is not configured the endpoint runs in a clearly labelled local demo mode.
 *
 * GET /api/advisor[?conversationId=...]
 * History for the signed-in user (401/503 when not available).
 */

const DISCLAIMER =
  "Advisor output is guidance, not a booking: nothing is booked, paid or changed without your explicit confirmation. Estimates are labelled; verify prices via the research links.";

async function persistExchange(input: {
  userId: string;
  householdId: string | null;
  conversationId: string | null;
  locale: string;
  message: string;
  reply: string;
}): Promise<{ persisted: boolean; conversationId: string | null }> {
  try {
    const supabase = await createClient();
    let conversationId = input.conversationId;
    if (!conversationId) {
      const attempts: Array<Record<string, unknown>> = [
        { user_id: input.userId, household_id: input.householdId, title: input.message.slice(0, 120), locale: input.locale },
        { user_id: input.userId, household_id: input.householdId, title: input.message.slice(0, 120) },
        { user_id: input.userId },
      ];
      for (const row of attempts) {
        const { data, error } = await supabase.from("ai_conversations").insert(row).select("id").single();
        if (!error && data?.id) {
          conversationId = String(data.id);
          break;
        }
      }
      if (!conversationId) return { persisted: false, conversationId: null };
    }
    const rows = [
      { conversation_id: conversationId, role: "user", content: input.message },
      { conversation_id: conversationId, role: "assistant", content: input.reply },
    ];
    const { error } = await supabase.from("ai_messages").insert(rows);
    if (error) {
      const retry = await supabase
        .from("ai_messages")
        .insert(rows.map((row) => ({ ...row, user_id: input.userId })));
      if (retry.error) return { persisted: false, conversationId };
    }
    return { persisted: true, conversationId };
  } catch {
    return { persisted: false, conversationId: input.conversationId };
  }
}

export async function POST(request: Request) {
  const { configured, user } = await getOptionalUser();
  if (configured && !user) {
    return jsonError("Sign in required.", { status: 401, code: "auth_required" });
  }
  const rateKey = user ? `advisor:user:${user.id}` : `advisor:ip:${clientIp(request)}`;
  const rate = checkRateLimit(rateKey, { limit: 20, windowMs: 10 * 60_000 });
  if (!rate.allowed) return rateLimitedResponse(rate);

  const body = await readJsonBody(request, 128_000);
  if (!isRecord(body)) return jsonError("Invalid JSON body.", { status: 400, code: "invalid_body" });
  const message = parseBoundedString(body.message, { minLength: 1, maxLength: 4000 });
  if (!message) return jsonError("Message must be 1-4000 characters.", { status: 400, code: "invalid_message" });

  const context = parseAdvisorContext(body.context);
  const history = parseAdvisorHistory(body.history);
  const conversationId = body.conversationId === undefined ? null : parseUuid(body.conversationId);
  if (body.conversationId !== undefined && !conversationId) {
    return jsonError("Invalid conversationId.", { status: 400, code: "invalid_conversation_id" });
  }
  const householdId = body.householdId === undefined ? null : parseUuid(body.householdId);
  if (body.householdId !== undefined && !householdId) {
    return jsonError("Invalid householdId.", { status: 400, code: "invalid_household_id" });
  }

  try {
    const result = await askAdvisor({ message, history, context });
    let persisted = false;
    let savedConversationId: string | null = conversationId;
    if (user) {
      const saved = await persistExchange({
        userId: user.id,
        householdId,
        conversationId,
        locale: context.locale,
        message,
        reply: result.reply,
      });
      persisted = saved.persisted;
      savedConversationId = saved.conversationId;
    }
    return NextResponse.json(
      {
        reply: result.reply,
        source: result.source,
        configured: result.configured,
        demo: !configured,
        persisted,
        conversationId: savedConversationId,
        provider: result.provider ?? null,
        model: result.model ?? null,
        disclaimer: DISCLAIMER,
      },
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch (error) {
    if (error instanceof AdvisorError) {
      return jsonError(error.message, { status: 502, code: error.code });
    }
    return jsonError("Advisor is temporarily unavailable.", { status: 502, code: "advisor_unavailable" });
  }
}

export async function GET(request: Request) {
  const { configured, user } = await getOptionalUser();
  if (!configured) {
    return jsonError("Supabase is not configured; advisor history is unavailable.", {
      status: 503,
      code: "supabase_not_configured",
      extra: { configured: isAdvisorConfigured(), demo: true },
    });
  }
  if (!user) return jsonError("Sign in required.", { status: 401, code: "auth_required" });

  const url = new URL(request.url);
  const conversationIdParam = url.searchParams.get("conversationId");
  try {
    const supabase = await createClient();
    if (conversationIdParam) {
      const conversationId = parseUuid(conversationIdParam);
      if (!conversationId) return jsonError("Invalid conversationId.", { status: 400, code: "invalid_conversation_id" });
      const { data: owned, error: ownerError } = await supabase
        .from("ai_conversations")
        .select("id")
        .eq("id", conversationId)
        .eq("user_id", user.id)
        .maybeSingle();
      if (ownerError) {
        return NextResponse.json(
          { messages: [], persisted: false, warning: "Advisor history storage is not available yet." },
          { headers: { "Cache-Control": "no-store" } },
        );
      }
      if (!owned) return jsonError("Conversation not found.", { status: 404, code: "conversation_not_found" });
      const { data, error } = await supabase
        .from("ai_messages")
        .select("*")
        .eq("conversation_id", conversationId)
        .order("created_at", { ascending: true })
        .limit(200);
      if (error) {
        return NextResponse.json(
          { messages: [], persisted: false, warning: "Advisor history storage is not available yet." },
          { headers: { "Cache-Control": "no-store" } },
        );
      }
      return NextResponse.json({ messages: data ?? [], persisted: true }, { headers: { "Cache-Control": "no-store" } });
    }
    const { data, error } = await supabase
      .from("ai_conversations")
      .select("*")
      .eq("user_id", user.id)
      .order("created_at", { ascending: false })
      .limit(50);
    if (error) {
      return NextResponse.json(
        { conversations: [], persisted: false, warning: "Advisor history storage is not available yet." },
        { headers: { "Cache-Control": "no-store" } },
      );
    }
    return NextResponse.json(
      { conversations: data ?? [], persisted: true, configured: isAdvisorConfigured() },
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch {
    return jsonError("Advisor history is temporarily unavailable.", { status: 502, code: "advisor_history_unavailable" });
  }
}
