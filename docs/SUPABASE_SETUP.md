# Supabase setup (Roamly)

The repository contains the full persistence schema (migrations 0001–0012)
but is **not connected to a live Supabase project yet**. No project URL,
anon key, service-role key or Google OAuth secret is committed. Until Marco
provisions a project (see `docs/SETUP_CHECKLIST.md`), the app runs in
local/demo mode and every statement below about live behaviour is
**to be verified on a dev project**, especially RLS with two unrelated
households.

## 1. Create the project(s)

Create separate **development** and **production** projects. Choose an EU
region after checking available regions and data-residency requirements.
Note the project ref, URL, anon/publishable key and service-role key from
Project Settings → API.

## 2. Apply migrations in order

Apply every file in `supabase/migrations/` in numerical order, either with
the Supabase CLI (`supabase link` + `supabase db push`) or by pasting each
file into the SQL Editor in order:

| # | File | Contents |
|---|------|----------|
| 0001 | `0001_households_and_trips.sql` | Households, members, children, trips/stops/legs/stays/activities, RLS, `create_household` |
| 0002 | `0002_household_invitations.sql` | Expiring invitations, hash-only tokens |
| 0003 | `0003_atomic_trip_save.sql` | First atomic trip save RPC |
| 0004 | `0004_family_profiles_and_leave.sql` | Home region/budget, child school fields, `adult_leave_settings` |
| 0005 | `0005_lock_down_membership_updates.sql` | Membership updates owner-only |
| 0006 | `0006_household_travel_profile.sql` | Household travel profile |
| 0007 | `0007_trip_daily_itinerary.sql` | `trips.itinerary_days` |
| 0008 | `0008_trip_stop_coordinates.sql` | Stop latitude/longitude |
| 0009 | `0009_security_fixes_and_helpers.sql` | Audit fixes: per-command RLS, leave-settings write = owner/self, membership insert only via RPC, last-owner guard, hash-format checks, core `sha256()` (no `pgcrypto`/`extensions` schema dependency), helpers with fixed `search_path`, `trips.travellers`/`is_detailed` |
| 0010 | `0010_core_product_entities.sql` | Extended travel profile, `annual_plans`, `plan_opportunities`, `company_closures`, `manual_constraints`, `trip_travellers`, `research_shortlists`, `booking_references`, `trip_budget_items`, `carbon_estimates`, `trip_shares` |
| 0011 | `0011_payments_ai_privacy.sql` | `payments`, `trip_entitlements` + database entitlement gate trigger, `ai_conversations`, `ai_messages`, `consents`, `audit_log` |
| 0012 | `0012_atomic_rpcs_and_gdpr.sql` | `save_trip_atomic`, `save_annual_plan`, `accept_opportunity_as_trip`, trip-share RPCs, `record_stripe_payment`/`grant_trip_credit` (service-role only), `export_household_data`, `delete_account_data` |

Migrations 0009–0012 are written idempotently (`if not exists`,
`drop policy if exists`, `create or replace`) and can be re-run. 0001–0008
are not fully idempotent: apply them once, in order, on a fresh database.
There is no down-migration/rollback set; take a backup/snapshot before
applying to a project that holds real data.

## 3. Configure Google OAuth

1. In Google Cloud Console, create an OAuth 2.0 Web client. Authorised
   redirect URI: `https://<project-ref>.supabase.co/auth/v1/callback`
   (exactly as shown in Supabase → Authentication → Providers → Google).
2. In Supabase → Authentication → Providers, enable **Google** and paste the
   client ID/secret there (they live in Supabase, not in this repo's env).
3. In Supabase → Authentication → URL Configuration:
   - Site URL: the deployed app URL (e.g. `https://<app-domain>`), or
     `http://localhost:3000` for local development.
   - Redirect URLs allow-list: `http://localhost:3000/auth/callback` and
     `https://<app-domain>/auth/callback` (add preview-deployment patterns
     only deliberately; never a bare wildcard in production).
4. Keep the OAuth client secret and the Supabase service-role key
   server-side only.

## 4. Environment variables

Set in `.env.local` locally and in Vercel per environment (full commented
list in `.env.example`):

- `NEXT_PUBLIC_SUPABASE_URL` — project URL.
- `NEXT_PUBLIC_SUPABASE_ANON_KEY` — publishable/anon key (browser-safe only
  because RLS is enabled on every table).
- `SUPABASE_SERVICE_ROLE_KEY` — server only; used by the Stripe webhook,
  admin/credit grants and finishing account deletion. Bypasses RLS: never
  expose, never log, never prefix with `NEXT_PUBLIC_`.
- `NEXT_PUBLIC_APP_URL` — must match the Site URL/redirect configuration.

When the Supabase variables are absent, the app falls back to local browser
storage/demo data and must say so in the UI.

## 5. Security model in the schema

- RLS enabled on **every** table; separate policy per command
  (select/insert/update/delete) — no `FOR ALL` policies, so `WITH CHECK`
  gaps on DELETE cannot recur.
- Helpers `is_household_member`, `is_household_owner`, `current_member_id`,
  `trip_household_id`, `has_trip_share` are `SECURITY DEFINER` with fixed
  `search_path = public, pg_temp`; EXECUTE revoked from `public`/`anon`.
- Membership rows are created **only** by `create_household()` (bootstrap
  owner) and `accept_household_invitation()` (role forced to `adult`).
  There is no direct INSERT policy on `households`/`household_members`, so
  nobody can insert arbitrary members as owner bypassing invitations.
- Last-owner guard trigger: the final owner cannot be demoted or removed.
- Invitation/share tokens: only SHA-256 hex is stored (CHECK-enforced),
  7-day (invite) / configurable (share) expiry, single use, email-bound.
  Hashing uses core PostgreSQL `sha256()` — no dependency on `pgcrypto`
  living in `public` vs `extensions` (the 0002 `digest()` risk).
- Leave settings writable only by the household owner or the member they
  belong to; children/profile owner-writable; trips member-collaborative,
  deletable by owner/creator; shared trips viewer/editor via `trip_shares`.
- Payments/entitlements: clients read-only. `record_stripe_payment` and
  `grant_trip_credit` are service-role only. The detailed-trip entitlement
  gate is a trigger, so direct inserts cannot bypass the €10 rule.
- AI messages: clients may append only their own `user` messages;
  assistant messages are written server-side. Audit log is append-only for
  clients; consents cannot be deleted by clients.

## 6. Verification checklist on a dev project (before real family data)

- [ ] Migrations 0001–0012 apply cleanly in order on a fresh project;
      re-running 0009–0012 is a no-op.
- [ ] Google sign-in works locally and on the deployed URL; `next` redirect
      cannot leave the origin (try `/\evil.example`, `//evil.example`).
- [ ] Two unrelated households (two Google accounts): neither can select,
      insert, update or delete the other's rows in any table, including via
      RPCs with tampered IDs (`save_trip_atomic`, `save_annual_plan`,
      `accept_opportunity_as_trip`, `export_household_data`).
- [ ] Invitation flow: create → link contains token only in `#fragment` →
      wrong-email account is rejected → right email joins as `adult` →
      token reuse and expired/revoked tokens fail; database contains only
      the 64-char hash.
- [ ] Owner cannot insert a member directly (PostgREST insert fails); last
      owner cannot be demoted/deleted; non-owner member cannot delete
      another adult's leave settings or children.
- [ ] Entitlement gate: first detailed trip saves; second detailed trip
      fails with `PAYMENT_REQUIRED` and rolls back fully; after
      `record_stripe_payment` (test webhook) exactly one more succeeds;
      deleting a detailed trip does not restore the free trip.
- [ ] `export_household_data` returns the household's data and no token
      hashes/Stripe IDs; `delete_account_data('DELETE')` removes sole-member
      households, leaves shared ones, and blocks when the caller is the only
      owner of a shared household.
- [ ] Trip share: viewer can read, editor can update the trip row, revoked/
      expired shares lose access immediately.

## 7. Data notes

- Children's exact dates of birth are optional; collect the minimum needed
  for school-age calculations.
- Calendar coverage is partial and disclosed in the UI: curated public
  holidays (Bavaria baseline) and German school holidays (16 Länder, KMK
  provenance). Unsupported regions must never silently reuse another
  region's calendar. School calendars for IT/AT/CH/NL are not imported yet.
- `booking_references.external_reference` (confirmation codes) is sensitive:
  never log it or send it to AI providers.
