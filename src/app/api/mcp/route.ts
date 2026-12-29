import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { householdForToken } from "@/server/agent/settings";
import { callTool, TOOLS } from "@/server/mcp/tools";
import { getServiceStore } from "@/server/store";

/**
 * MCP endpoint (Streamable HTTP, stateless, JSON replies) for families who use their own Claude.
 * Their Claude does the searching and thinking, so these calls cost Roamly no AI tokens.
 */

type Rpc = { jsonrpc: "2.0"; id?: string | number | null; method: string; params?: { name?: string; arguments?: unknown; protocolVersion?: string } };

const error = (id: Rpc["id"], code: number, message: string) => ({ jsonrpc: "2.0", id: id ?? null, error: { code, message } });

async function handle(store: ReturnType<typeof getServiceStore>, hid: string, msg: Rpc) {
  const ok = (result: unknown) => ({ jsonrpc: "2.0", id: msg.id, result });
  switch (msg.method) {
    case "initialize":
      return ok({
        protocolVersion: "2025-06-18",
        capabilities: { tools: {} },
        serverInfo: { name: "roamly", version: "1.0.0" },
        instructions: "Roamly plans a family's holidays. get_family and list_trips, then get_trip; search the web yourself; write the result with save_plan (or save_idea for destinations). Never invent prices or event dates. Roamly never books or pays. Write notes in the family's language.",
      });
    case "ping":
      return ok({});
    case "tools/list":
      return ok({ tools: TOOLS.map((t) => ({ name: t.name, description: t.description, inputSchema: z.toJSONSchema(t.schema) })) });
    case "tools/call":
      return ok(await callTool(store, hid, msg.params?.name ?? "", msg.params?.arguments));
    default:
      return error(msg.id, -32601, `Method not found: ${msg.method}`);
  }
}

export async function POST(req: NextRequest) {
  // Claude Code sends a header; connectors that cannot use the address with ?token=.
  const token = req.headers.get("authorization")?.replace(/^Bearer\s+/i, "") ?? req.nextUrl.searchParams.get("token") ?? "";
  const store = getServiceStore();
  const hid = await householdForToken(store, token);
  if (!hid) return NextResponse.json(error(null, -32001, "Missing or invalid token"), { status: 401, headers: { "WWW-Authenticate": "Bearer" } });
  let body: Rpc | Rpc[];
  try {
    body = await req.json();
  } catch {
    return NextResponse.json(error(null, -32700, "Parse error"), { status: 400 });
  }
  const msgs = (Array.isArray(body) ? body : [body]).slice(0, 20);
  const replies = [];
  // One after the other: two writes to the same trip must not overwrite each other.
  for (const m of msgs) if (m?.id !== undefined) replies.push(await handle(store, hid, m));
  if (!replies.length) return new NextResponse(null, { status: 202 });
  return NextResponse.json(Array.isArray(body) ? replies : replies[0]);
}

export async function GET() {
  return new NextResponse(null, { status: 405, headers: { Allow: "POST" } });
}
