# Supabase setup (Roamly)

This repository contains the first persistence schema, but it is **not connected to a live Supabase project yet**. No project URL, anon key, service-role key, or Google OAuth secret is committed.

## 1. Create a Supabase project

Create separate development and production projects. Choose an EU region after checking the available regions and your data-residency requirements.

## 2. Apply the migration

Run `supabase/migrations/0001_households_and_trips.sql` using the Supabase CLI or the SQL Editor. Review the SQL and test policies with two different test users before storing real family data.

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

Never expose a service-role key with a `NEXT_PUBLIC_` prefix. The current app does not read these variables yet; the next integration step will add the Supabase SSR client and replace browser-only draft storage with authenticated household repositories.

## 5. Security validation before launch

- Test that an authenticated user can only read their own household.
- Test that a user cannot attach another household's stop, leg, accommodation, or activity to their trip.
- Test owner-only household administration.
- Add an invitation flow with expiring, single-use tokens before inviting other adults.
- Add audit logging, export and deletion workflows before production use.

Children's exact dates of birth are optional in the schema. Prefer collecting only the minimum detail required for school-age calculations.
