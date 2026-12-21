# Roamly — Technical Design

**Version:** 0.2
**Status:** Implemented baseline (2026-12-21) — schema migrations 0001–0012,
atomic RPCs and the database entitlement gate exist in the repo; external
services are not live yet. See `docs/PROJECT_STATUS.md` for implemented vs
live, `docs/PRD.md` §8 for architecture requirements and
`docs/DECISIONS.md` for recorded choices (Supabase instead of Prisma).

## 1. Architecture principles

1. Deterministic business rules must not depend on an LLM.
2. External data sources are isolated behind adapters so providers can be replaced.
3. Every estimate and external fact carries provenance, timestamp and confidence/freshness metadata.
4. The browser never receives privileged secrets.
5. The product remains useful in demo/development mode without third-party credentials.
6. AI can recommend and explain, but only explicit user actions mutate saved plans or trigger paid actions.

## 2. Proposed system

- **Web app:** Next.js App Router + TypeScript, hosted on Vercel.
- **UI:** Tailwind CSS, accessible reusable components, Lucide icons.
- **Database/auth/storage:** Supabase Postgres, Supabase Auth (Google OAuth), Supabase Storage.
- **Data access:** server-only data layer; use Supabase server client and Row Level Security. Introduce a typed query layer; avoid exposing service-role credentials to client components.
- **AI:** server-side advisor service with provider adapter, structured outputs and explicit tool allow-list.
- **External services:** calendar/holiday, maps/routing, travel research, emissions and payments adapters.
- **Source control:** GitHub.

## 3. Application structure

```
src/
  app/
    (marketing)/
    (app)/
      year/
      opportunities/
      trips/
      profile/
    api/
      advisor/
      opportunities/
  components/
    layout/
    calendar/
    opportunities/
    trip-planner/
    ui/
  features/
    household/
    calendar/
    leave/
    optimizer/
    travel-profile/
    trips/
    discovery/
    sustainability/
  lib/
    supabase/
    auth/
    providers/
    validation/
    utils/
  server/
    services/
    repositories/
    actions/
  domain/
    calendar/
    optimizer/
    trip/
    money/
    emissions/
  types/
  tests/
docs/
```

The current repository starts with a small Next.js app shell. This structure is a target, not a claim that all modules already exist.

## 4. Core domain model

- **User:** authenticated person.
- **Household:** shared planning boundary; has locale, home city and default currency.
- **HouseholdMember:** adult or child, display name, role and relevant profile attributes.
- **AdultAvailability:** leave allowance by year, planned leave, working pattern and unavailable dates.
- **ChildSchoolContext:** school type, region and optional school-specific calendar reference.
- **CalendarEvent:** holiday, school closure, company closure, personal constraint; date range, jurisdiction, source and verification metadata.
- **TravelPreference:** interests, pace, accommodation/transport preferences, exclusions and budget tendencies.
- **VisitedPlace / WishlistPlace:** travel history and intent.
- **Opportunity:** candidate date interval, included travellers, leave usage per adult, estimates, scoring breakdown and source references.
- **OptimizationRun:** mode, constraints, selected opportunity IDs, objective score and explanation.
- **Trip:** saved plan with dates, participants, status and budget.
- **TripDay / Stop / TravelLeg:** ordered itinerary elements; legs support different transport modes and country boundaries.
- **ResearchResult:** provider, query, result URL, retrieved time, price currency, conditions and expiry.
- **EmissionEstimate:** method, factors, scope, units, assumptions and result.
- **BookingReference:** external URL, user-entered status, cancellation deadline and notes.
- **Payment:** payment provider reference, amount, currency and entitlement.

Use UUID primary keys, UTC timestamps for instants, date-only fields for local travel dates, ISO country codes and explicit currency codes. Avoid storing derived balances as authoritative data; calculate them from allowance and leave records.

## 5. Calendar and leave calculations

Calendar dates are local dates in the household's configured timezone. Do not convert date-only holidays to UTC instants.

A jurisdiction calendar adapter returns normalized events with:
- jurisdiction and region code;
- event type;
- start and end local dates;
- official/source URL;
- retrieved/verified timestamps;
- coverage status and confidence.

School holiday coverage is a known data challenge. Start with validated region coverage and clearly disclose unsupported regions. Provide manual overrides. Do not silently infer school holidays from a neighbouring state.

Leave usage is calculated per adult against that adult's work pattern and approved holidays. Weekends, public holidays, non-working days and existing leave must be handled explicitly. Part-time schedules and shift work should be modelled rather than assumed away.

## 6. Annual opportunity optimizer

Treat optimization as a constrained selection problem, not an LLM prompt.

For candidate opportunity i, define binary decision variable x_i. A first version can maximize a weighted score while enforcing:
- no incompatible date overlaps for the same traveller;
- leave usage per adult does not exceed their allowance;
- total planned cost does not exceed household annual budget (unless user explicitly allows over-budget options);
- minimum/maximum trip count and duration preferences where configured.

The three modes change objective weights:
- **Maximum time off:** maximize calendar days away relative to leave used.
- **Budget conscious:** prioritize estimated cost and cost per travel day.
- **Balanced:** combine time efficiency, budget fit, preference match and travel friction.

For MVP, use a deterministic TypeScript solver suitable for a bounded candidate set (enumeration/branch-and-bound or a vetted solver package after benchmarking). Persist input constraints and score breakdown so a result can be reproduced. Add property-based tests for overlap and allowance invariants. An LLM may explain a result but must not alter solver outputs.

## 7. AI advisor

Use a server-side orchestration layer with:
- validated input schema;
- explicit, read-only research tools initially;
- structured response schema for recommendation, rationale, assumptions, citations and confidence;
- token and request budgets;
- caching for repeat research;
- refusal to invent prices, opening hours, holiday dates or availability;
- user confirmation before any write action.

Keep tool calls narrow. Calendar calculations, leave balances, optimizer outputs and emissions arithmetic are service results, not free-form model calculations.

## 8. Trip planning and mapping

Represent an itinerary as ordered days, stops and travel legs. A stop may be a city, attraction, accommodation or user-defined point. A leg records origin, destination, mode, distance/duration when sourced, and source timestamp.

The UI should provide:
- map-first overview with numbered stops and route;
- day-by-day itinerary list;
- reorder/add/remove interactions;
- accommodation and activity cards;
- transport alternatives for individual legs;
- budget and emissions summaries.

Map provider selection is pending. Evaluate Google Maps Platform against Mapbox and OpenStreetMap-based options for coverage, routing quality, licensing, pricing and attribution before committing.

## 9. Travel research provider strategy

Provider integrations are intentionally not selected in this first technical baseline. Research and validate commercial terms, supported markets, affiliate rules, caching and display requirements before implementation.

Keep separate adapters for flights, rail, accommodation, car rental, attractions/events and restaurants. A provider result must retain its source URL and retrieval time. If no reliable API is available, a clearly labelled web-research result may be used for a shortlist, never represented as guaranteed inventory.

## 10. Sustainability

Calculate emissions using versioned, documented emission factors. Record:
- transport mode and distance basis;
- vehicle/occupancy assumptions;
- factor source, year and unit;
- passenger count and allocation method;
- result in kg CO2e and per-person kg CO2e.

Comparisons are only shown when scopes and assumptions are sufficiently comparable. Factor selection and methodology require a separate research decision before production claims.

## 11. Security and GDPR

- Enable RLS on all household-owned tables.
- Every server operation checks authenticated user membership in the target household.
- Keep service-role and provider secrets server-only.
- Validate all external and user input at boundaries.
- Add audit events for important plan changes and payment entitlements.
- Support account/household export and deletion workflows.
- Minimize child data; consider age bands rather than exact birth dates unless exact dates are required for a user-selected calculation.
- Define retention and subprocessors before public launch.

## 12. Payments

The initial commercial model is €10 per additional detailed trip after the first free trip. Stripe is a candidate, not yet integrated. Use hosted checkout and verified webhooks; never trust a client-side success redirect as proof of payment. Entitlements are recorded server-side and idempotently.

## 13. Deployment and environments

- GitHub main branch is the production source.
- Vercel preview deployments for pull requests/branches; production deploy on main after checks.
- Separate Supabase projects for development and production.
- Environment variables configured in Vercel; no secrets committed to Git.
- CI checks: install, lint, typecheck, unit tests, production build.
- Start in a European Vercel region after confirming data residency and latency requirements; verify current plan and region constraints.

## 14. Decisions still required

1. Supabase project/region and Google OAuth configuration.
2. Holiday data source per country and regional coverage.
3. Maps/routing provider.
4. Travel research/affiliate providers by category.
5. Emissions methodology and factors.
6. Payment provider and tax treatment for the €10 digital service.
7. Exact optimizer implementation after candidate-volume and constraint tests.
