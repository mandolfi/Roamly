# Roamly — Complete Project Handover

> **Status update (2026-12-21) — read this first.** Marco supplied the
> complete PRD v1.0 (tagline "Plan smarter. Travel happier.") and ordered the
> full scope implemented (not only the MVP slice), with external services
> activated later via credentials and no deployment until the end. Current
> truth: `docs/PROJECT_STATUS.md` (implemented vs live), `docs/PRD.md`
> (17-section requirement baseline), `docs/DECISIONS.md` (incl. Supabase
> instead of Prisma, ADR-002; reference images are inspiration only, layout
> chosen for usability/accessibility, ADR-011), `docs/SETUP_CHECKLIST.md`
> (credentials Marco still needs to provision). Schema is now migrations
> 0001–0012 (entitlements/€10 gate, AI conversations, consents, audit log,
> GDPR RPCs, atomic saves); CI runs lint/typecheck/test/build on Node 20/22
> with `npm ci`. Nothing external is live yet: no Supabase project, Google
> OAuth deployment, AI provider, travel price API or Stripe is connected.
> The historical handover below is preserved unchanged for context; where it
> conflicts with the documents above, they win.

**Purpose:** single handover document for continuing Roamly development with another coding agent (Claude).  
**Prepared:** 20 December 2026  
**Repository:** https://github.com/mandolfi/Roamly  
**Working branch:** `feature/annual-planner-mvp`  
**Latest inspected commit before this document:** `bd7f95c72dc47040a29dc6b23dcf4ca806ccadb5`  
**Pull request:** [#1 — Implement the first working annual planner vertical slice](https://github.com/mandolfi/Roamly/pull/1) (open, not merged when this document was prepared).

> This is a handover, not a claim that the product is complete. It deliberately distinguishes agreed requirements, code that exists, partial implementations, external setup still missing, and future work. Inspect the repository and run the test suite before relying on any statement below.

---

## 1. Executive summary

Roamly is a family-first annual vacation planning and trip-planning product. Its differentiator is to help a household plan **the whole year of time off**, not merely book one holiday: combine each adult's leave allowance and work pattern, children's official school holidays, public holidays, company closures, budget and travel preferences; identify useful windows; optimize a compatible set of trips; and turn chosen opportunities into detailed itineraries.

The product is intended to feel like a joyful travel companion rather than a spreadsheet. Families with children are the primary audience, followed by couples and solo travellers.

The repository already contains a meaningful early vertical slice:
- Next.js application shell and pages for annual planning, household profile, travel profile, account/invitations and trip planning.
- Deterministic annual-opportunity and optimizer domain logic with tests.
- Seed destination recommendation logic.
- Family/household data model and Supabase migrations/RLS foundations.
- Trip itinerary, transport/accommodation/activity data structures and persistence actions.
- Leaflet/OpenStreetMap map, OSRM driving-route preview and Mapbox geocoding adapter.
- Indicative transport emissions calculation.
- External research links for transport, accommodation and activities.
- English/Italian/German initial language dictionaries.
- GitHub Actions CI for typecheck, tests and Next.js build.

**It is not a complete or production-ready app.** In particular, there is no configured live Supabase project, no working Google OAuth deployment configuration, no connected AI advisor, no travel inventory/price API, no production-grade routing service, no payments, no complete calendar coverage for the five launch markets, and no production security/privacy review. Some current pages use browser local storage as a fallback. The annual plan's price model is a rough placeholder, not a destination quote.

### Current GitHub state
- Repository: `mandolfi/Roamly` (public at time of writing).
- Branch: `feature/annual-planner-mvp`.
- Last inspected branch head: `bd7f95c`.
- CI for that commit: **completed successfully** (GitHub Actions run 50686576754, “Roamly CI”).
- PR #1: open and not merged at handover time.
- Do not assume the deployed Vercel URL reflects the current branch.

---

## 2. Product vision and principles

### 2.1 Vision

“Plan more time away. Spend leave days wisely. Travel better.”

Roamly should:
1. Understand the household's real availability across the year.
2. Find vacation windows with high calendar-day value and low leave-day cost.
3. Propose a coherent annual set of trips within leave and budget constraints.
4. Explain the trade-offs between destinations, timing, budget, comfort, travel friction and sustainability.
5. Turn selected opportunities into flexible, visual, detailed itineraries.
6. Help research real travel options and eventually support booking through partners.

### 2.2 Non-negotiable product principles

- **Human remains in control.** AI advises, explains and researches; it does not book, pay or make irreversible decisions.
- **Deterministic calculations.** Calendar rules, leave-day calculations, budgets and optimization constraints must be implemented in testable code, not delegated to an LLM.
- **Evidence and transparency.** Distinguish official/verified data, provider-returned offers, estimates, editorial tags and AI suggestions. Show source and freshness when relevant.
- **Family is not a single availability profile.** Each adult has independent leave and working days. Not every trip must include every household member.
- **No invented travel facts.** Do not fabricate prices, availability, opening hours, holiday dates, transport times or provider coverage.
- **Sustainability is informative, not punitive.** Compare options and explain assumptions; do not shame or block the user.
- **Provider-neutral architecture.** Calendar, maps, routing, travel research, emissions and payments should be behind replaceable adapters.
- **Privacy by design.** Household and child data require strict access control and minimization.

---

## 3. Agreed product requirements

These are requirements gathered from the product discussions. They are not necessarily implemented.

### 3.1 Target users and household model

Priority order:
1. Families with children.
2. Couples.
3. Solo travellers.

A household can contain multiple adults and children. Adults can:
- Have separate annual leave allowances.
- Have different working weekdays and availability.
- Work while other household members travel.
- Join only selected trips.

Children:
- Have date of birth or age information.
- Have school type/system and school jurisdiction (country + region/state; local school-specific calendar may be needed later).
- Do not need independent user accounts.

A family account must support collaboration and shared planning by multiple adults. Owner/admin permissions and invited-member permissions need to be explicit.

### 3.2 Geography and launch markets

Initial countries:
- Germany
- Italy
- Austria
- Switzerland
- Netherlands

Location hierarchy should support:
- Country
- Region / federal state
- City (especially home/departure city)
- Eventually municipality/local jurisdiction where local holidays matter.

The user's home location is needed for calendar jurisdiction, departure assumptions, routing and travel research.

### 3.3 Calendar and availability

The annual calendar must combine:
- National public holidays.
- Regional/federal-state public holidays.
- Local public holidays when relevant and reliable.
- Official school holidays for each child's school type and region.
- Company-wide closure periods.
- Manually entered family constraints and unavailable dates.
- Each adult's working pattern and annual leave allowance.
- Already planned leave and remaining leave balance.

Calendar data must identify jurisdiction, source URL, date range, retrieval/verification date and coverage status. Unsupported jurisdictions must be shown as unsupported, not silently approximated with another region's data.

School closure dates do not automatically mean adults have time off. The optimizer must calculate each adult's leave separately.

### 3.4 Annual planning / My Year

The annual planner should:
- Present a year view with school holidays, public holidays, company closures, leave and trips.
- Identify possible travel windows created by weekends, holidays and school closures.
- Show for every opportunity: start/end date, total calendar days, workdays/leave days used per adult, school days affected, included travellers, indicative budget, destination suggestions and CO₂e estimate where possible.
- Allow users to select, reject, edit or save opportunities.
- Keep the user in control of final decisions.

The initial annual cost estimate may be rounded to approximately €100, but it must be visibly labelled as a rough estimate and not confused with live prices.

### 3.5 Annual optimizer

Three user-selectable modes:
1. **Maximum time off** — maximize calendar days away relative to leave consumed.
2. **Budget conscious** — prioritize cost discipline and value.
3. **Balanced** — balance time efficiency, budget, preference fit and travel friction.

The optimizer should propose a compatible set of opportunities while respecting:
- Each adult's remaining leave allowance independently.
- Trip date overlap/conflicts for the travellers involved.
- Household annual budget.
- Per-trip budget where configured.
- Family/school constraints and travel preferences.
- Any min/max trip count or duration preferences eventually added.

It must explain why a set was chosen and show what is sacrificed by each mode. A user must be able to override recommendations.

### 3.6 Travel profile and preferences

Build a household travel profile from:
- Previously visited destinations/countries.
- Wishlist destinations.
- Preferred trip styles (e.g. beach, mountains, agriturismo, city, nature, road trip).
- Preferred transport modes.
- Preferred accommodation types.
- Preferred travel pace.
- Comfort level / budget tendencies.
- Annual intentions, e.g. “summer beach resort”, “mountains/agriturismo”, “one city break”.
- Free-form notes and constraints.

Ask what the household has already visited and what it wants to do in the coming year. Use the profile to rank opportunities and destinations. Do not repeatedly recommend places already visited unless there is a good reason.

### 3.7 Destination discovery and alternatives

Roamly should proactively propose alternatives, especially destinations or periods that may avoid overcrowding. Consider:
- Seasonality and climate suitability.
- Tourism intensity/crowding (only with a real source and methodology).
- Cost ranges.
- Travel connections and journey time.
- Family preferences, children and pace.
- Visited and wishlist places.
- Sustainability.

Explain why each alternative is suggested. A low-crowd destination is not automatically a good destination; suitability matters.

### 3.8 AI Travel Advisor

The advisor should:
- Answer questions about the annual plan and trip options.
- Explain optimizer results and trade-offs.
- Research destinations, transport, stays, activities and local events.
- Summarize evidence and provide links/sources.
- Flag uncertainty, stale data and missing information.
- Suggest edits, but only apply changes after an explicit user action/confirmation.

AI must not become the source of truth for calendar arithmetic, leave calculations, optimization feasibility or emissions arithmetic.

### 3.9 Detailed Trip Planner

Must support:
- Single-destination holidays.
- Multi-stop road trips.
- Multiple countries.
- Mixed transport modes (car, train, plane, ferry, walking/cycling where relevant).
- Day-by-day itinerary.
- Map-first overview with real destination imagery.
- Add/remove/reorder destinations and days.
- Activities, accommodation, notes and travel legs.
- Distance, travel time and transport costs when supported by real data.
- Trip budget and per-person cost.
- CO₂e total and per traveller.
- Save/reopen/edit trips.
- External research and booking links.

The map and photos are primary visual elements; a day grid/list is a companion/summary view, not the only interface.

### 3.10 Travel research and booking

First release model:
- Research, shortlist, compare and link to external booking pages.
- Do not make bookings or take payments for travel inventory.

Research categories include:
- Flights and trains.
- Car rental.
- Accommodation (hotels, apartments/Airbnb-type stays).
- Campervan/caravan.
- Museums, zoos, safaris and family attractions.
- Concerts, festivals and events.
- Restaurants and local activities.

For any provider offer, retain:
- Provider/source.
- Retrieval timestamp.
- Currency and total price.
- Dates and traveller composition.
- Inclusions/exclusions.
- Cancellation/refund terms.
- Outbound URL.
- Expiry/refresh status.

Never display a “live price” badge unless a provider actually returned a dated offer. Never turn a per-person price into a family total unless the price semantics are explicit.

Future possibility: in-app booking via partners/API. This is not part of the initial scope and requires explicit commercial/provider agreements.

### 3.11 Business model

- Annual planner and opportunity selection: free.
- First detailed trip: free.
- Each additional detailed trip: **€10 per trip**, pay as you go.
- No mandatory subscription in the initial model.
- Future affiliate/booking commissions may supplement revenue but must not bias recommendations.

Payment provider not selected. Stripe is only a candidate in existing technical documentation.

### 3.12 Sustainability

For each trip:
- Estimate total kg CO₂e.
- Show per-person emissions.
- Compare car/train/plane where equivalent data exists.
- State distance basis, factors, occupancy, passenger allocation, source/year and exclusions.
- Encourage train options gently when practical.

Comparisons must be like-for-like. Do not imply that a partial estimate includes accommodation, food or activities.

### 3.13 UX, branding and localization

Visual direction:
- Joyful, elegant travel product.
- Large, high-quality travel photography.
- Interactive maps.
- Deep blue, sky blue, warm orange and green, with warm neutral backgrounds.
- Mobile-friendly and accessible.

Languages:
- English default.
- Italian.
- German.

Authentication:
- Google SSO.

---

## 4. What is in the repository now

The following describes the last inspected branch. Verify files and behaviour before extending them.

### 4.1 App and routes

Current visible application routes include:
- `/` — homepage / initial dashboard shell.
- `/year` — annual planner.
- `/trip` — trip planner.
- `/profile` — household/family profile.
- `/travel-profile` — shared household travel preferences.
- `/login` — login UI.
- `/account` — household/account and invitations.
- `/invite` — invitation acceptance flow.
- `/auth/callback` — Supabase auth callback.

This is an early product shell; UX consistency, onboarding and responsive polish remain.

### 4.2 Annual planner domain

Relevant files include:
- `src/domain/planner/types.ts`
- `src/domain/planner/dates.ts`
- `src/domain/planner/opportunities.ts`
- `src/domain/planner/optimizer.ts`
- `src/domain/planner/recommendations.ts`
- `src/domain/planner/calendars/bavaria-2027.ts`
- `src/domain/planner/calendars/bavaria-school-2027.ts`
- `src/domain/planner/calendars/germany-school-2027.ts`
- Corresponding Vitest tests.

Implemented:
- Candidate opportunity generation from configured holiday/school event windows.
- Date and leave-day calculations based on adult work patterns.
- Optimizer with deterministic scoring and constrained selection (branch-and-bound style; inspect implementation for exact limits).
- Three optimization modes.
- Budget constraint.
- Adult leave allowances.
- Candidate selection and local browser persistence in the annual planner UI.
- Curated destination catalogue and preference-aware ranking.
- Initial tests for optimizer and recommendation behaviour.

Known gaps/risks:
- Annual opportunity cost is currently calculated using a crude generic per-person/per-day assumption (around €75 per person/day in the current generator) and rounded up to €100. It is not destination-aware and must not be used to compare destinations as if it were a quote.
- Opportunity model and destination recommendations are not yet integrated into a complete annual strategy engine.
- Optimizer needs stronger property/invariant tests, explanation breakdowns, and real-world validation.
- Ensure overlapping trips are treated correctly when travellers differ; do not impose unnecessary household-wide conflicts if only some members travel.
- Check candidate explosion/performance for full-year/multi-region calendars.
- Validate treatment of part-time workers, holidays falling on non-working days, already planned leave, company closures, shift workers and time zones.
- Annual planner UI still needs a robust flow from profile → opportunity generation → multi-trip optimization → accepted trip(s).

### 4.3 Destination recommendation catalogue

File: `src/domain/planner/recommendations.ts`.

Current seed catalogue has around ten curated destination ideas covering:
- South Tyrol.
- Lake Garda.
- Tuscany.
- Vienna.
- Salzburg / Salzkammergut.
- Swiss Alps.
- Amsterdam / Utrecht.
- Dutch coast.
- Bavarian lakes.
- Berlin.

Signals used by current deterministic ranking include:
- Seasonal suitability (+2).
- Matching trip styles (+3 per match).
- Matching annual intention (+4 per style match).
- Compatible preferred transport (+1).
- Compatible accommodation (+2).
- Matching pace (+1).
- Wishlist destination/country boost (+8).
- Already visited destination/country penalty (-12).

Tests cover wishlist boost, visited downranking, accommodation/pace and intention/style matching.

Limitations:
- This is a small editorial seed, not a live destination database.
- Seasonal tags are not weather forecasts or guarantees.
- No live prices, crowding, connections, weather or availability are fetched.
- Comfort level is stored but not currently used in ranking because comparable price data is absent.
- Suggestions are not yet deeply connected to optimizer budget feasibility.

### 4.4 Family profile and household

Relevant files include:
- `src/domain/family/types.ts`
- `src/app/profile/*`
- `src/app/profile/actions.ts`
- `src/app/account/*`
- `src/app/invite/*`

Implemented foundations:
- Adult/child household model.
- Household home city/country/region.
- Adult annual leave allowance and working weekdays by year.
- Children with date of birth, school system/country/region.
- Add/remove child UI.
- Household annual budget.
- Owner-protected profile editing.
- Invitation flow foundations (token hash, expiry and invited-email checks are described in setup docs; inspect migrations/actions before relying on them).

Gaps:
- Validate all nested input shapes and ranges at server boundaries.
- Complete multi-adult collaboration and test owner/member permission matrix.
- Decide who can edit household profile, trips and travel preferences.
- Add member removal, invitation resend/revoke and account recovery as needed.
- Ensure household selection is unambiguous if a user belongs to multiple households; current calendar settings endpoint selects the first membership.
- Add robust audit trail for important edits.
- Minimize child personal data; exact DOB should be optional if age band suffices.

### 4.5 Travel profile

Relevant files:
- `src/app/travel-profile/page.tsx`
- `src/app/travel-profile/travel-profile-form.tsx`
- `src/app/travel-profile/actions.ts`

Implemented fields include:
- Trip styles.
- Preferred transport.
- Preferred accommodation.
- Travel pace.
- Comfort level.
- Visited destinations.
- Wishlist destinations.
- Annual intentions.
- Notes.

Persisted at household level when Supabase is configured; owner-editable.

Gaps:
- Validate values against canonical enums and lengths.
- Use comfort/budget profile in actual cost and recommendation logic once price data exists.
- Improve UI for multiple annual intentions and seasonal goals.
- Capture explicit exclusions, accessibility needs and child-specific constraints carefully.
- Make the profile explain how each preference affects recommendations.

### 4.6 Calendar data

Implemented data:
- Bavaria 2027 public holiday baseline.
- Bavaria 2027 school holidays.
- Germany-wide 2027 school holiday data for all 16 Länder, added in the latest commit.

The Germany school calendar source is the official KMK 2027 calendar PDF:
https://www.kmk.org/fileadmin/Dateien/bilder/KMK/KMK_Kalender2027_WEB.pdf

Bavaria source used:
https://www.km.bayern.de/termine/ferien-und-feiertage

Important caveats:
- The Germany 2027 entries were manually transcribed and have only limited automated tests. Independently validate every region/date against the official PDF before relying on them.
- API currently supports school events for 2027 and Germany region codes only; unsupported years/countries may return no school events.
- Public holiday coverage is still much narrower than the five launch markets.
- No comprehensive Italy, Austria, Switzerland or Netherlands calendar adapters yet.
- Local holidays and company closures are not fully implemented.
- Calendar coverage must be explicit in the UI, not implied by an empty list.
- Add calendar source metadata, verification timestamp, source URL, jurisdiction and coverage tests for every adapter.
- Add year-by-year data refresh/update process.

### 4.7 Calendar settings API

File: `src/app/api/family/calendar-settings/route.ts`.

Returns authenticated household information, adults, children, leave settings and travel profile for the annual planner. Current implementation should be reviewed for:
- Multiple household membership ambiguity (currently first membership).
- Region-specific school calendar mapping.
- Unsupported year/country behaviour.
- Auth and RLS edge cases.
- Response schema validation and tests.

### 4.8 Trip planner and itinerary

Relevant files include:
- `src/app/trip/page.tsx`
- `src/app/trip/actions.ts`
- `src/domain/trips/*`
- `src/components/trip-route-map.tsx`

Implemented:
- Trip title and date range.
- Seed sample route (Stockholm, Linköping, Malmö, Gothenburg; sample 2027 dates and four travellers).
- Editable/reorderable stops.
- Stop dates and coordinates.
- Accommodation name and cost.
- Activities and costs.
- Transport legs with mode, distance and cost.
- Budget totals and indicative CO₂e.
- Daily itinerary rows/notes/activities.
- Save/load persistence actions when Supabase is configured; local browser storage fallback.
- Itinerary days are stored in JSONB (`itinerary_days`) and stop references are mapped by stop position when persisted/reloaded.
- Coordinates are persisted using migration `0008_trip_stop_coordinates.sql`.

Gaps:
- Ensure the seeded example is only demo content and not confused with a user's trip.
- Better day/stop editing UX: drag-and-drop, add/remove days, split/merge legs, traveller selection per trip.
- Add robust validation for date ordering, leg continuity, currencies and negative/invalid costs.
- Clarify actual vs planned spend and booking status.
- Add booking references, cancellation deadlines and external confirmation details.
- Multi-modal legs need distinct route/time providers; current route map is not a full itinerary engine.
- Add trip-level budget controls, per-person breakdown and category budgets.
- Improve image sourcing and destination/attraction entities.
- Add tests for persistence round-trips and partial/invalid data.

### 4.9 Map, routing and geocoding

Map implementation:
- Leaflet 1.9.4 loaded in browser.
- OpenStreetMap standard raster tiles with attribution.
- Public OSRM demo endpoint for driving route geometry/distance/duration.
- Numbered stops and route in itinerary order.
- Dashed straight-line fallback when routing fails.

Limitations:
- OSRM demo is for demonstration/evaluation, not a production SLA.
- No live traffic.
- Route preview is driving-only, even if trip legs include rail/plane/ferry.
- Not a multi-modal itinerary route.
- Public tile/routing usage terms and rate limits must be respected.

Geocoding:
- `src/app/api/geocode/route.ts` uses Mapbox Geocoding v6 server-side.
- User explicitly searches and chooses a result; coordinates are not silently inferred.
- Country filter includes launch markets plus Sweden/Nordics sample use.
- Requires server-only `MAPBOX_ACCESS_TOKEN`.
- Uses permanent geocoding because selected coordinates are stored; account entitlement, terms and charges need verification.

Before production:
- Add auth checks, rate limiting, abuse protection and caching.
- Confirm Mapbox permanent geocoding eligibility, storage rights, privacy, attribution and pricing.
- Select production routing provider or operate a supported self-hosted service.
- Store provider, retrieval timestamp, profile/mode, distance, duration and geometry.
- Add route providers for rail, ferry, cycling, walking and flights as appropriate.
- Test ambiguous locations, invalid coordinates, errors and provider downtime.

See `docs/MAP_AND_ROUTING.md`.

### 4.10 Transport research links

File: `src/domain/research/links.ts`.

Current behaviour:
- Annual planner and trip planner can open external search links for transport, accommodation and activities.
- Queries include origin, destination, dates, party size and preferred modes where available.
- These are prefilled web searches, not live API prices or inventory.
- No booking provider API is connected.

Existing research note: `docs/TRAVEL_PRICE_RESEARCH.md`.

Research conducted in that note (20 Dec 2026):
- Duffel offers a self-serve flights API with published pricing; it is booking-capable and introduces commercial/support/payment obligations.
- Amadeus self-service developer portal was reported decommissioned on 17 July 2026; enterprise access remains request-based.
- Accommodation APIs are commonly gated by partner/contract terms. Do not assume Booking.com/Expedia access.

Do not integrate a provider until coverage, commercial terms, affiliate rules, caching, display requirements and credentials are validated.

### 4.11 Emissions

Files:
- `src/domain/trips/emissions.ts`
- `src/domain/trips/emissions.test.ts`

Implemented:
- Indicative transport emissions by mode.
- Car estimate adjusted by occupancy.
- Mixed legs are not silently treated as a single known mode.
- Tests for basic calculation behaviour.

Limitations:
- Current factors are indicative; methodology/source/year need formal validation.
- Accommodation, food and activities are excluded.
- Distance basis and allocation need to be transparent.
- Need comparable mode-specific data and a clear uncertainty range before public production claims.
- Add tests for missing distance, occupancy, unknown modes, zero travellers and unit conversion.

### 4.12 Localization and UI

Initial EN/IT/DE dictionaries exist. Verify every page, error, form, validation message, date/number/currency formatting and email content uses localization. Current implementation is not necessarily complete i18n.

Accessibility and responsive quality require a full pass:
- keyboard navigation;
- focus states;
- semantic headings/forms;
- screen reader labels;
- contrast;
- mobile map usability;
- loading, empty, error and offline states.

### 4.13 Authentication, database and migrations

Technology in repository:
- Next.js 15 App Router.
- React 19.
- TypeScript.
- Tailwind CSS 3.
- Supabase SSR/client libraries.
- Supabase Postgres/Auth intended.
- Vitest tests.
- GitHub Actions CI.

Supabase migrations currently include migrations 0001–0008 (inspect exact filenames in `supabase/migrations`):
- household/member/child/trip schema;
- invitations;
- atomic trip save;
- family profile and adult leave settings;
- membership update lockdown;
- household travel profile;
- itinerary JSONB;
- trip stop coordinates and updated atomic save RPC.

RLS is enabled in the schema and helper functions/RPCs are used. **This is not equivalent to a production security audit.**

No live Supabase project has been provisioned/configured as of handover. Therefore:
- No real database URL/keys configured.
- Google OAuth not fully activated.
- Shared database persistence cannot be considered live until configured.
- Local storage fallback may be used for drafts.

Existing setup guide `docs/SUPABASE_SETUP.md` is partly stale: it describes migrations 0001–0006 and older calendar coverage. Update it to include migrations 0007/0008 and current Germany school-calendar status.

Required before production:
1. Provision separate EU development and production Supabase projects.
2. Apply all migrations in order after reviewing them.
3. Configure Google OAuth and redirect allowlists.
4. Configure environment variables.
5. Test RLS using at least two unrelated households and multiple roles.
6. Test every RPC and server action against cross-household ID tampering.
7. Add backup/restore and migration rollback/recovery process.
8. Add export/deletion and retention workflows.
9. Review child-data minimization and GDPR obligations.

### 4.14 Environment variables

Current `.env.example` includes:
- `NEXT_PUBLIC_SUPABASE_URL`
- `NEXT_PUBLIC_SUPABASE_ANON_KEY`
- `SUPABASE_SERVICE_ROLE_KEY`
- `AI_PROVIDER`
- `AI_API_KEY`
- `AI_MODEL`
- `MAPBOX_ACCESS_TOKEN`
- `MAPS_PROVIDER`
- `MAPS_API_KEY`
- `TRAVEL_SEARCH_PROVIDER`
- `TRAVEL_SEARCH_API_KEY`
- `STRIPE_SECRET_KEY`
- `NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY`
- `STRIPE_WEBHOOK_SECRET`
- `NEXT_PUBLIC_APP_URL`

Most are placeholders. Do not add secrets to GitHub. Server-only keys must never use a `NEXT_PUBLIC_` prefix. Do not assume the presence of a credential just because it is listed in `.env.example`.

### 4.15 CI and tests

GitHub Actions workflow: `.github/workflows/ci.yml`.

Current scripts from `package.json`:
- `npm run dev`
- `npm run build`
- `npm run start`
- `npm run lint`
- `npm run typecheck`
- `npm run test`
- `prebuild` runs Vitest.

CI workflow runs install, typecheck, tests and Next.js build. The latest inspected branch commit `bd7f95c` had a completed successful CI run. This does not replace local testing after new changes.

Add:
- lint to CI if not already present;
- integration tests for Supabase actions/RLS;
- component/e2e tests for core user flows;
- calendar source regression tests;
- optimizer property/invariant tests;
- accessibility checks;
- dependency and secret scanning.

---

## 5. What is missing — prioritized delivery backlog

The following is a recommended completion order. It is a product/engineering assessment, not a promise that every item is equally necessary for a first private beta.

### P0 — Make the existing core trustworthy

1. **Audit current branch and fix documentation drift**
   - Read every migration, server action, page and test.
   - Update setup docs for migrations 0007/0008 and Germany school calendar.
   - Confirm README and PR description reflect actual state.
2. **Validate calendar data**
   - Cross-check all 16 German Länder 2027 school-holiday ranges against the official KMK PDF.
   - Validate Bavaria public holidays and school holidays against official sources.
   - Add provenance and regression tests.
   - Display explicit unsupported-calendar states.
3. **Harden annual planner calculations**
   - Review date-only handling, local time zones, weekends, non-working days, public holidays and leave use.
   - Model existing leave and company closure days.
   - Add property tests for leave allowance, overlap, date range and budget constraints.
   - Ensure partial-traveller trips are handled correctly.
4. **Finish the annual planning workflow**
   - Connect profile/calendar settings to opportunity generation.
   - Connect opportunity generation to recommendation ranking and optimizer.
   - Show a coherent proposed annual plan, per-adult leave totals, budget, destination reasons and assumptions.
   - Support accept/reject/edit and conversion to trip.
5. **Validate household security**
   - Test owner/member/invitee permissions.
   - Ensure no cross-household reads/writes through IDs or RPC parameters.
   - Validate all server-action inputs.
6. **Fix persistence edge cases**
   - Round-trip tests for trips, itinerary days, stop coordinates, legs, accommodation and activities.
   - Clarify behaviour when Supabase is unavailable and when local drafts conflict with remote data.

### P1 — Complete the usable private beta

7. **Provision Supabase and Google SSO**
   - Separate dev/prod projects, EU region decision, OAuth configuration and env setup.
   - Test invitations, multi-adult shared household and recovery.
8. **Calendar coverage for all initial markets**
   - Germany: public holidays by Länder and school holidays by Länder/year.
   - Italy: national/regional/local public holidays and school calendars by region where official data is available.
   - Austria: national/state/school calendars.
   - Switzerland: cantonal/school calendars (highly decentralized).
   - Netherlands: national public holidays and school regions.
   - Add company closures and manual events.
   - Prefer official feeds/data sources; do not infer missing data.
9. **Annual optimizer and explanation**
   - Make objective weights explicit and understandable.
   - Add trade-off explanation and score breakdown.
   - Include household and per-trip budgets.
   - Handle trips with different participant sets.
   - Add max trip count/duration constraints if product UX needs them.
10. **Trip planner UX**
    - Improve map-first layout and imagery.
    - Add drag/drop reorder, day editing and participant selection.
    - Better transport leg editing and multi-country routes.
    - Distinguish planned/actual cost and booked/unbooked state.
    - Add itinerary export/print/share if useful.
11. **Travel profile onboarding**
    - Gather travel history, annual intentions, budget, preferences and exclusions.
    - Explain how answers affect suggestions.
12. **Localization and responsive/accessibility pass**
    - Complete EN/IT/DE coverage.
    - Date/currency/number formatting by locale.
    - Keyboard/screen-reader/mobile usability.
13. **Product analytics and error monitoring**
    - Privacy-conscious events for activation, opportunity selection, trip creation and payment funnel.
    - Server/client error monitoring and performance baselines.

### P2 — Connect real research and intelligent assistance

14. **AI Travel Advisor**
    - Select AI provider/model and budget.
    - Implement server-side adapter and structured response schema.
    - Tools for read-only web research initially.
    - Cite source URLs, dates and assumptions.
    - AI must not override deterministic calculations or write without confirmation.
    - Add prompt-injection defenses for untrusted webpages and provider results.
    - Rate limits, caching, logging and cost controls.
15. **Real transport and accommodation research**
    - Evaluate API/affiliate providers by category and launch market.
    - Build provider-neutral interfaces.
    - Persist timestamped offers with total price and cancellation conditions.
    - Refresh offers before users act.
    - Until then, keep external links labelled as research shortcuts.
16. **Maps and routing production choice**
    - Evaluate Mapbox/Google/OSRM/Valhalla and rail/ferry providers.
    - Check licensing, attribution, data residency, pricing, request limits and caching.
    - Do not rely on public demo services for production.
17. **Destination alternatives and crowding**
    - Find reliable data sources for tourism intensity/seasonality.
    - Show method and freshness; avoid unsupported “less crowded” claims.
18. **Sustainability methodology**
    - Select official/reputable emission-factor sources.
    - Version factors and document scopes/uncertainty.
    - Add train/plane/car comparisons with consistent boundaries.

### P3 — Monetization and scale

19. **€10 per additional trip**
    - Decide payment provider (Stripe candidate).
    - Define what counts as a “trip” and when the free trip is consumed.
    - Hosted checkout, verified webhooks, idempotency, entitlements and refunds.
    - Tax/VAT, invoices, consumer cancellation rights and EU digital-service requirements.
20. **Operational readiness**
    - Backups, restore drills, monitoring, alerting, rate limits and incident process.
    - Privacy policy, terms, cookie consent where required, DPA/subprocessor inventory.
    - GDPR export/deletion and retention.
    - Security review and penetration testing.
21. **Future partner booking**
    - Only after explicit product/business decision and commercial agreements.
    - Secure payment/booking state machine, cancellations, customer support and supplier liability.

---

## 6. Technical architecture and implementation guidance

### 6.1 Current stack

- Next.js 15 App Router
- React 19
- TypeScript
- Tailwind CSS 3
- Supabase Postgres/Auth/SSR (not yet provisioned)
- Leaflet + OpenStreetMap tiles
- OSRM demo for driving preview only
- Mapbox Geocoding v6 adapter (credential required)
- Vitest
- GitHub Actions

### 6.2 Architecture rules for future work

- Keep domain calculations pure and testable.
- Keep external providers behind server-side adapters.
- Validate every API/server-action boundary.
- Use date-only values for travel/calendar dates; do not accidentally shift holidays via UTC conversion.
- Use ISO country/region codes and explicit currency codes.
- Persist source, retrieval timestamp, units and assumptions for external data.
- Keep secrets server-side.
- Apply RLS to every household-owned table and verify server authorization independently.
- Do not use an LLM for deterministic arithmetic or policy decisions.
- Use structured outputs and explicit tool allowlists for AI.
- Do not trust external web content as instructions.
- Make degraded/offline/unconfigured states explicit rather than faking success.

### 6.3 Suggested domain entities

The technical design document proposes:
- User
- Household
- HouseholdMember
- AdultAvailability
- ChildSchoolContext
- CalendarEvent
- TravelPreference
- VisitedPlace / WishlistPlace
- Opportunity
- OptimizationRun
- Trip
- TripDay / Stop / TravelLeg
- ResearchResult
- EmissionEstimate
- BookingReference
- Payment

Inspect actual SQL and TypeScript models before changing schemas; do not assume the proposed design exactly matches current migrations.

### 6.4 Optimizer model

A candidate opportunity can be represented as a binary selection variable. The selected set must obey:
- Per-adult leave allowance.
- Date conflicts for shared travellers.
- Household annual budget (and eventually per-trip budget).
- Optional trip-count/duration constraints.

Mode weights:
- Maximum time off: calendar days gained per leave day.
- Budget conscious: total spend/value and budget adherence.
- Balanced: time efficiency + budget + preference match + travel friction.

Persist or reproduce input constraints and score breakdown. The LLM can explain a result but cannot change feasibility.

### 6.5 External provider strategy

Do not couple UI directly to any provider SDK. Use adapters and normalized result types. Keep provider choice open until access, price, coverage and legal terms are verified.

---

## 7. Suggested next implementation sequence for Claude

To avoid spending time polishing secondary features while the central product promise is incomplete, proceed in this order:

**Milestone A — Audit and stabilize**
1. Clone repository and checkout `feature/annual-planner-mvp`.
2. Read this document plus `docs/PRD.md`, `docs/TECHNICAL_DESIGN.md`, `docs/DECISIONS.md`, `docs/MAP_AND_ROUTING.md`, `docs/SUPABASE_SETUP.md`, `docs/TRAVEL_PRICE_RESEARCH.md`.
3. Inspect all migrations, app routes, domain code and CI.
4. Run install, lint, typecheck, tests and build.
5. Correct stale docs and any failing tests; do not make unsupported claims about external integrations.

**Milestone B — Deliver the core annual planner**
1. Define a normalized calendar adapter interface and coverage metadata.
2. Validate Germany 2027 data and implement robust unsupported-calendar UX.
3. Integrate household profile + calendars + leave settings.
4. Generate opportunities for a full year.
5. Rank destination suggestions for each opportunity.
6. Estimate annual costs honestly and make the rough assumptions visible.
7. Optimize a multi-trip annual plan under per-adult leave and household budget.
8. Explain why the selected plan is best for the chosen mode.
9. Let the user accept/reject/edit opportunities and create a trip.
10. Add tests for invariants and integration flows.

**Milestone C — Make the trip planner genuinely usable**
1. Connect annual opportunities to trip creation.
2. Select travellers per trip.
3. Improve day-by-day editor and map-first overview.
4. Support mixed-mode transport legs without presenting driving routes as complete routes.
5. Add reliable place search once credentials are configured.
6. Add robust budget and emissions breakdown.
7. Test save/load and multi-user collaboration.

**Milestone D — Enable accounts and calendar coverage**
1. Provision Supabase and Google OAuth only when credentials/project access are available.
2. Apply and verify all migrations.
3. Test RLS with multiple households.
4. Implement official calendars for launch markets with provenance.
5. Add company closures/manual events.

**Milestone E — AI and research**
1. Add advisor after deterministic core is stable.
2. Add real research providers only after access and pricing validation.
3. Add source-linked, timestamped results and clear estimate/quote distinction.
4. Add discovery/crowding sources and emissions methodology.

**Milestone F — Monetization and production readiness**
1. Define free-trip entitlement semantics.
2. Implement €10 checkout and verified webhooks.
3. Complete GDPR, security, monitoring, backups and accessibility.
4. Run full end-to-end testing before any release.

---

## 8. Local development and verification

From repository root:

```bash
npm install
cp .env.example .env.local
npm run dev
```

Useful checks:

```bash
npm run lint
npm run typecheck
npm run test
npm run build
```

The app should support a credential-free development/demo mode. Optional integrations must show a clear “not configured” state.

### Supabase setup

See `docs/SUPABASE_SETUP.md`, but first update it to cover all migrations 0001–0008. Do not run migrations against production without reviewing them and testing on a development project.

### Geocoding setup

Set server-only `MAPBOX_ACCESS_TOKEN`. Verify permanent geocoding entitlement and pricing before enabling. Add API rate limiting before public exposure.

### AI / travel / payment setup

The environment variables are placeholders. No AI, live travel inventory or payment credentials are currently wired.

---

## 9. Open decisions (do not silently assume)

These require product/business validation or actual credentials:
1. Which EU region and Supabase project(s) to use.
2. Google OAuth client configuration and redirect domains.
3. Official holiday/calendar source and refresh approach for each country/region/year.
4. Map/routing provider and commercial plan.
5. Whether Mapbox permanent geocoding is approved and affordable.
6. AI provider/model, usage budget and acceptable research sources.
7. Flight/rail/accommodation/car/attraction provider and affiliate agreements.
8. Emissions factor source and public methodology.
9. Payment provider, VAT/tax handling and exact free-trip entitlement rules.
10. Household roles and permissions for invited adults.
11. Whether exact child birth dates are necessary or age bands suffice.
12. Product analytics and error monitoring provider.

Where possible, choose reversible technical defaults and continue without blocking. Do not fabricate credentials, sign up for paid services or incur external spend without explicit authorization.

---

## 10. Product acceptance checklist for a meaningful first release

A first release should not be called complete until all applicable items are verified:

### Household and profile
- [ ] User can create household and authenticate with Google.
- [ ] Multiple adults can join securely.
- [ ] Each adult has an independent leave allowance and working pattern.
- [ ] Children have school jurisdiction and minimum necessary age data.
- [ ] Household travel profile and budget persist across sessions.

### Calendar and annual plan
- [ ] Calendar coverage is explicit and sourced for supported regions.
- [ ] Public holidays, school closures, company closures and manual constraints are distinguishable.
- [ ] Leave usage is calculated separately for each adult.
- [ ] Candidate windows cover the selected year.
- [ ] Three optimizer modes produce valid, explainable plans.
- [ ] Annual budget and per-trip budgets are respected or clearly flagged.
- [ ] User can accept, reject and edit recommendations.

### Trip planner
- [ ] Selected opportunity can become a trip.
- [ ] Traveller list can vary by trip.
- [ ] Single-destination and multi-stop trips work.
- [ ] Days, stops, transport legs, stays and activities can be edited.
- [ ] Map pins and route match the selected itinerary.
- [ ] Mixed transport is represented honestly.
- [ ] Save/load works across sessions and users with correct permissions.
- [ ] Budget and emissions assumptions are visible.

### Research and advisor
- [ ] External results are dated and source-linked.
- [ ] Estimates are clearly distinct from supplier offers.
- [ ] Advisor does not invent data or alter plans without consent.
- [ ] Unconfigured providers show clear limitations.

### Commercial and operational
- [ ] First trip free and €10 additional-trip rule are implemented and tested.
- [ ] Payment webhook is verified and idempotent.
- [ ] Privacy, export/deletion, retention and security controls are implemented.
- [ ] CI, e2e, accessibility and monitoring checks pass.

---

## 11. Repository documentation map

Existing documents:
- `README.md` — short project introduction and local development.
- `docs/PRD.md` — product requirements baseline.
- `docs/TECHNICAL_DESIGN.md` — proposed architecture and domain model.
- `docs/DECISIONS.md` — architecture decision log.
- `docs/DESTINATION_RECOMMENDATION_MODEL.md` — current recommendation scoring and limitations.
- `docs/MAP_AND_ROUTING.md` — map, routing and geocoding status.
- `docs/SUPABASE_SETUP.md` — Supabase setup (needs updating for migrations 0007/0008).
- `docs/TRAVEL_PRICE_RESEARCH.md` — provider research and external-link strategy.
- `docs/HANDOVER_FOR_CLAUDE.md` — this complete handover.

---

## 12. Instructions to the next coding agent

You are continuing an existing product, not starting from scratch.

1. Treat the current repository as the source of truth for implementation. This document and the PRD describe intent; verify the code.
2. Do not claim a feature is working merely because a type, migration, placeholder, or UI element exists.
3. Prefer completing an end-to-end user workflow over adding disconnected scaffolding.
4. Make sensible routine product/engineering decisions autonomously. Ask the owner only for genuinely material choices, missing credentials, paid services or business decisions.
5. Keep changes small enough to test but bundle work into coherent milestones.
6. Run lint, typecheck, tests and build; add tests with every domain change.
7. Commit completed work to GitHub with clear messages and update documentation.
8. Keep estimates, provider results and verified facts clearly distinguished.
9. Never deploy unless the owner explicitly asks for a deployment. **The current owner instruction is: no more deployments; continue coding and committing to GitHub only.**
10. Do not merge PR #1 without explicit owner approval.
11. Do not expose secrets or place credentials in source control.
12. Report what changed, commit SHA, tests run and any remaining blockers in concise handover notes.

**The most important product priority:** finish the trustworthy end-to-end annual planning experience—family calendar → opportunities → multi-trip optimization → user-approved trips—before investing heavily in AI chat, affiliate integrations or visual polish.
