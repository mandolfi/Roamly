-- Roamly initial household and trip persistence schema
-- Apply with Supabase CLI or the SQL editor. All household-owned rows are protected by RLS.

create extension if not exists pgcrypto;

create table if not exists public.households (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  home_city text,
  home_country char(2),
  timezone text not null default 'Europe/Berlin',
  preferred_language text not null default 'en' check (preferred_language in ('en','it','de')),
  annual_budget_eur numeric(12,2) not null default 0 check (annual_budget_eur >= 0),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.household_members (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null references public.households(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  role text not null default 'adult' check (role in ('owner','adult')),
  display_name text not null,
  email text,
  annual_leave_allowance integer not null default 30 check (annual_leave_allowance >= 0),
  working_weekdays smallint[] not null default array[1,2,3,4,5]::smallint[],
  working_hours_per_week numeric(4,1),
  preferred_language text not null default 'en' check (preferred_language in ('en','it','de')),
  created_at timestamptz not null default now(),
  unique (household_id, user_id)
);

create table if not exists public.children (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null references public.households(id) on delete cascade,
  first_name text not null,
  date_of_birth date,
  school_system text,
  school_country char(2),
  school_region_code text,
  created_at timestamptz not null default now()
);

create table if not exists public.trips (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null references public.households(id) on delete cascade,
  title text not null,
  start_date date not null,
  end_date date not null,
  budget_eur numeric(12,2) not null default 0 check (budget_eur >= 0),
  currency char(3) not null default 'EUR',
  status text not null default 'draft' check (status in ('draft','planning','shortlisted','booked','completed','cancelled')),
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (end_date >= start_date)
);

create table if not exists public.trip_stops (
  id uuid primary key default gen_random_uuid(),
  trip_id uuid not null references public.trips(id) on delete cascade,
  name text not null,
  country_code char(2),
  arrival_date date,
  departure_date date,
  position integer not null default 0,
  notes text,
  check (departure_date is null or arrival_date is null or departure_date >= arrival_date)
);

create table if not exists public.transport_legs (
  id uuid primary key default gen_random_uuid(),
  trip_id uuid not null references public.trips(id) on delete cascade,
  from_stop_id uuid not null references public.trip_stops(id) on delete cascade,
  to_stop_id uuid not null references public.trip_stops(id) on delete cascade,
  mode text not null check (mode in ('car','rail','flight','bus','ferry','walk','mixed')),
  distance_km numeric(10,2) not null default 0 check (distance_km >= 0),
  estimated_cost_eur numeric(12,2) not null default 0 check (estimated_cost_eur >= 0),
  travellers integer not null default 1 check (travellers > 0),
  vehicle_occupancy integer,
  fuel_type text,
  position integer not null default 0,
  check (from_stop_id <> to_stop_id)
);

create table if not exists public.accommodations (
  id uuid primary key default gen_random_uuid(),
  trip_id uuid not null references public.trips(id) on delete cascade,
  stop_id uuid not null references public.trip_stops(id) on delete cascade,
  name text not null,
  check_in date,
  check_out date,
  estimated_total_eur numeric(12,2) not null default 0 check (estimated_total_eur >= 0),
  booking_status text not null default 'idea' check (booking_status in ('idea','shortlisted','booked','cancelled')),
  booking_url text,
  notes text
);

create table if not exists public.trip_activities (
  id uuid primary key default gen_random_uuid(),
  trip_id uuid not null references public.trips(id) on delete cascade,
  stop_id uuid not null references public.trip_stops(id) on delete cascade,
  activity_date date,
  title text not null,
  category text not null default 'other',
  estimated_cost_eur numeric(12,2) not null default 0 check (estimated_cost_eur >= 0),
  booking_url text,
  notes text
);

create index if not exists household_members_user_id_idx on public.household_members(user_id);
create index if not exists children_household_id_idx on public.children(household_id);
create index if not exists trips_household_dates_idx on public.trips(household_id,start_date,end_date);
create index if not exists trip_stops_trip_position_idx on public.trip_stops(trip_id,position);
create index if not exists transport_legs_trip_position_idx on public.transport_legs(trip_id,position);

-- SECURITY DEFINER avoids recursive RLS evaluation on household_members.
create or replace function public.is_household_member(target_household_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.household_members hm
    where hm.household_id = target_household_id
      and hm.user_id = auth.uid()
  );
$$;

create or replace function public.is_household_owner(target_household_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.household_members hm
    where hm.household_id = target_household_id
      and hm.user_id = auth.uid()
      and hm.role = 'owner'
  );
$$;

-- The only supported household bootstrap path: create the household and its
-- first owner atomically. This avoids allowing users to self-join arbitrary IDs.
create or replace function public.create_household(
  household_name text,
  household_home_city text default null,
  household_home_country char(2) default null,
  household_timezone text default 'Europe/Berlin',
  member_display_name text default 'Household owner'
)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  new_household_id uuid;
begin
  if auth.uid() is null then
    raise exception 'Authentication required';
  end if;
  if nullif(trim(household_name), '') is null then
    raise exception 'Household name is required';
  end if;

  insert into public.households(name, home_city, home_country, timezone)
  values (trim(household_name), household_home_city, household_home_country, coalesce(household_timezone, 'Europe/Berlin'))
  returning id into new_household_id;

  insert into public.household_members(household_id, user_id, role, display_name)
  values (new_household_id, auth.uid(), 'owner', coalesce(nullif(trim(member_display_name), ''), 'Household owner'));

  return new_household_id;
end;
$$;

alter table public.households enable row level security;
alter table public.household_members enable row level security;
alter table public.children enable row level security;
alter table public.trips enable row level security;
alter table public.trip_stops enable row level security;
alter table public.transport_legs enable row level security;
alter table public.accommodations enable row level security;
alter table public.trip_activities enable row level security;

create policy "households_select_member" on public.households
for select to authenticated using (public.is_household_member(id));
create policy "households_update_owner" on public.households
for update to authenticated using (public.is_household_owner(id)) with check (public.is_household_owner(id));
create policy "households_delete_owner" on public.households
for delete to authenticated using (public.is_household_owner(id));

create policy "members_select_household" on public.household_members
for select to authenticated using (public.is_household_member(household_id));
create policy "members_insert_owner_only" on public.household_members
for insert to authenticated with check (public.is_household_owner(household_id));
create policy "members_update_owner_only" on public.household_members
for update to authenticated using (public.is_household_owner(household_id))
with check (public.is_household_owner(household_id));
create policy "members_delete_owner_or_self" on public.household_members
for delete to authenticated using (
  user_id = auth.uid() or public.is_household_owner(household_id)
);

create policy "children_household_access" on public.children
for all to authenticated using (public.is_household_member(household_id))
with check (public.is_household_member(household_id));

create policy "trips_household_access" on public.trips
for all to authenticated using (public.is_household_member(household_id))
with check (public.is_household_member(household_id));

create policy "trip_stops_household_access" on public.trip_stops
for all to authenticated using (
  exists (select 1 from public.trips t where t.id = trip_id and public.is_household_member(t.household_id))
) with check (
  exists (select 1 from public.trips t where t.id = trip_id and public.is_household_member(t.household_id))
);

create policy "transport_legs_household_access" on public.transport_legs
for all to authenticated using (
  exists (select 1 from public.trips t where t.id = trip_id and public.is_household_member(t.household_id))
) with check (
  exists (
    select 1 from public.trips t
    join public.trip_stops s1 on s1.id = transport_legs.from_stop_id and s1.trip_id = t.id
    join public.trip_stops s2 on s2.id = transport_legs.to_stop_id and s2.trip_id = t.id
    where t.id = transport_legs.trip_id and public.is_household_member(t.household_id)
  )
);

create policy "accommodations_household_access" on public.accommodations
for all to authenticated using (
  exists (select 1 from public.trips t where t.id = trip_id and public.is_household_member(t.household_id))
) with check (
  exists (
    select 1 from public.trips t join public.trip_stops s on s.id = accommodations.stop_id and s.trip_id = t.id
    where t.id = accommodations.trip_id and public.is_household_member(t.household_id)
  )
);

create policy "activities_household_access" on public.trip_activities
for all to authenticated using (
  exists (select 1 from public.trips t where t.id = trip_id and public.is_household_member(t.household_id))
) with check (
  exists (
    select 1 from public.trips t join public.trip_stops s on s.id = trip_activities.stop_id and s.trip_id = t.id
    where t.id = trip_activities.trip_id and public.is_household_member(t.household_id)
  )
);

grant usage on schema public to authenticated;
grant select, insert, update, delete on public.households, public.household_members, public.children,
  public.trips, public.trip_stops, public.transport_legs, public.accommodations, public.trip_activities
to authenticated;
grant execute on function public.is_household_member(uuid) to authenticated;
grant execute on function public.is_household_owner(uuid) to authenticated;
revoke all on function public.create_household(text,text,char,text,text) from public, anon;
grant execute on function public.create_household(text,text,char,text,text) to authenticated;
