-- Shared travel taste, travel history and annual intentions.
create table if not exists public.household_travel_profiles (
  household_id uuid primary key references public.households(id) on delete cascade,
  preferred_trip_styles text[] not null default '{}',
  preferred_transport_modes text[] not null default '{train,car}',
  preferred_accommodation_types text[] not null default '{}',
  travel_pace text not null default 'balanced' check (travel_pace in ('slow','balanced','active')),
  comfort_level text not null default 'mid-range' check (comfort_level in ('budget','mid-range','comfort','premium')),
  visited_destinations text[] not null default '{}',
  wishlist_destinations text[] not null default '{}',
  annual_intentions jsonb not null default '[]'::jsonb check (jsonb_typeof(annual_intentions)='array'),
  notes text,
  updated_at timestamptz not null default now()
);

alter table public.household_travel_profiles enable row level security;
create policy "travel_profile_select_member" on public.household_travel_profiles
for select to authenticated using (public.is_household_member(household_id));
create policy "travel_profile_insert_owner" on public.household_travel_profiles
for insert to authenticated with check (public.is_household_owner(household_id));
create policy "travel_profile_update_owner" on public.household_travel_profiles
for update to authenticated using (public.is_household_owner(household_id))
with check (public.is_household_owner(household_id));
create policy "travel_profile_delete_owner" on public.household_travel_profiles
for delete to authenticated using (public.is_household_owner(household_id));
grant select,insert,update,delete on public.household_travel_profiles to authenticated;
