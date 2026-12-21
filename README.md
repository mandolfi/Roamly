# Roamly

**Plan smarter. Travel happier.**

Roamly is a family-first annual vacation planner and trip-planning workspace.
It starts from a household's real availability — each adult's leave allowance
and work pattern, public holidays, children's official school holidays,
company closures, budget and travel preferences — generates vacation
opportunities, proposes a compatible set of trips for the year with a
three-mode optimizer, explains the trade-offs through an AI Travel Advisor
that never books or decides on its own, and turns chosen opportunities into
detailed trips (single destination or multi-stop road trip) with a map,
day-by-day itinerary, budget, CO₂e estimate and external research/booking
links.

## Product principles

- Travellers stay in control: AI advises, explains and researches; it never
  books, pays or commits without explicit user confirmation.
- Calendar rules, leave-day calculations and optimization are deterministic
  and testable, not delegated to an LLM.
- Estimates are labelled as estimates, with assumptions, source and data
  freshness visible. No invented prices, dates or availability.
- Family members have separate availability; not every trip includes everyone.
- Sustainability is informative, not punitive.
- Privacy by design (GDPR): data minimisation, row-level security, export
  and deletion.

## Markets and languages

- Initial markets: Germany, Italy, Austria, Switzerland, Netherlands.
- Languages: English (default), Italian, German.
- Sign-in: Google SSO (via Supabase Auth).

## Business model

Annual planner and vacation-opportunity selection are free. The first
detailed trip is free; each additional detailed trip costs €10 (pay per
trip, no mandatory subscription). The entitlement gate is enforced in the
database, not only in the UI.

## Stack

Next.js (App Router) + React + TypeScript + Tailwind CSS, Supabase
(Postgres, Auth, RLS), Vercel hosting, GitHub source control. AI, maps,
routing, travel research and payments sit behind server-side adapters and
stay inactive until configured via environment variables.

## Local development

Requirements: Node.js 20.9+ (CI also tests Node 22) and npm.

1. `npm ci` (reproducible install from the lockfile; use `npm install` only
   when intentionally changing dependencies).
2. Copy `.env.example` to `.env.local`. Everything is optional for local
   development: without credentials the app runs in local/demo mode and each
   integration stays disabled. See `docs/SETUP_CHECKLIST.md` for what each
   credential unlocks.
3. `npm run dev`, then open http://localhost:3000.

Checks: `npm run lint`, `npm run typecheck`, `npm test`, `npm run build`
(the same steps CI runs on Node 20 and 22).

## Documentation

- `docs/PRD.md` — full product requirements (17 sections).
- `docs/PROJECT_STATUS.md` — honest current status and what is not live yet.
- `docs/DECISIONS.md` — architecture/product decision log.
- `docs/TECHNICAL_DESIGN.md` — technical design.
- `docs/SUPABASE_SETUP.md` — database/auth setup and migration order.
- `docs/SETUP_CHECKLIST.md` — credential checklist, in order.
- `docs/TRAVEL_PRICE_RESEARCH.md`, `docs/MAP_AND_ROUTING.md`,
  `docs/DESTINATION_RECOMMENDATION_MODEL.md` — provider/model notes.
- `docs/HANDOVER_FOR_CLAUDE.md` — historical handover (see status note at top).

## Status — honest version

Roamly is **not production-ready**. The repository contains the annual
planner/trip-planner application, deterministic domain logic with tests,
Supabase migrations 0001–0012 with RLS (including payments/entitlements, AI
conversations, consents, audit log and GDPR export/deletion RPCs), CI with
lint/typecheck/test/build, and provider adapters that activate only when
credentials are configured.

What is **not** true yet, until Marco provisions the external services
(`docs/SETUP_CHECKLIST.md`): no live Supabase project is connected, Google
OAuth is not configured in a deployment, no AI provider is connected, no
travel inventory/price API is connected (research is external search links
plus user-recorded booking references), Stripe is not live, and calendar
coverage is partial (curated datasets; unsupported regions are disclosed,
never silently substituted). Prices shown by the planner are labelled
estimates, not quotes. Nothing in this README should be read as a claim
that a deployed production service exists.
