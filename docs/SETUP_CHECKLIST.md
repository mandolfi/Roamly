# Setup checklist — credentials Marco needs to provision

Everything in the codebase is configured by environment variables
(`.env.example`); no credential is committed and none was requested during
development. Work through this list **in order**: each step unlocks the next.
For every service, create separate development/test and production
credentials where the provider supports it, and put values in `.env.local`
(local) and Vercel environment settings (deployments) — never in git.

Without any of these, the app still runs in local/demo mode: planner and
trip UI with local storage, labelled estimates, external research links.
Each section says what stays inactive until it is done.

## 1. Supabase (database + auth) — unlocks persistence

- [ ] Create dev and prod projects (EU region). Note project URL, anon key,
      service-role key.
- [ ] Apply migrations 0001–0012 in order (`docs/SUPABASE_SETUP.md` §2).
- [ ] Set `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`,
      `SUPABASE_SERVICE_ROLE_KEY` (server only).
- [ ] Run the two-household RLS verification (`docs/SUPABASE_SETUP.md` §6).

*Inactive without it:* accounts, shared households, cloud save/load,
invitations, entitlements, AI history, export/deletion. Local storage only.

## 2. Google OAuth — unlocks sign-in

- [ ] Google Cloud Console: OAuth Web client; redirect URI
      `https://<project-ref>.supabase.co/auth/v1/callback`.
- [ ] Supabase → Authentication → Providers → Google: enable, paste client
      ID/secret (stored in Supabase, not in env).
- [ ] Supabase URL Configuration: Site URL + redirect allow-list for
      localhost and the production domain (`/auth/callback`).
- [ ] Set `NEXT_PUBLIC_APP_URL` to match each environment.

*Inactive without it:* nobody can sign in; household features unreachable.

## 3. LLM provider (AI Travel Advisor)

- [ ] Choose provider/model; create an API key with a spend cap.
- [ ] Set `AI_PROVIDER`, `AI_API_KEY`, `AI_MODEL`, optional `AI_BASE_URL`.
- [ ] Confirm the provider's data-processing terms for family travel data
      (what is sent, retention, training use) before sending real profiles.

*Inactive without it:* Advisor explains it is not configured; deterministic
planner/optimizer/recommendations keep working.

## 4. Stripe (test first) — unlocks the €10 detailed-trip payment

- [ ] Stripe account; stay in **test mode** until launch review.
- [ ] Create product/price: one-off **€10.00 EUR** "additional detailed
      trip"; note the price ID → `STRIPE_PRICE_DETAILED_TRIP_EUR10`.
- [ ] Set `STRIPE_SECRET_KEY` (server only) and
      `NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY`.
- [ ] Register webhook endpoint `https://<app-domain>/api/stripe/webhook`
      (checkout.session.completed at minimum); set `STRIPE_WEBHOOK_SECRET`.
      For local testing use the Stripe CLI forwarding.
- [ ] Decide VAT/tax treatment and refund policy before live keys.
- [ ] Verify end-to-end in test mode: second detailed trip blocked →
      test payment → webhook grants exactly one entitlement → retry of the
      same webhook grants nothing extra.

*Inactive without it:* first detailed trip free; additional detailed trips
stay blocked with a clear "payments not configured yet" state. Never grant
entitlements from a browser success redirect.

## 5. Mapbox — unlocks place search/geocoding

- [ ] Mapbox account; token with **permanent geocoding** enabled (selected
      coordinates are stored) → `MAPBOX_ACCESS_TOKEN` (server only).
- [ ] Confirm pricing, storage rights, attribution and privacy terms.
- [ ] Ensure the geocode endpoint requires auth + rate limiting before the
      token is set in any public environment (quota is billed to Marco).

*Inactive without it:* manual coordinate entry; OSM/Leaflet map and OSRM
demo routing preview still work (demo routing is not production-grade —
choose a supported routing provider or self-host before launch;
`ROUTING_PROVIDER`/`ROUTING_BASE_URL`).

## 6. Travel research providers (optional, per category)

External search links work with none of these. Add providers only with
terms/coverage checked (`docs/TRAVEL_PRICE_RESEARCH.md`):

- [ ] Flights: `DUFFEL_ACCESS_TOKEN` — booking-capable API; adopting it is a
      product decision (Roamly does not book autonomously).
- [ ] Amadeus: self-service portal decommissioned 2026-07-17; enterprise
      access by request only (`AMADEUS_*` kept for documentation).
- [ ] Events: `TICKETMASTER_API_KEY`.
- [ ] Accommodation/activities partners: contract-gated
      (`BOOKING_AFFILIATE_ID`, `EXPEDIA_API_KEY`) — only with signed terms.

*Inactive without them:* no live prices/availability; research = external
links + user-recorded booking references with observed-price provenance.
Never label estimates as live prices.

## 7. Domains, redirects and deployment

- [ ] Production domain chosen; Vercel project connected; env vars set per
      environment (Preview vs Production use different Supabase/Stripe).
- [ ] `NEXT_PUBLIC_APP_URL` = production URL; Supabase Site URL + redirect
      allow-list updated; Google OAuth client updated if domains change;
      Stripe webhook endpoint points at the production domain.
- [ ] Invite/share links use the production origin and `#token=` fragments.

*Inactive without it:* only local/preview URLs; OAuth and webhooks will not
complete against production.

## 8. Before calling it production

- [ ] Privacy policy, terms, subprocessors list, retention periods, cookie/
      consent handling (consents table exists; legal text does not).
- [ ] Calendar coverage decision per market (data source/licence) and
      coverage disclosure verified in UI.
- [ ] Emissions factor dataset/version documented.
- [ ] Monitoring/error reporting (e.g. `SENTRY_DSN`), backups, support email.
- [ ] Acceptance criteria in `docs/PRD.md` §14 verified on the live stack,
      including two-household isolation and the €10 gate in Stripe test mode
      before switching to live keys.

## 9. CI workflow update (manual, 2 minutes)

- [ ] Apply the improved `.github/workflows/ci.yml` documented in
      `docs/PROJECT_STATUS.md` ("Pending manual step: CI workflow"):
      Node 20 + 22 matrix, `npm ci` from the committed lockfile, lint,
      typecheck, test, build. Muse's GitHub App lacks the `workflows`
      permission, so this one file must be committed by Marco directly
      (GitHub web editor is enough). The current workflow remains valid
      until then.
