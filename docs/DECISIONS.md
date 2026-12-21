# Architecture & Product Decision Log

Decisions are append-only: supersede, don't rewrite history.

## ADR-001 — Next.js on Vercel

**Status:** Accepted (2026-12-21)
Use Next.js App Router with TypeScript and deploy on Vercel. One application
surface for server-rendered pages, server-side integrations and interactive
trip-planning UI.

## ADR-002 — Supabase instead of Prisma

**Status:** Accepted (2026-12-21)
The complete PRD v1.0 supplied by Marco originally proposed PostgreSQL +
Prisma ORM. The implementation instead uses **Supabase** (Postgres + Auth +
row-level security), and that choice is confirmed:

- Google SSO, session handling and RLS come with the platform; household
  isolation is enforced in the database, not only in application code.
- Migrations 0001–0012 already implement the schema, RLS policies, atomic
  save RPCs and the entitlement gate; switching to Prisma would discard
  verified work and reintroduce an auth/authorization layer to build.
- Prisma could still be added later as a typed query layer over the same
  Postgres database, but it is not needed for the MVP and must never bypass
  RLS with a privileged connection from user-facing code.
- Service-role credentials stay server-only (webhooks, admin, deletion).

## ADR-003 — Deterministic optimization

**Status:** Accepted
Calendar calculations, leave usage and annual plan optimization are
deterministic and testable. AI may explain results but is never the source
of truth for constraints or arithmetic. If the optimizer search is truncated
(node budget), the result is labelled "best found", not "optimal".

## ADR-004 — AI advisory, not autonomous booking

**Status:** Accepted
The AI Travel Advisor can research, compare and recommend with traceable
sources. It cannot book, pay, or make irreversible changes; every mutation
needs an explicit user action and confirmation. It must never present
unverified dates, prices, opening times or availability as facts.

## ADR-005 — External booking links first; no autonomous booking

**Status:** Accepted
Travel research produces shortlists and external booking links
(`research_shortlists`, `booking_references`). In-app booking is deferred
until partner APIs and commercial agreements are validated. Roamly never
books travel autonomously; the only payment Roamly itself takes is the €10
detailed-trip fee via Stripe.

## ADR-006 — Provider adapters

**Status:** Accepted
Calendar, map, routing, travel research, emissions, AI and payment
integrations are isolated behind server-side adapters, configured purely by
environment variables (see `.env.example` and `docs/SETUP_CHECKLIST.md`).
No provider secret ever reaches the browser.

## ADR-007 — Estimates are labelled, never disguised as quotes

**Status:** Accepted
Annual-plan costs are rough planning estimates (rounded, `cost_confidence =
'rough'`) and are visually and structurally separate from researched prices.
A price may only be shown as observed/provider data when it carries provider,
retrieval timestamp, currency, party composition and conditions
(`booking_references.observed_price_eur` + `price_observed_at` +
`price_source`). CO₂e figures are indicative estimates with method version,
factor source/year and assumptions (`carbon_estimates`).

## ADR-008 — Local-first fallback without credentials

**Status:** Accepted
The app must run usefully with no external credentials: local/demo data and
browser local storage, with integrations activating only when configured.
Fallbacks must be visible to the user (demo data labelled as demo, a failed
cloud save never silently presented as saved, unsupported calendar regions
disclosed instead of substituted with a neighbouring region's holidays).

## ADR-009 — Entitlement gate enforced in the database

**Status:** Accepted (2026-12-21)
First detailed trip free, €10 per additional detailed trip. Enforcement is a
database trigger (`enforce_detailed_trip_entitlement`, migration 0011) plus
`trip_entitlements`, so direct API inserts cannot bypass payment. Stripe
webhooks (verified signature, €10.00 EUR re-checked in
`record_stripe_payment`, service-role only) are the only way a paid
entitlement is granted; a browser success redirect grants nothing. Deleting
a detailed trip does not mint a new free trip.

## ADR-010 — Invitation/share tokens are hash-only, fragment-only

**Status:** Accepted (2026-12-21)
Household invitations and trip shares store only the SHA-256 hash of the
token (CHECK-enforced 64-char hex), expire, are single-use, and are bound to
the invited email when one is given. Plaintext tokens travel only in the URL
fragment (`/invite#token=…`), never in query strings, logs or `next=`
parameters. Membership rows can be created only by the bootstrap/invitation
RPCs — there is no direct INSERT policy — and the last household owner
cannot be demoted or removed. Hashing uses core PostgreSQL `sha256()` so it
does not depend on which schema `pgcrypto` lives in on Supabase.

## ADR-011 — Visual direction: images as inspiration, layout chosen for usability

**Status:** Accepted (2026-12-21, Marco's update)
Marco supplied three ChatGPT-generated reference images and said they looked
good as inspiration, but the layout is **not binding**: we have freedom to
choose a better layout for usability, coherence and accessibility.

What we take from the images:

- **Image 3** (four-panel Roamly mockup, "Plan smarter. Travel happier."):
  the closest to the PRD — editorial feel, large photography, sky/deep blue
  + warm orange + green palette on light neutral backgrounds, My Year /
  Trip Planner / My Trips structure, annual totals (travel days, leave days,
  estimated cost, CO₂) and day-list + map trip view. Its numbers are
  illustrative and internally inconsistent, so they are not a calculation
  spec.
- **Image 1** (pastel dashboard): inspiration for the My Trips "home" —
  upcoming-trip card, visited/planned countries map, personal statistics.
  Not adopted literally: solo-traveller framing, dollar pricing and
  pastel/glassmorphism palette diverge from the family-first PRD.
- **Image 2** (interest categories on black): the pattern of photographic
  category cards (beach, nature, city, road trip) for Travel Profile
  onboarding/interests — reworked into the light theme and a single language
  at a time (the image mixes EN titles with IT subtitles).

Layout chosen by the coordinator:

- Light editorial theme (blue/orange/green), large photographic cards with a
  **gradient fallback** when no photo is available, so no screen depends on
  external imagery to look finished.
- Primary navigation: **My Year · Trip Planner · My Trips · Discovery ·
  Advisor**, matching the PRD modules rather than the mockups' nav.
- One source of truth per number: every screen reads the same planner/trip
  domain model (the audit found a divergent hard-coded home planner; that
  class of duplication is a design bug, not a variant).
- Accessibility is a layout constraint, not polish: visible keyboard focus,
  ≥4.5:1 text contrast, labelled controls, no essential information in
  tiny/low-contrast text, mobile-friendly targets.

Why: the images set mood and palette well but were not designed against the
real data model, family availability, i18n (EN/IT/DE), or accessibility
requirements. Treating them as inspiration keeps the identity Marco liked
while letting the layout serve the actual workflows.

## ADR-012 — Tagline and scope baseline

**Status:** Accepted (2026-12-21)
Tagline: **"Plan smarter. Travel happier."** (from Marco's complete PRD,
replacing the README's earlier line). Scope baseline is the complete PRD
v1.0 Marco supplied on 2026-12-21, implemented in full as code/schema, with
external services activated later via credentials — see `docs/PRD.md` §17
for the decisions recorded against the original text and
`docs/PROJECT_STATUS.md` for what is live vs. merely implemented.
