# Supabase setup (Roamly)

This repository contains the first persistence schema, but it is **not connected to a live Supabase project yet**. No project URL, anon key, service-role key, or Google OAuth secret is committed.

## 1. Create a Supabase project

Create separate development and production projects. Choose an EU region after checking the available regions and your data-residency requirements.

## 2. Apply the migration

Run migrations `0001_households_and_trips.sql`, `0002_household_invitations.sql`, and `0003_atomic_trip_save.sql`, `0004_family_profiles_and_leave.sql`, `0005_lock_down_membership_updates.sql`, and `0006_household_travel_profile.sql` in numerical order using the Supabase CLI or the SQL Editor. Review the SQL and test policies with two different test users before storing real family data.

## 3. Configure authentication

In Supabase Authentication:
- Enable Google as an OAuth provider.
- Configure the Google OAuth client ID and secret in Supabase's provider settings.
- Add the local and deployed callback URLs to the Google OAuth client and Supabase redirect allow-list.
- Keep OAuth client secrets and the Supabase service-role key server-side only.

## 4. Environment variables

Set these locally in `.env.local` and in Vercel project settings for each environment:

- `NEXT_PUBLIC_SUPABASE_URL`: project URL
- `NEXT_PUBLIC_SUPABASE_ANON_KEY`: publishable/anon key (safe for browser use only because RLS is enabled)

Never expose a service-role key with a `NEXT_PUBLIC_` prefix. The app now uses these variables for Google OAuth, household creation, adult invitations, and atomic shared trip persistence. Shared trip saves replace the trip and its child records in one database transaction. When the variables are absent, trip drafts continue to use local browser storage.

## 5. Security validation before launch

- Test that an authenticated user can only read their own household.
- Test that a user cannot attach another household's stop, leg, accommodation, or activity to their trip.
- Test owner-only household administration.
- Invitation links use a seven-day expiry, store only a SHA-256 token hash, and can be accepted only by the invited email address. Links are currently copied and shared manually; outbound email delivery is not configured.
- Add audit logging, export and deletion workflows before production use.

Children's exact dates of birth are optional in the schema. Prefer collecting only the minimum detail required for school-age calculations.


## Family profile and leave settings

The authenticated `/profile` page stores household home region and annual travel budget, each adult's annual leave allowance and working weekdays by calendar year, and each child's date of birth, school system, school country and region. The annual planner reads the authenticated household settings from `/api/family/calendar-settings`.

The shared `/travel-profile` page stores trip-style, transport and accommodation preferences, travel pace, comfort level, visited destinations, wishlist destinations and annual intentions. It is shared at household level and owner-editable.\n\nThe current public-holiday baseline is only curated for Bavaria (DE-BY). For any other region, the planner deliberately does not reuse Bavaria's holidays. School holiday calendars are not yet imported: the profile stores the jurisdiction needed for a future official-calendar adapter, but the planner must not treat school closures as verified until that adapter is connected.
