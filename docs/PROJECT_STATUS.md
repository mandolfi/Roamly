# Roamly — Project Status

**Updated:** 2026-12-21
**Branch:** `feature/annual-planner-mvp`
**Requirement baseline:** `docs/PRD.md` (complete PRD v1.0 supplied by Marco
on 2026-12-21). **Decisions:** `docs/DECISIONS.md`. **Credentials needed:**
`docs/SETUP_CHECKLIST.md`.

This file distinguishes three states honestly: **implemented** (code/schema
in the repo), **verified** (tests/CI or live checks), and **live**
(provisioned external service). Implemented ≠ live.

## Implemented in the repo

- Next.js app: annual planner, trip planner, household/travel profiles,
  account/invitations, advisor/discovery surfaces per PRD modules, EN/IT/DE.
- Deterministic domain logic with Vitest coverage: calendars, opportunity
  generation, three-mode optimizer, destination recommendations, emissions,
  research links, itinerary.
- Supabase schema migrations **0001–0012**: households/members/children,
  invitations (hash-only), leave settings, extended travel profile, annual
  plans + opportunities, company closures, manual constraints, trips with
  persisted travellers, research shortlists, booking references, budget
  actuals, carbon estimates, trip shares, payments + trip entitlements with
  a database-enforced €10 gate, AI conversations/messages, consents, audit
  log, atomic save RPCs, GDPR export/deletion RPCs. RLS on every table,
  per-command policies.
- CI: the workflow update (Node 20 + 22 matrix, `npm ci`, lint via
  `eslint.config.mjs`, typecheck, test, build) is **ready but not yet
  applied on GitHub** — see "Pending manual step: CI workflow" below. The
  workflow currently on GitHub (Node 20, `npm install`, typecheck, test,
  build) remains valid in the meantime.
- Provider adapters configured purely by env vars (`.env.example`): Supabase,
  AI, Mapbox, Stripe, Duffel/Ticketmaster/others — all inactive until set.

## Not live / not verified yet

- **No live Supabase project connected.** Migrations 0009–0012 have not been
  executed against a real project by this change; RLS, invitation flow,
  entitlement gate and GDPR RPCs must pass the verification checklist in
  `docs/SUPABASE_SETUP.md` §6 (two unrelated households) before real data.
- **Google OAuth not configured** in any deployment.
- **No AI provider connected** (`AI_*` unset): Advisor is inactive.
- **No travel inventory/price API connected**: research is external links +
  user-recorded booking references; planner prices are labelled estimates.
- **Stripe not configured** (not even test mode yet): additional detailed
  trips beyond the free one cannot be paid for until Marco provisions
  Stripe test keys and the webhook.
- **Mapbox token not set**; routing preview uses the public OSRM demo, which
  is not production-grade.
- **Calendar coverage partial**: curated Bavaria public holidays, German
  school holidays (16 Länder, KMK provenance). IT/AT/CH/NL school/public
  coverage and local holidays are not complete; unsupported regions must be
  disclosed in UI, never substituted.
- **No production deployment claim**: do not assume any Vercel URL reflects
  this branch or is production-ready.
- Legal/privacy texts, subprocessors, retention, monitoring and support
  flows are not in place.

## Known risks carried from the 2026-12-21 audit

Addressed in schema/docs by this change: leave-settings deletion by any
member, owner inserting arbitrary members, invite-token hashing/`digest()`
schema risk, per-command RLS, travellers persistence, atomic trip/plan
saves, lockfile-based CI with lint, stale setup docs.
Still owned by application code (verify in review): single planner truth
(home vs `/year`), optimizer mode differentiation/performance and
"best found" labelling, children vs school-day semantics, invite token never
in query strings, geocode endpoint auth/rate limit, OAuth `next` open
redirect, input validation at server boundaries, accessibility pass
(focus visibility, contrast), Leaflet CDN/SRI or npm dependency.

## Next steps (in order)

1. Marco provisions Supabase dev + Google OAuth (`docs/SETUP_CHECKLIST.md`
   §1–2); run the live verification checklist.
2. AI provider key with spend cap; Stripe **test** keys + webhook; verify
   the €10 gate end-to-end in test mode.
3. Mapbox token (after geocode auth/rate-limit), production routing choice.
4. Calendar coverage per market; travel provider decisions per category.
5. Legal/privacy, monitoring, production domain/deployment, PRD §14
   acceptance verification.

## Pending manual step: CI workflow (`.github/workflows/ci.yml`)

The Muse GitHub App does not have the `workflows` permission, so GitHub
rejects any push from it that creates or modifies files under
`.github/workflows/` (403 `Resource not accessible by integration` on
`POST /repos/mandolfi/Roamly/git/trees`). The improved CI below therefore
has to be applied manually by Marco (GitHub web editor or a local clone
pushed with his own credentials), or after granting the app the
`workflows` permission. Until then the existing workflow on GitHub
(Node 20, `npm install`, typecheck, test, build) stays in force and valid;
lint is enforced locally and via `eslint.config.mjs` in the repo.

Replace `.github/workflows/ci.yml` with exactly:

```yaml
name: Roamly CI

on:
  pull_request:
    branches: [main]
  push:
    branches: [main, feature/annual-planner-mvp]

permissions:
  contents: read

concurrency:
  group: ci-${{ github.ref }}
  cancel-in-progress: true

jobs:
  verify:
    name: verify (Node ${{ matrix.node-version }})
    runs-on: ubuntu-latest
    timeout-minutes: 20
    strategy:
      fail-fast: false
      matrix:
        node-version: [20, 22]
    env:
      # The app must build and test without real provider credentials.
      NEXT_PUBLIC_APP_URL: http://localhost:3000
      NEXT_TELEMETRY_DISABLED: "1"
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-node@v4
        with:
          node-version: ${{ matrix.node-version }}
          cache: npm
      # Reproducible install from the committed lockfile.
      - name: Install dependencies
        run: npm ci
      - name: Lint
        run: npm run lint
      - name: Typecheck
        run: npm run typecheck
      - name: Test
        run: npm test
      - name: Build
        run: npm run build
```
