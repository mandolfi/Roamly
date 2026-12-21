import { NextResponse } from "next/server";
import {
  checkRateLimit,
  clientIp,
  isIsoDate,
  isRecord,
  jsonError,
  parseBoundedString,
  parseNumberInRange,
  rateLimitedResponse,
  readJsonBody,
} from "@/lib/security";
import { RESEARCH_LINK_CATEGORIES, type ResearchLinkCategory, type ResearchQuery } from "@/domain/research/links";
import { searchResearch } from "@/lib/server/research";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * GET  /api/research?destination=Vienna&originCity=Munich&startDate=2027-05-01
 *      &endDate=2027-05-04&adults=2&children=2&categories=flights,hotels,events
 * POST /api/research  { destination, originCity?, startDate?, endDate?,
 *                       adults?, children?, categories? }
 * 200: { source: "provider"|"external-links", providerStatus, items, links,
 *        disclaimer, retrievedAt, warning? }
 * Prices appear only when copied from a live provider (with currency and
 * retrievedAt); otherwise items are labelled external search links.
 */

function parseQuery(input: Record<string, unknown>): ResearchQuery | string {
  const destination = parseBoundedString(input.destination, { minLength: 2, maxLength: 120 });
  if (!destination) return "destination must be 2-120 characters.";
  const originCity = parseBoundedString(input.originCity, { minLength: 1, maxLength: 120 }) ?? undefined;

  const startDate = input.startDate === undefined || input.startDate === "" ? undefined : input.startDate;
  const endDate = input.endDate === undefined || input.endDate === "" ? undefined : input.endDate;
  if (startDate !== undefined && !isIsoDate(startDate)) return "startDate must be a valid YYYY-MM-DD date.";
  if (endDate !== undefined && !isIsoDate(endDate)) return "endDate must be a valid YYYY-MM-DD date.";
  if (startDate && endDate && endDate < startDate) return "endDate must not be before startDate.";

  const adults =
    input.adults === undefined || input.adults === ""
      ? undefined
      : parseNumberInRange(input.adults, { min: 1, max: 20, integer: true });
  if (adults === null) return "adults must be an integer between 1 and 20.";
  const children =
    input.children === undefined || input.children === ""
      ? undefined
      : parseNumberInRange(input.children, { min: 0, max: 20, integer: true });
  if (children === null) return "children must be an integer between 0 and 20.";

  let categories: ResearchLinkCategory[] | undefined;
  const rawCategories = input.categories;
  const categoryList =
    typeof rawCategories === "string"
      ? rawCategories.split(",").map((part) => part.trim()).filter(Boolean)
      : Array.isArray(rawCategories)
        ? rawCategories
        : undefined;
  if (categoryList !== undefined) {
    if (categoryList.length > RESEARCH_LINK_CATEGORIES.length) return "Too many categories.";
    categories = [];
    for (const entry of categoryList) {
      if (typeof entry !== "string" || !(RESEARCH_LINK_CATEGORIES as readonly string[]).includes(entry)) {
        return `Unknown research category: ${String(entry).slice(0, 40)}`;
      }
      categories.push(entry as ResearchLinkCategory);
    }
  }

  return { destination, originCity, startDate, endDate, adults, children, categories };
}

async function handle(request: Request, input: Record<string, unknown>) {
  const rate = checkRateLimit(`research:ip:${clientIp(request)}`, { limit: 30, windowMs: 60_000 });
  if (!rate.allowed) return rateLimitedResponse(rate);
  const parsed = parseQuery(input);
  if (typeof parsed === "string") return jsonError(parsed, { status: 400, code: "invalid_research_query" });
  try {
    const result = await searchResearch(parsed);
    return NextResponse.json(result, { headers: { "Cache-Control": "no-store" } });
  } catch {
    return jsonError("Research is temporarily unavailable.", { status: 502, code: "research_unavailable" });
  }
}

export async function GET(request: Request) {
  const params = new URL(request.url).searchParams;
  return handle(request, {
    destination: params.get("destination") ?? undefined,
    originCity: params.get("originCity") ?? undefined,
    startDate: params.get("startDate") ?? undefined,
    endDate: params.get("endDate") ?? undefined,
    adults: params.get("adults") ?? undefined,
    children: params.get("children") ?? undefined,
    categories: params.get("categories") ?? undefined,
  });
}

export async function POST(request: Request) {
  const body = await readJsonBody(request, 16_000);
  if (!isRecord(body)) return jsonError("Invalid JSON body.", { status: 400, code: "invalid_body" });
  return handle(request, body);
}
