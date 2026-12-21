# Roamly — Product Requirements Document

**Tagline:** Plan smarter. Travel happier.
**Version:** 1.0 (complete)
**Provenance:** this is the complete PRD v1.0 supplied by Marco on
2026-12-21, brought into the repository and structured into 17 sections.
Where implementation decisions supersede the original text (notably Supabase
instead of Prisma, and the visual-layout freedom Marco granted), the change
is recorded in §17 and `docs/DECISIONS.md` rather than silently edited.
Implementation status lives in `docs/PROJECT_STATUS.md`; this document is
the requirement baseline, not a claim that everything is live.

## 1. Vision

Roamly is a family-first annual vacation-planning platform. Instead of
planning one holiday at a time, a household plans its **whole year of time
off**: real availability (leave per adult, public holidays, school holidays,
company closures), budget and preferences go in; a coherent, explained set
of trips comes out; chosen trips become detailed, visual itineraries with
research and booking links.

Roamly should feel like a joyful travel companion, not a spreadsheet — while
never hiding the arithmetic. Principles:

- The human stays in control: AI advises and explains; it never books, pays
  or decides alone.
- Calendar/leave/optimization maths is deterministic and testable.
- Verified data, provider data, estimates and AI suggestions are always
  distinguishable, with source and freshness.
- No invented prices, dates, opening times or availability.
- Sustainability informs; it does not punish or block.

## 2. Audience and personas

Priority order:

1. **Families with children (primary).** Two working adults with different
   leave allowances and work patterns, children bound to school calendars.
   Pain: leave days wasted, school-holiday price spikes discovered late,
   planning scattered across chats and spreadsheets.
2. **Couples without children.** Flexible dates, want to maximise long
   weekends and shoulder-season value.
3. **Solo travellers.** Maximise time away per leave day; discovery-led.

A household can contain multiple adults and children. Adults have independent
availability; a trip may include only some members while others work or stay
home. Children do not need accounts.

## 3. Markets

Initial markets: **Germany, Italy, Austria, Switzerland, Netherlands.**
Location hierarchy: country → region/state → city (home/departure), with
municipality-level holidays where reliable data exists. Calendar coverage is
rolled out per jurisdiction with explicit coverage disclosure: an unsupported
region is shown as unsupported, never silently filled with a neighbour's
holidays. Currency is EUR for the initial markets (CHF handling for
Switzerland is an open decision, §16).

## 4. Core modules

### 4.1 My Year
Annual calendar combining national/regional/local public holidays, official
school-holiday periods per child (school type + region), company closures,
manual constraints, each adult's leave allowance/planned leave/remaining
balance, and a household view of who is available on each date.

### 4.2 Travel Profile
Household members and availability; children's school context (minimum data
needed); interests and avoid-lists; visited destinations and travel history;
wishlist; annual intentions (e.g. summer beach, mountains, city break);
preferred transport/accommodation, max driving time/distance per day, pace,
comfort, climate, travelling with/without children; household and per-trip
budgets.

### 4.3 Vacation Opportunities
Candidate date windows generated from weekends, public holidays, school
closures, company closures and leave allowance. Each shows calendar days
away, leave days used **per adult**, school days affected, estimated budget
(labelled estimate, rounded) and estimated CO₂e. Alternative destinations
are proposed proactively, considering seasonality, crowding, cost, connections
and profile fit. Children are never counted as travelling on school days
without that conflict being explicit.

### 4.4 Annual Optimizer
Three modes — **Maximum time off**, **Budget conscious**, **Balanced** —
proposing a compatible set of trips under per-adult leave, household budget
and date-conflict constraints, with explained trade-offs. The user accepts,
rejects or saves each opportunity and may edit dates/destination. If search
is truncated for performance, the plan is labelled "best found", not optimal.

### 4.5 AI Travel Advisor
Conversational help to understand options and trade-offs, explain why an
opportunity/destination is suggested, and research/summarise options with
traceable sources. Never autonomously books, pays or makes irreversible
changes; never presents unverified facts as verified; calendar maths comes
from the deterministic engine, not the model.

### 4.6 Trip Planner
Single-destination holidays and multi-stop road trips, multiple countries,
mixed transport. Visual map and destination photography are primary; a
day-by-day list/grid is the companion. Each day can hold stops, travel legs,
accommodation, activities and notes; days/stops can be added, removed,
reordered and edited. Distance, travel time, budget and transport
alternatives are shown where data exists, with provenance.

### 4.7 Research & Booking Assistance
Research, shortlist and link out to external providers: flights, trains,
car/campervan rental, accommodation, museums, zoos, safaris, concerts,
festivals, restaurants and local events where reliable sources exist.
Observed prices are stored with provider, timestamp, currency, party and
cancellation conditions; booking references and cancellation deadlines
entered by the user are tracked. Direct in-app booking is a later phase
requiring partner agreements (§13). Roamly itself never books autonomously.

### 4.8 Sustainability & Discovery
Trip and per-person CO₂e estimates with method, factor source/year and
assumptions; car/train/plane comparison where comparable. Discovery
proactively surfaces alternative destinations and less crowded periods/places
with reasons and evidence; low popularity alone is not suitability.

### 4.9 My Trips
Chosen trips with itinerary, travellers, transport, accommodation, activities,
planned vs actual budget items, research shortlists, booking references,
cancellation deadlines, sharing/collaboration and personal statistics
(travel days, countries, planned vs taken trips).

## 5. Account and family model

- Google SSO sign-in (Supabase Auth).
- A household is created by its first owner; other adults join only via
  expiring, single-use, email-bound invitations (hash-only tokens).
- Roles: owner (household administration, invitations, children/profile,
  sharing, deletion) and adult member (collaborate on plans/trips, own leave
  settings). The last owner cannot be removed or demoted.
- Trips can be shared with people outside the household as viewer/editor via
  expiring hash-only links.
- GDPR export and account deletion are first-class flows (§11).

## 6. Languages

English (default), Italian and German, fully localised UI (one language at a
time, including dates/numbers), household/user language preference persisted.

## 7. Business model

- Annual planner and vacation-opportunity selection: **free**.
- First detailed trip: **free**.
- Each additional detailed trip: **€10**, pay per trip via Stripe.
- No mandatory subscription in the initial model.
- Future booking commissions may supplement revenue but must never bias
  recommendations, and must be disclosed.
- The entitlement gate is enforced server-side/in the database; payment is
  proven by verified Stripe webhook, never by a browser redirect.

## 8. Architecture

- Next.js App Router + React + TypeScript + Tailwind CSS on Vercel; GitHub
  source control; CI: install from lockfile, lint, typecheck, tests, build.
- **Supabase** Postgres/Auth/Storage with row-level security on every
  household-owned table. *Decision:* the original PRD proposed Prisma; the
  implemented and confirmed choice is Supabase (Google SSO + RLS + RPCs),
  recorded in `docs/DECISIONS.md` ADR-002.
- Deterministic domain engine (calendars, opportunities, optimizer,
  emissions) as tested TypeScript, independent of any LLM.
- Server-side adapters for AI, maps/geocoding/routing, travel research,
  calendar data and payments; configured by environment variables only;
  secrets never reach the browser. The app runs in local/demo mode with no
  credentials, with fallbacks clearly labelled.
- Atomic persistence via database RPCs (`save_trip_atomic`,
  `save_annual_plan`, `accept_opportunity_as_trip`).

## 9. Core entities

Household, HouseholdMember (owner/adult), Child (school context),
AdultLeaveSettings, CompanyClosure, ManualConstraint, TravelProfile,
AnnualPlan, PlanOpportunity (candidate/accepted/rejected/saved, edited dates,
chosen destination), Trip (travellers snapshot + detailed flag), TripStop,
TransportLeg, Accommodation, TripActivity, TripTraveller, TripBudgetItem
(planned vs actual), ResearchShortlist, BookingReference (provider, URL,
observed price + timestamp/source, status, cancellation deadline),
CarbonEstimate, TripShare, Payment (Stripe session/payment-intent),
TripEntitlement (free first / paid / credit), AiConversation, AiMessage,
Consent, AuditLog, HouseholdInvitation. Schema: `supabase/migrations/`
0001–0012; see `docs/SUPABASE_SETUP.md`.

## 10. UX and visual direction

- Editorial, photographic, light theme: deep blue, sky blue, warm orange and
  green on warm neutral backgrounds. Photographic cards with gradient
  fallbacks so no screen depends on external imagery.
- Primary navigation: My Year · Trip Planner · My Trips · Discovery ·
  Advisor.
- Reference images supplied by Marco are inspiration, not a binding layout
  (his explicit update, 2026-12-21): the layout is chosen for usability,
  coherence and accessibility — see ADR-011. Mockup numbers are illustrative,
  never a calculation spec.
- Clear visual distinction between verified data, provider data, estimates
  and AI suggestions. One source of truth per number across screens.
- Mobile-friendly, accessible (visible focus, ≥4.5:1 contrast, labelled
  controls), usable by multiple household members.

## 11. Security and privacy

- GDPR by design: data minimisation (especially children — no child
  accounts, minimum school data), purpose limitation, export
  (`export_household_data`) and erasure (`delete_account_data` + auth-user
  deletion via service role), consent records, audit log.
- RLS on every household table with per-command policies; membership only
  via bootstrap/invitation RPCs; hash-only expiring tokens in URL fragments;
  last-owner protection.
- Service-role and provider secrets server-only; input validation at every
  server boundary; authenticated, rate-limited provider endpoints (e.g.
  geocoding); no open redirects after OAuth.
- Payment data never touches Roamly servers (Stripe-hosted checkout);
  webhook signature verification; entitlements granted idempotently.
- Subprocessors, retention and data-residency (EU) documented before launch.

## 12. MVP scope (22 points)

1. Google SSO sign-in and household creation.
2. Household members with owner/adult roles and email invitations.
3. Children with school type/region context.
4. Home location (country/region/city) and timezone.
5. Per-adult leave allowance, work pattern and unavailable dates.
6. Public-holiday data for supported jurisdictions, with coverage disclosure.
7. Official school-holiday data for supported regions, with provenance.
8. Company closures and manual constraints.
9. Travel Profile (interests, history, wishlist, avoid, transport, driving
   limits, accommodation, pace, climate, with/without children, intentions,
   budgets).
10. My Year annual calendar with per-adult availability.
11. Vacation-opportunity generation with per-adult leave and school impact.
12. Three-mode annual optimizer with explained trade-offs.
13. Accept/reject/save opportunities; edit dates and chosen destination.
14. AI Travel Advisor (advisory only, sourced, no autonomous actions).
15. Trip Planner: multi-stop, map, day-by-day itinerary, travellers.
16. Research shortlists and external booking links with observed-price
    provenance; booking references and cancellation deadlines.
17. CO₂e estimates per trip/person with method and assumptions.
18. Discovery: alternative destinations/periods with reasons.
19. My Trips: planned vs actual budget, statuses, sharing, statistics.
20. Payments: first detailed trip free, €10 per additional detailed trip
    (Stripe), database-enforced entitlement gate.
21. Full EN/IT/DE localisation.
22. GDPR export/deletion, consents, audit log; production deployment on
    Vercel with Supabase live and CI green.

## 13. Roadmap

- **Phase 2:** broader calendar coverage (all five markets, local holidays),
  real travel-price providers behind adapters (dated offers), richer
  Discovery (crowding/seasonality data), notifications (cancellation
  deadlines, price changes), calendar export/sync, collaborative editing
  polish, statistics depth.
- **Phase 3:** in-app booking via partner APIs and commissions (disclosed,
  non-biasing), native apps if demand warrants, additional markets/languages,
  optional subscription tier only if it does not gate the core planner.
- Explicitly out of scope until then: autonomous booking/payment to travel
  suppliers, social feed, guaranteed coverage of every school district.

## 14. Acceptance criteria (19)

1. A user signs in with Google and creates a household as owner.
2. The owner invites another adult by email; the invite is expiring,
   single-use and only acceptable by the invited email.
3. Adults configure independent leave allowances and work patterns.
4. Children are configured with school region/type; supported school
   holidays appear with source/freshness, unsupported regions are disclosed.
5. Public holidays for the home jurisdiction appear; company closures and
   manual constraints can be added.
6. The Travel Profile can be completed and influences recommendations.
7. My Year shows who is available on each date.
8. Opportunities show calendar days, leave per adult, school days affected,
   labelled cost estimate and CO₂e.
9. No opportunity silently includes a child on a school day.
10. The three optimizer modes produce visibly different, explained plans
    within leave/budget constraints (or an explicit "best found" label).
11. Accepting an opportunity creates a detailed trip with its dates,
    destination and travellers; rejecting/saving persists.
12. The Trip Planner supports multi-stop editing, map, day-by-day itinerary
    and travellers that survive reload.
13. Research links/shortlists open external providers; observed prices carry
    provider and timestamp; estimates are never shown as quotes.
14. Booking references store status and cancellation deadline; actual
    budget items can be recorded against planned.
15. The AI Advisor answers with sources, explains trade-offs, and cannot
    book, pay or mutate plans without explicit user confirmation.
16. The first detailed trip is free; creating a second detailed trip without
    entitlement is blocked server-side with a €10 payment path; after a
    verified Stripe payment (test mode) exactly one more detailed trip is
    unlocked.
17. UI is fully usable in EN, IT and DE.
18. A household member cannot read or modify another household's data
    (verified with two unrelated households on live Supabase).
19. The user can export household data and delete their account; the app is
    deployed on Vercel with CI (lint/typecheck/test/build) green.

## 15. Milestones 1–6

1. **Stabilisation:** one planner truth (no divergent home planner),
   lockfile + lint in CI, security fixes (invite tokens, geocode auth,
   RLS per-command policies), docs aligned with code.
2. **Core planner reliability:** opportunity/optimizer semantics (school
   constraints, differentiated modes, performance), calendar coverage and
   explicit unsupported handling, atomic persistence.
3. **Accounts & collaboration:** Supabase live, Google OAuth, invitations,
   sharing, permission matrix verified with two households.
4. **Trip depth:** Trip Planner completeness, research/booking references,
   budget actuals, CO₂e, Discovery, My Trips statistics, i18n complete.
5. **Advisor & payments:** AI Travel Advisor with sourced research; Stripe
   €10 entitlement flow end-to-end in test mode, then live.
6. **Production launch:** privacy/security review, subprocessors/retention,
   monitoring, support flows, Vercel production + Supabase production,
   acceptance criteria §14 verified.

## 16. Open decisions

- Calendar data source/licensing per country and region; local-holiday depth.
- Maps/routing production provider (OSM/OSRM demo is not production-grade)
  and Mapbox permanent-geocoding terms.
- Travel research providers per category and affiliate/partner terms;
  whether Duffel-style flight APIs fit the no-autonomous-booking model.
- AI provider/model, cost guardrails and data-processing terms.
- Emissions factor dataset, versioning and review cadence.
- Stripe tax treatment (VAT) for the €10 digital service; refund policy for
  entitlements (including deleted trips and household dissolution).
- CHF pricing/currency display for Switzerland.
- Shared Trips/statistics depth beyond §4.9; retention periods; support model.

## 17. Recorded decisions against the original PRD text

- **Supabase, not Prisma** (ADR-002): schema/auth/RLS already implemented as
  migrations 0001–0012.
- **Tagline** "Plan smarter. Travel happier." adopted (ADR-012).
- **Visual layout freedom** (ADR-011): Marco's three images are inspiration;
  layout chosen for usability/coherence/accessibility.
- **MVP means the full §12 scope** implemented as code/schema first, with
  external services (Supabase live, Google OAuth deployment, AI provider,
  travel providers, Stripe live, Mapbox) activated afterwards via
  credentials — see `docs/SETUP_CHECKLIST.md`. Implemented ≠ live; status is
  tracked honestly in `docs/PROJECT_STATUS.md`.
- **No autonomous booking** and **labelled estimates** are non-negotiable
  even where provider APIs could book or quote (ADR-004/005/007).
