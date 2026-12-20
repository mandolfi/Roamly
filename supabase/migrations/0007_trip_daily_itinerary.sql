-- Persist the editable per-day itinerary alongside the household trip.
alter table public.trips
  add column if not exists itinerary_days jsonb not null default '[]'::jsonb
  check (jsonb_typeof(itinerary_days) = 'array');
