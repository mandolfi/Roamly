# Roamly rebuild — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Replace the old Roamly app with a new one that replaces the founder's vacation Excel: login, onboarding, year planner, destination agent, trip planner with map, accommodations, bookings checklist, PDFs, simulated payments.

**Architecture:** Next.js App Router. All calendar/leave/period/budget/entitlement logic is pure TypeScript in `src/domain`, fully unit-tested. Persistence goes through a `Store` interface with a Supabase implementation (production) and a JSON-file implementation (local development and e2e only, never in production). The agent runs only on the server (Anthropic SDK + web search tool) and returns structured cards.

**Tech Stack:** Next.js 16, React 19, TypeScript, Tailwind CSS 4, Vitest, Supabase (`@supabase/ssr`, `@supabase/supabase-js`), `@anthropic-ai/sdk`, Leaflet + OpenStreetMap tiles, Playwright (already installed) for smoke checks.

**Spec:** `docs/superpowers/specs/2026-12-21-roamly-rebuild-design.md`

## Global Constraints

- Never more than 3 variants per period and 3 cards per agent proposal.
- Every web-sourced price: shown with source and "visto il <data>, da riconfermare"; accommodation prices indicative ("da ~X €/notte"), exact price entered by the user.
- Planning requires login; nothing is planned anonymously.
- Variants never make a school child miss a school day.
- Leave day = adult's working weekday, not a public holiday in the household region, not a company closure; half days allowed.
- Planner year = calendar year.
- Summer variants start the first Saturday after 15 August (shifted earlier only if they would not fit before the period end); arrows shift ±1 week inside the period.
- Prices (configurable): Pass Anno 39 €, Viaggio singolo 12 €; free: planner, budget, manual trips, bookings checklist, 3 destination searches/year/household (each ≤ 10 tweaks/messages). Purchases and quotas are per household; checks happen on the server.
- Missing integration credentials → that feature is visibly disabled, never faked. The JSON-file store and dev login are only enabled when `NODE_ENV !== "production"` and Supabase env is absent.
- Calendars: DE (16 Länder), AT (9 Bundesländer), IT (regions); each school dataset has `source` and `verifiedAt`; unknown year/region → "dati non disponibili" + manual entry, never invented.
- UI: Italian first, German and English; radius ~6px; primary button solid blue `#0b4f6c` only for the main action; palette as in `bozze/planner-anno-v1.html`.
- Map in every trip (route for tours, POIs by category for single destinations).
- The repository is public: no real personal data in code, fixtures or docs.

## Review Focus

1. Periods spanning New Year (Christmas): leave counted in the year the day falls in; the period shows in both years. → test in Task 4.
2. Two school children with different calendars (e.g. one Kita, one school): variants must respect only children whose "can skip" is false. → test in Task 4.
3. Adult with part-time week (Mon–Thu): Friday costs no leave. → test in Task 3.
4. Region whose school data for the year is missing: planner shows the notice, still offers bridges and manual periods, no crash. → test in Task 4.
5. Agent returns malformed or partial output / API failure: UI shows a retry message, quota not consumed. → test in Task 10.

---

### Task 1: Fresh scaffold

**Files:** delete `src/`, `supabase/`, `middleware.ts`, `tailwind.config.ts`, `postcss.config.mjs`, `vitest.config.ts`, `eslint.config.mjs`, old docs (`docs/*.md`); create new `package.json`, `next.config.ts`, `tsconfig.json`, `postcss.config.mjs`, `vitest.config.ts`, `src/app/layout.tsx`, `src/app/globals.css`, `.env.example`, `.github/workflows/ci.yml`, `README.md`.

- [ ] Remove old code; install `next@16 react react-dom @supabase/ssr @supabase/supabase-js @anthropic-ai/sdk leaflet clsx` and dev `typescript @types/* tailwindcss @tailwindcss/postcss vitest eslint eslint-config-next`.
- [ ] Scripts: `dev`, `build`, `start`, `lint`, `typecheck` (`tsc --noEmit`), `test` (`vitest run`).
- [ ] `globals.css`: Tailwind 4 `@theme` tokens: `--color-ink #14313f`, `--color-muted #5b7280`, `--color-line #dbe5e9`, `--color-bg #f5f8f7`, `--color-blue #0b4f6c`, `--color-blue2 #1d7aa3`, `--color-green #2e8b6e`, `--color-green-soft #d6efe4`, `--color-school #cfe9dc`, `--color-hol #e0563b`, `--color-leave #f2c14e`, `--radius 6px`.
- [ ] CI: Node 22, `npm ci`, lint, typecheck, test, build.
- [ ] Verify `npm run build` and `npm test` pass on the empty app; commit.

### Task 2: Dates and public holidays

**Files:** `src/domain/calendar/dates.ts`, `holidays.ts`, `regions.ts`, tests alongside.

**Interfaces (Produces):**
- `type ISODate = string` (YYYY-MM-DD); `addDays(d, n)`, `diffDays(a, b)`, `weekday(d): 0..6 (0=Sun)`, `eachDay(from, to): ISODate[]`, `isWeekend(d)`.
- `type Country = "DE" | "AT" | "IT"`; `type Region = { code: string; country: Country; name: string }` (`DE-BY`, `AT-9`, `IT-25` …); `REGIONS: Region[]`.
- `easterSunday(year): ISODate`; `publicHolidays(regionCode, year): Holiday[]` with `Holiday = { date: ISODate; name: string }`.

- [ ] Tests: `easterSunday(2027) === "2027-03-28"`; `DE-BY` 2027 contains 01-01, 01-06, 03-26, 03-29, 05-01, 05-06, 05-17, 05-27, 08-15, 10-03, 11-01, 12-25, 12-26; `DE-BE` 2027 has no 01-06 and has 03-08; `AT-*` 2027 has 12-08 and 10-26; `IT-*` 2027 has 04-25, 06-02, 08-15, 12-08, 03-29 (Pasquetta) and not 03-26.
- [ ] Implement rule-based holidays per country plus per-Land rules for DE (Epiphany BW/BY/ST; Corpus Christi BW/BY/HE/NW/RP/SL; Assumption BY/SL; Reformation Day BB/HB/HH/MV/NI/SN/ST/SH/TH; All Saints BW/BY/NW/RP/SL; Women's Day BE/MV; Repentance SN; Children's Day TH).
- [ ] Run tests, commit.

### Task 3: School calendars and day classification

**Files:** `src/domain/calendar/school/de.ts`, `at.ts`, `it.ts`, `index.ts`; `src/domain/calendar/household.ts`; tests.

**Interfaces:**
- `type SchoolBlock = { name: string; from: ISODate; to: ISODate }`; `type SchoolDataset = { region: string; schoolYear: string; blocks: SchoolBlock[]; source: string; verifiedAt: ISODate }`.
- `schoolClosures(regionCode, year): { blocks: SchoolBlock[]; missing: boolean; sources: string[] }` (blocks overlapping the calendar year).
- Household model (`src/domain/household.ts`): `Adult { id; name; leavePerYear: number; carryOver: number; workDays: number[] /*1..5 Mon..Fri*/; companyClosures: Range[] }`, `Child { id; name; birthYear; attends: "school"|"kita"|"hort"|"none"; canSkip: boolean; manualClosures: Range[] }`, `Household { id; regionCode; homeCity; homeLat?; homeLng?; adults; children; budgetRules: BudgetRules; visited: string[]; preferences: string[] }`.
- `isFreeForChild(child, day, ctx)`, `leaveCost(adult, from, to, ctx): number`, where `ctx = { holidays: Set<ISODate>; school: SchoolBlock[] }`.

- [ ] Reuse the DE 2027 KMK data from the old repo (commit 18f3c8c, `src/domain/planner/calendars/germany-school-2027.ts`), add DE 2028, AT and IT for school years 2026/27 and 2027/28 from official sources found by web search; where not verifiable leave the dataset out (→ `missing`).
- [ ] Tests (`leaveCost`, Bavaria, Mon–Fri): 2027-03-20..29 → 4; 03-20..04-04 → 16 days / 8; 03-26..04-04 → 4; 02-06..14 → 5; 08-21..29 → 5; 10-30..11-01 → 0; 10-30..11-07 → 4; 2026-03-28..04-06 → 4; 2026-06-04..07 → 1; Mon–Thu adult 2027-02-06..14 → 4; company closure covering 08-23..27 → 0.
- [ ] Commit.

### Task 4: Periods and variants

**Files:** `src/domain/planner/periods.ts`, `variants.ts`, `summary.ts`, tests.

**Interfaces:**
- `type Period = { id: string; kind: "school"|"bridge"|"manual"; name: string; from: ISODate; to: ISODate }` (from/to = first/last free day incl. adjacent weekends/holidays).
- `type Variant = { id: string; periodId: string; label: string; from; to; days: number; leave: Record<adultId, number>; schoolDaysMissed: number; yield: number; best: boolean }`.
- `findPeriods(household, year, ctx): Period[]`; `buildVariants(period, household, ctx): Variant[]` (≤3); `shiftVariant(v, weeks, period, household, ctx): Variant | null`; `yearSummary(household, year, chosen: Variant[], trips): Summary`.

Variant rules: period ≤ 10 days → [whole]; 11–17 days → [1ª settimana, 2ª settimana, tutte e due] (Sat→Sun windows; second week anchored to period end); summer (or any period > 17 days) → [1, 2, 3 settimane] starting first Saturday after 15 Aug (or period start if outside July–Sept), shifted earlier to fit; bridges: public holiday on Mon/Fri → 3-day weekend (0 leave); on Tue/Thu → 4-day bridge only if every constrained child is free on the bridge day. `best` = highest `days / max(1, totalLeave)`.

- [ ] Tests: BY 2027 Pasqua → 3 variants with (10,4),(10,4),(16,8); estate → first variant 2027-08-21..08-29; Carnevale → one variant 02-06..02-14; BY 2026 Ascensione (Thu 05-14, school open Fri 05-15) → no 4-day bridge; Christmas 2027 period appears in `findPeriods(…, 2027)` and `(…, 2028)`; Kita child with `canSkip` true doesn't block variants; missing school data → only bridges, no throw.
- [ ] Commit.

### Task 5: Budget

**Files:** `src/domain/budget.ts` + test.

**Interfaces:** `BudgetRules { carPerDay; litersPer100; fuelPrice; lodgingPerNight; spendPerDay }`; `estimateVariantBudget(rules, { days, transport: number, useCar: boolean, km: number, lodging: boolean }): { transport; car; fuel; lodging; spending; total }`.

- [ ] Test (2027 rules 30/7.5/2.2/200/200): days 9, transport 800, car, km 1500, lodging → car 270, fuel 247.5, lodging 1600, spending 1800, total 4717.5.
- [ ] Commit.

### Task 6: Entitlements

**Files:** `src/domain/billing.ts` + test.

**Interfaces:** `Feature = "destinationSearch"|"tripPlanning"|"lodging"|"pdf"|"kidsPdf"`; `Purchase { kind: "year"|"trip"; year?: number; tripId?: string }`; `can(feature, { year, tripId?, purchases, searchesUsed }): { ok: boolean; reason?: "quota"|"paywall" }`; `PRICES = { year: 39, trip: 12 }`; `FREE_SEARCHES = 3`; `TWEAKS_PER_SEARCH = 10`.

- [ ] Tests: no purchases → destinationSearch ok until 3 used, then `quota`; tripPlanning → `paywall`; year pass 2027 unlocks all for trips in 2027, not 2028; trip purchase unlocks only that trip.
- [ ] Commit.

### Task 7: Persistence and auth

**Files:** `supabase/migrations/0001_init.sql`; `src/server/store/types.ts`, `supabase-store.ts`, `file-store.ts`, `index.ts`; `src/lib/supabase/{server,client}.ts`; `src/proxy.ts`; `src/app/login/page.tsx`; `src/app/auth/callback/route.ts`; `src/server/session.ts`.

**Interfaces:** `Store` with `getHousehold(userId)`, `saveHousehold(h)`, `listTrips(householdId, year?)`, `getTrip(id)`, `saveTrip(t)`, `deleteTrip(id)`, `listPurchases(householdId)`, `addPurchase(p)`, `getUsage(householdId, year)`, `incUsage(...)`, `getAgentCache(key)`, `setAgentCache(key, value)`, `createInvite`, `acceptInvite`, `exportAll(userId)`, `deleteAccount(userId)`. `requireUser(): Promise<{ id; email; name }>` redirects to `/login`.

- [ ] Schema: `households`, `members (household_id, user_id, role)`, `invites (token_hash)`, `trips (jsonb body)`, `purchases`, `usage`, `agent_cache`; RLS: member-only access via `is_member(household_id)`.
- [ ] Login page: "Accedi con Google" (Supabase OAuth); dev-only "Entra in locale" button when file store active.
- [ ] Test file-store round trip; commit.

### Task 8: i18n, shell, landing

**Files:** `src/i18n/{it,de,en}.ts`, `src/i18n/index.ts` (`t(key)`, locale from cookie, default `it`); `src/components/*` (Button, Card, Header with photo, KPI bar); `src/app/page.tsx`.

- [ ] Landing with photo hero, value proposition, "Accedi con Google"; logged-in users go to `/anno/<current year>` or `/onboarding`.
- [ ] Commit.

### Task 9: Onboarding

**Files:** `src/app/onboarding/*`.

- [ ] Steps per spec 3.1 (casa, famiglia, adulti, figli, viaggi) saving the `Household`; defaults for budget rules = 2027 values from Task 5. Commit.

### Task 10: Year planner

**Files:** `src/app/anno/[year]/page.tsx`, `src/components/planner/{YearCalendar,PeriodPanel,PeriodList,SummaryBar}.tsx`, `src/app/anno/actions.ts`.

- [ ] Calendar view (A) + "Elenco" toggle (B) + panel with ≤3 variants, arrows for shifting, chosen variant → create trip (`status: "scelto"`, type, destination text or agent), manual period add, notice for missing data, cancellation deadlines within 14 days highlighted.
- [ ] Playwright smoke: dev login → onboarding → planner shows Pasqua variants. Commit.

### Task 11: Agent

**Files:** `src/server/agent/{client,destinations,stops,pois,lodging,kids}.ts`, `src/app/api/agent/*/route.ts`, `src/components/agent/*`.

**Interfaces:** `searchDestinations(ctx, history, request?): { message: string; cards: DestinationCard[] }` with `DestinationCard { id; name; country; lat; lng; why; travel: { mode; hours; km? }[]; budget; visited: boolean; photoQuery; sources: string[] }`; `suggestStops(from, to, ctx): Stop[]`; `suggestPois(place, ctx): Poi[]` (`category: "museo"|"attivita"|"natura"|"ristorante"|"intrattenimento"`, lat/lng, url); `suggestLodging(base, nights, ctx, kind?): Lodging[]` (`priceFrom`, `seenAt`, `url`, criteria flags); `kidsMission(trip, children): KidsMission`.
- [ ] Model per claude-api skill; web search tool; JSON output validated; on invalid output/API error return `{ error }` and do not count usage (test with mocked client). Cache by request hash. Disabled state when `ANTHROPIC_API_KEY` is absent. Commit.

### Task 12: Trip planner, map, lodging, bookings

**Files:** `src/app/viaggi/[id]/page.tsx`, `src/components/trip/{DayPlan,TripMap,LodgingList,Bookings,Notes}.tsx`, `src/domain/trip.ts` (+test for totals).

**Interfaces:** `Trip { id; householdId; year; variant: {from;to}; title; kind: "citta"|"mare"|"montagna"|"roadtrip"|"altro"; status; destination?; days: TripDay[]; bases: Base[]; pois: Poi[]; bookings: Booking[]; decisions: string[]; open: string[]; budgetPlanned }`; `tripTotals(trip): { planned; booked; diff }`.
- [ ] Leaflet map: route polyline for tours, POI markers by category, click ↔ highlight; driving distance = haversine × 1.25 labelled "stima" (no routing key). Commit.

### Task 13: Payments (simulated), account

**Files:** `src/app/prezzi/page.tsx`, `src/app/checkout/*`, `src/app/account/page.tsx`.
- [ ] Simulated checkout records `Purchase`; server gating via Task 6 in every agent/PDF route; account: invite partner link, export JSON, delete account. Commit.

### Task 14: PDFs

**Files:** `src/app/viaggi/[id]/stampa/page.tsx`, `src/app/viaggi/[id]/missione/page.tsx`, print CSS.
- [ ] Print-optimised pages (A4 `@page`), "Scarica PDF" triggers browser print-to-PDF; structure per spec 3.8; kids page only when status ≥ "pianificato". Commit.

### Task 15: Deploy

- [ ] Merge to `main`; configure Vercel env; provision Supabase + Google OAuth (needs founder); production smoke check.
