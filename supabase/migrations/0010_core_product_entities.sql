-- 0010: core PRD entities missing from 0001-0008.
--
-- Adds: extended travel profile, annual_plans + plan_opportunities,
-- company_closures, manual_constraints, trip_travellers, research_shortlists,
-- booking_references, trip_budget_items (planned vs actual), carbon_estimates
-- and trip_shares (collaboration). Every new table has RLS enabled with
-- separate policies per command, indexes on FK/lookup columns and CHECK
-- constraints on enums/ranges. Idempotent where possible.

-- ---------------------------------------------------------------------------
-- Extended household travel profile (PRD Travel Profile module)
-- ---------------------------------------------------------------------------
alter table public.household_travel_profiles
  add column if not exists interests text[] not null default '{}',
  add column if not exists avoid_destinations text[] not null default '{}',
  add column if not exists avoid_travel_styles text[] not null default '{}',
  add column if not exists travel_history jsonb not null default '[]'::jsonb,
  add column if not exists max_driving_hours_per_day numeric(4,1),
  add column if not exists max_driving_km_per_day integer,
  add column if not exists preferred_climates text[] not null default '{}',
  add column if not exists travel_with_children boolean not null default true,
  add column if not exists travel_without_children boolean not null default false,
  add column if not exists budget_per_trip_eur numeric(12,2),
  add column if not exists budget_per_day_eur numeric(12,2),
  add column if not exists accommodation_must_haves text[] not null default '{}',
  add column if not exists accessibility_needs text[] not null default '{}',
  add column if not exists dietary_needs text[] not null default '{}',
  add column if not exists languages_spoken text[] not null default '{}',
  add column if not exists home_airports text[] not null default '{}',
  add column if not exists preferred_departure_cities text[] not null default '{}',
  add column if not exists max_travel_time_hours numeric(5,1),
  add column if not exists flight_preference text not null default 'any',
  add column if not exists sustainability_priority smallint not null default 3,
  add column if not exists crowd_tolerance text not null default 'medium',
  add column if not exists updated_by uuid references auth.users(id) on delete set null;
do $$
begin
  if not exists (select 1 from pg_constraint where conname = 'travel_profiles_history_is_array') then
    alter table public.household_travel_profiles add constraint travel_profiles_history_is_array
      check (jsonb_typeof(travel_history) = 'array');
  end if;
  if not exists (select 1 from pg_constraint where conname = 'travel_profiles_driving_limits') then
    alter table public.household_travel_profiles add constraint travel_profiles_driving_limits
      check ((max_driving_hours_per_day is null or (max_driving_hours_per_day > 0 and max_driving_hours_per_day <= 24))
         and (max_driving_km_per_day is null or (max_driving_km_per_day > 0 and max_driving_km_per_day <= 3000)));
  end if;
  if not exists (select 1 from pg_constraint where conname = 'travel_profiles_budgets') then
    alter table public.household_travel_profiles add constraint travel_profiles_budgets
      check ((budget_per_trip_eur is null or budget_per_trip_eur >= 0)
         and (budget_per_day_eur is null or budget_per_day_eur >= 0));
  end if;
  if not exists (select 1 from pg_constraint where conname = 'travel_profiles_flight_preference') then
    alter table public.household_travel_profiles add constraint travel_profiles_flight_preference
      check (flight_preference in ('any','avoid','short_haul_only','no_flights'));
  end if;
  if not exists (select 1 from pg_constraint where conname = 'travel_profiles_sustainability_priority') then
    alter table public.household_travel_profiles add constraint travel_profiles_sustainability_priority
      check (sustainability_priority between 1 and 5);
  end if;
  if not exists (select 1 from pg_constraint where conname = 'travel_profiles_crowd_tolerance') then
    alter table public.household_travel_profiles add constraint travel_profiles_crowd_tolerance
      check (crowd_tolerance in ('low','medium','high'));
  end if;
end $$;
drop trigger if exists household_travel_profiles_updated_at on public.household_travel_profiles;
create trigger household_travel_profiles_updated_at
  before update on public.household_travel_profiles
  for each row execute function public.set_updated_at();

-- ---------------------------------------------------------------------------
-- Annual plans + opportunities (My Year / Vacation Opportunities / optimizer)
-- ---------------------------------------------------------------------------
create table if not exists public.annual_plans (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null references public.households(id) on delete cascade,
  calendar_year integer not null check (calendar_year between 2025 and 2100),
  mode text not null default 'balanced'
    check (mode in ('max_time_off','budget_conscious','balanced')),
  status text not null default 'draft'
    check (status in ('draft','selected','archived')),
  annual_budget_eur numeric(12,2) check (annual_budget_eur is null or annual_budget_eur >= 0),
  constraints jsonb not null default '{}'::jsonb check (jsonb_typeof(constraints) = 'object'),
  optimizer_inputs jsonb not null default '{}'::jsonb check (jsonb_typeof(optimizer_inputs) = 'object'),
  optimizer_result jsonb not null default '{}'::jsonb check (jsonb_typeof(optimizer_result) = 'object'),
  search_complete boolean,
  score numeric(14,4),
  total_calendar_days integer not null default 0 check (total_calendar_days >= 0),
  total_leave_days_by_member jsonb not null default '{}'::jsonb
    check (jsonb_typeof(total_leave_days_by_member) = 'object'),
  estimated_cost_eur numeric(12,2) check (estimated_cost_eur is null or estimated_cost_eur >= 0),
  estimated_co2e_kg numeric(12,2) check (estimated_co2e_kg is null or estimated_co2e_kg >= 0),
  generated_at timestamptz,
  selected_at timestamptz,
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists annual_plans_household_year_idx
  on public.annual_plans(household_id, calendar_year, created_at desc);
-- At most one selected plan per household and year.
create unique index if not exists annual_plans_one_selected_idx
  on public.annual_plans(household_id, calendar_year) where status = 'selected';

create table if not exists public.plan_opportunities (
  id uuid primary key default gen_random_uuid(),
  annual_plan_id uuid not null references public.annual_plans(id) on delete cascade,
  household_id uuid not null references public.households(id) on delete cascade,
  title text not null,
  destination_name text,
  destination_country char(2) check (destination_country is null or destination_country ~ '^[A-Z]{2}$'),
  chosen_destination text,
  -- Effective dates (user may have modified them); original_* keeps the
  -- window the optimizer originally proposed.
  start_date date not null,
  end_date date not null,
  original_start_date date,
  original_end_date date,
  status text not null default 'candidate'
    check (status in ('candidate','accepted','rejected','saved')),
  calendar_days integer check (calendar_days is null or calendar_days >= 0),
  leave_days_by_member jsonb not null default '{}'::jsonb
    check (jsonb_typeof(leave_days_by_member) = 'object'),
  school_days_affected integer check (school_days_affected is null or school_days_affected >= 0),
  estimated_cost_eur numeric(12,2) check (estimated_cost_eur is null or estimated_cost_eur >= 0),
  cost_confidence text not null default 'rough'
    check (cost_confidence in ('rough','researched','provider_quote')),
  estimated_co2e_kg numeric(12,2) check (estimated_co2e_kg is null or estimated_co2e_kg >= 0),
  score numeric(14,4),
  score_breakdown jsonb not null default '{}'::jsonb check (jsonb_typeof(score_breakdown) = 'object'),
  rationale text,
  source_anchors jsonb not null default '[]'::jsonb check (jsonb_typeof(source_anchors) = 'array'),
  travellers jsonb not null default '[]'::jsonb check (jsonb_typeof(travellers) = 'array'),
  trip_id uuid references public.trips(id) on delete set null,
  position integer not null default 0,
  decided_at timestamptz,
  decided_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (end_date >= start_date),
  check (original_end_date is null or original_start_date is null or original_end_date >= original_start_date)
);
create index if not exists plan_opportunities_plan_position_idx
  on public.plan_opportunities(annual_plan_id, position);
create index if not exists plan_opportunities_household_status_idx
  on public.plan_opportunities(household_id, status, start_date);
create index if not exists plan_opportunities_trip_idx
  on public.plan_opportunities(trip_id) where trip_id is not null;

-- ---------------------------------------------------------------------------
-- Company closures + manual constraints (My Year inputs)
-- ---------------------------------------------------------------------------
create table if not exists public.company_closures (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null references public.households(id) on delete cascade,
  household_member_id uuid references public.household_members(id) on delete cascade,
  employer_name text,
  title text not null,
  start_date date not null,
  end_date date not null,
  is_mandatory boolean not null default true,
  counts_against_leave boolean not null default false,
  source text,
  notes text,
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (end_date >= start_date)
);
create index if not exists company_closures_household_dates_idx
  on public.company_closures(household_id, start_date, end_date);
create index if not exists company_closures_member_idx
  on public.company_closures(household_member_id) where household_member_id is not null;

create table if not exists public.manual_constraints (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null references public.households(id) on delete cascade,
  household_member_id uuid references public.household_members(id) on delete cascade,
  child_id uuid references public.children(id) on delete cascade,
  constraint_type text not null default 'unavailable'
    check (constraint_type in ('unavailable','blackout','preferred','school','work','medical','other')),
  applies_to text not null default 'household'
    check (applies_to in ('household','adult','child')),
  title text not null,
  start_date date not null,
  end_date date not null,
  notes text,
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (end_date >= start_date),
  check (household_member_id is null or child_id is null)
);
create index if not exists manual_constraints_household_dates_idx
  on public.manual_constraints(household_id, start_date, end_date);

-- ---------------------------------------------------------------------------
-- Trip travellers (persisted; fixes travellers lost on reload)
-- trips.travellers jsonb (0009) is the denormalised snapshot the UI edits;
-- this table is the relational record. save_trip_atomic (0012) writes both.
-- ---------------------------------------------------------------------------
create table if not exists public.trip_travellers (
  id uuid primary key default gen_random_uuid(),
  trip_id uuid not null references public.trips(id) on delete cascade,
  household_member_id uuid references public.household_members(id) on delete set null,
  child_id uuid references public.children(id) on delete set null,
  display_name text not null,
  traveller_type text not null default 'adult'
    check (traveller_type in ('adult','child','guest')),
  age_at_travel integer check (age_at_travel is null or (age_at_travel >= 0 and age_at_travel <= 120)),
  is_primary boolean not null default false,
  notes text,
  created_at timestamptz not null default now(),
  check (household_member_id is null or child_id is null)
);
create index if not exists trip_travellers_trip_idx on public.trip_travellers(trip_id);
create unique index if not exists trip_travellers_member_unique_idx
  on public.trip_travellers(trip_id, household_member_id) where household_member_id is not null;
create unique index if not exists trip_travellers_child_unique_idx
  on public.trip_travellers(trip_id, child_id) where child_id is not null;

-- ---------------------------------------------------------------------------
-- Research shortlists + booking references (Research & booking assistance)
-- ---------------------------------------------------------------------------
create table if not exists public.research_shortlists (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null references public.households(id) on delete cascade,
  trip_id uuid references public.trips(id) on delete cascade,
  plan_opportunity_id uuid references public.plan_opportunities(id) on delete set null,
  category text not null
    check (category in ('flight','train','car_rental','campervan','accommodation',
                        'activity','museum','zoo','safari','concert','festival',
                        'restaurant','event','other')),
  title text not null,
  provider text,
  url text check (url is null or url ~ '^https?://'),
  search_query jsonb not null default '{}'::jsonb check (jsonb_typeof(search_query) = 'object'),
  status text not null default 'researching'
    check (status in ('researching','shortlisted','rejected','selected')),
  notes text,
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists research_shortlists_household_idx
  on public.research_shortlists(household_id, created_at desc);
create index if not exists research_shortlists_trip_idx
  on public.research_shortlists(trip_id) where trip_id is not null;

create table if not exists public.booking_references (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null references public.households(id) on delete cascade,
  trip_id uuid references public.trips(id) on delete cascade,
  shortlist_id uuid references public.research_shortlists(id) on delete set null,
  category text not null
    check (category in ('flight','train','car_rental','campervan','accommodation',
                        'activity','museum','zoo','safari','concert','festival',
                        'restaurant','event','other')),
  provider text,
  title text not null,
  url text check (url is null or url ~ '^https?://'),
  -- User-entered confirmation code. Sensitive: never log it, never send it to
  -- AI providers. It is the user's own record of an external booking.
  external_reference text,
  observed_price_eur numeric(12,2) check (observed_price_eur is null or observed_price_eur >= 0),
  currency char(3) not null default 'EUR' check (currency ~ '^[A-Z]{3}$'),
  price_observed_at timestamptz,
  price_source text,
  status text not null default 'idea'
    check (status in ('idea','shortlisted','booked','cancelled','completed')),
  starts_at timestamptz,
  ends_at timestamptz,
  cancellation_deadline timestamptz,
  cancellation_policy text,
  travellers_count integer check (travellers_count is null or travellers_count > 0),
  notes text,
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (ends_at is null or starts_at is null or ends_at >= starts_at),
  check (observed_price_eur is null or price_observed_at is not null)
);
create index if not exists booking_references_household_idx
  on public.booking_references(household_id, created_at desc);
create index if not exists booking_references_trip_idx
  on public.booking_references(trip_id) where trip_id is not null;
create index if not exists booking_references_cancellation_idx
  on public.booking_references(cancellation_deadline)
  where cancellation_deadline is not null and status = 'booked';

-- ---------------------------------------------------------------------------
-- Trip budget items: planned vs actual (My Trips)
-- ---------------------------------------------------------------------------
create table if not exists public.trip_budget_items (
  id uuid primary key default gen_random_uuid(),
  trip_id uuid not null references public.trips(id) on delete cascade,
  household_id uuid not null references public.households(id) on delete cascade,
  booking_reference_id uuid references public.booking_references(id) on delete set null,
  category text not null default 'other'
    check (category in ('transport','accommodation','food','activities','shopping','fees','other')),
  title text not null,
  planned_eur numeric(12,2) not null default 0 check (planned_eur >= 0),
  actual_eur numeric(12,2) check (actual_eur is null or actual_eur >= 0),
  currency char(3) not null default 'EUR' check (currency ~ '^[A-Z]{3}$'),
  status text not null default 'planned'
    check (status in ('planned','booked','paid','refunded','cancelled')),
  paid_by_member_id uuid references public.household_members(id) on delete set null,
  paid_at timestamptz,
  notes text,
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists trip_budget_items_trip_idx on public.trip_budget_items(trip_id);
create index if not exists trip_budget_items_household_idx on public.trip_budget_items(household_id);

-- ---------------------------------------------------------------------------
-- Carbon estimates (Sustainability) — always labelled estimates with method
-- ---------------------------------------------------------------------------
create table if not exists public.carbon_estimates (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null references public.households(id) on delete cascade,
  trip_id uuid references public.trips(id) on delete cascade,
  plan_opportunity_id uuid references public.plan_opportunities(id) on delete cascade,
  annual_plan_id uuid references public.annual_plans(id) on delete cascade,
  transport_leg_id uuid references public.transport_legs(id) on delete cascade,
  scope text not null check (scope in ('trip','leg','opportunity','annual_plan')),
  mode text check (mode is null or mode in ('car','rail','flight','bus','ferry','walk','mixed')),
  distance_km numeric(10,2) check (distance_km is null or distance_km >= 0),
  travellers integer check (travellers is null or travellers > 0),
  vehicle_occupancy integer check (vehicle_occupancy is null or vehicle_occupancy > 0),
  factor_kg_per_passenger_km numeric(10,6)
    check (factor_kg_per_passenger_km is null or factor_kg_per_passenger_km >= 0),
  factor_source text,
  factor_year integer check (factor_year is null or factor_year between 2000 and 2100),
  total_kg_co2e numeric(12,2) not null check (total_kg_co2e >= 0),
  per_person_kg_co2e numeric(12,2) check (per_person_kg_co2e is null or per_person_kg_co2e >= 0),
  method_version text not null default 'indicative-v1',
  assumptions jsonb not null default '{}'::jsonb check (jsonb_typeof(assumptions) = 'object'),
  calculated_at timestamptz not null default now(),
  created_at timestamptz not null default now()
);
create index if not exists carbon_estimates_household_idx on public.carbon_estimates(household_id);
create index if not exists carbon_estimates_trip_idx
  on public.carbon_estimates(trip_id) where trip_id is not null;

-- ---------------------------------------------------------------------------
-- Trip shares (collaboration with people outside the household)
-- Token links are hash-only, like household invitations.
-- ---------------------------------------------------------------------------
create table if not exists public.trip_shares (
  id uuid primary key default gen_random_uuid(),
  trip_id uuid not null references public.trips(id) on delete cascade,
  household_id uuid not null references public.households(id) on delete cascade,
  shared_by uuid not null references auth.users(id) on delete cascade,
  shared_with_user_id uuid references auth.users(id) on delete cascade,
  shared_with_email text check (shared_with_email is null or position('@' in shared_with_email) > 1),
  role text not null default 'viewer' check (role in ('viewer','editor')),
  token_hash text unique check (token_hash is null or token_hash ~ '^[0-9a-f]{64}$'),
  expires_at timestamptz,
  accepted_at timestamptz,
  revoked_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (shared_with_user_id is not null or shared_with_email is not null or token_hash is not null)
);
create index if not exists trip_shares_trip_idx on public.trip_shares(trip_id);
create index if not exists trip_shares_shared_with_idx
  on public.trip_shares(shared_with_user_id) where shared_with_user_id is not null;

create or replace function public.has_trip_share(target_trip_id uuid, minimum_role text default 'viewer')
returns boolean
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select auth.uid() is not null and exists (
    select 1 from public.trip_shares ts
    where ts.trip_id = target_trip_id
      and ts.shared_with_user_id = auth.uid()
      and ts.accepted_at is not null
      and ts.revoked_at is null
      and (ts.expires_at is null or ts.expires_at > now())
      and (minimum_role = 'viewer' or ts.role = 'editor')
  );
$$;
revoke all on function public.has_trip_share(uuid,text) from public, anon;
grant execute on function public.has_trip_share(uuid,text) to authenticated;

-- ---------------------------------------------------------------------------
-- RLS: separate policy per command for every new table.
-- Household-scoped tables: members read/write, owner deletes plans/shares.
-- ---------------------------------------------------------------------------
alter table public.annual_plans enable row level security;
drop policy if exists "annual_plans_select_member" on public.annual_plans;
drop policy if exists "annual_plans_insert_member" on public.annual_plans;
drop policy if exists "annual_plans_update_member" on public.annual_plans;
drop policy if exists "annual_plans_delete_owner_or_creator" on public.annual_plans;
create policy "annual_plans_select_member" on public.annual_plans
  for select to authenticated using (public.is_household_member(household_id));
create policy "annual_plans_insert_member" on public.annual_plans
  for insert to authenticated with check (public.is_household_member(household_id));
create policy "annual_plans_update_member" on public.annual_plans
  for update to authenticated
  using (public.is_household_member(household_id))
  with check (public.is_household_member(household_id));
create policy "annual_plans_delete_owner_or_creator" on public.annual_plans
  for delete to authenticated
  using (public.is_household_owner(household_id) or created_by = auth.uid());

alter table public.plan_opportunities enable row level security;
drop policy if exists "plan_opportunities_select_member" on public.plan_opportunities;
drop policy if exists "plan_opportunities_insert_member" on public.plan_opportunities;
drop policy if exists "plan_opportunities_update_member" on public.plan_opportunities;
drop policy if exists "plan_opportunities_delete_member" on public.plan_opportunities;
create policy "plan_opportunities_select_member" on public.plan_opportunities
  for select to authenticated using (public.is_household_member(household_id));
create policy "plan_opportunities_insert_member" on public.plan_opportunities
  for insert to authenticated with check (
    public.is_household_member(household_id)
    and exists (select 1 from public.annual_plans p
                where p.id = annual_plan_id and p.household_id = plan_opportunities.household_id)
  );
create policy "plan_opportunities_update_member" on public.plan_opportunities
  for update to authenticated
  using (public.is_household_member(household_id))
  with check (
    public.is_household_member(household_id)
    and exists (select 1 from public.annual_plans p
                where p.id = annual_plan_id and p.household_id = plan_opportunities.household_id)
  );
create policy "plan_opportunities_delete_member" on public.plan_opportunities
  for delete to authenticated using (public.is_household_member(household_id));

alter table public.company_closures enable row level security;
drop policy if exists "company_closures_select_member" on public.company_closures;
drop policy if exists "company_closures_insert_member" on public.company_closures;
drop policy if exists "company_closures_update_owner_or_self" on public.company_closures;
drop policy if exists "company_closures_delete_owner_or_self" on public.company_closures;
create policy "company_closures_select_member" on public.company_closures
  for select to authenticated using (public.is_household_member(household_id));
create policy "company_closures_insert_member" on public.company_closures
  for insert to authenticated with check (
    public.is_household_member(household_id)
    and (household_member_id is null
         or public.is_household_owner(household_id)
         or household_member_id = public.current_member_id(household_id))
  );
create policy "company_closures_update_owner_or_self" on public.company_closures
  for update to authenticated
  using (public.is_household_owner(household_id)
         or household_member_id = public.current_member_id(household_id)
         or created_by = auth.uid())
  with check (public.is_household_member(household_id));
create policy "company_closures_delete_owner_or_self" on public.company_closures
  for delete to authenticated
  using (public.is_household_owner(household_id)
         or household_member_id = public.current_member_id(household_id)
         or created_by = auth.uid());

alter table public.manual_constraints enable row level security;
drop policy if exists "manual_constraints_select_member" on public.manual_constraints;
drop policy if exists "manual_constraints_insert_member" on public.manual_constraints;
drop policy if exists "manual_constraints_update_member" on public.manual_constraints;
drop policy if exists "manual_constraints_delete_member" on public.manual_constraints;
create policy "manual_constraints_select_member" on public.manual_constraints
  for select to authenticated using (public.is_household_member(household_id));
create policy "manual_constraints_insert_member" on public.manual_constraints
  for insert to authenticated with check (public.is_household_member(household_id));
create policy "manual_constraints_update_member" on public.manual_constraints
  for update to authenticated
  using (public.is_household_member(household_id))
  with check (public.is_household_member(household_id));
create policy "manual_constraints_delete_member" on public.manual_constraints
  for delete to authenticated
  using (public.is_household_owner(household_id) or created_by = auth.uid());

alter table public.trip_travellers enable row level security;
drop policy if exists "trip_travellers_select_member" on public.trip_travellers;
drop policy if exists "trip_travellers_insert_member" on public.trip_travellers;
drop policy if exists "trip_travellers_update_member" on public.trip_travellers;
drop policy if exists "trip_travellers_delete_member" on public.trip_travellers;
create policy "trip_travellers_select_member" on public.trip_travellers
  for select to authenticated
  using (public.is_household_member(public.trip_household_id(trip_id))
         or public.has_trip_share(trip_id, 'viewer'));
create policy "trip_travellers_insert_member" on public.trip_travellers
  for insert to authenticated
  with check (public.is_household_member(public.trip_household_id(trip_id)));
create policy "trip_travellers_update_member" on public.trip_travellers
  for update to authenticated
  using (public.is_household_member(public.trip_household_id(trip_id)))
  with check (public.is_household_member(public.trip_household_id(trip_id)));
create policy "trip_travellers_delete_member" on public.trip_travellers
  for delete to authenticated
  using (public.is_household_member(public.trip_household_id(trip_id)));

alter table public.research_shortlists enable row level security;
drop policy if exists "research_shortlists_select_member" on public.research_shortlists;
drop policy if exists "research_shortlists_insert_member" on public.research_shortlists;
drop policy if exists "research_shortlists_update_member" on public.research_shortlists;
drop policy if exists "research_shortlists_delete_member" on public.research_shortlists;
create policy "research_shortlists_select_member" on public.research_shortlists
  for select to authenticated using (public.is_household_member(household_id));
create policy "research_shortlists_insert_member" on public.research_shortlists
  for insert to authenticated with check (
    public.is_household_member(household_id)
    and (trip_id is null or public.trip_household_id(trip_id) = household_id)
  );
create policy "research_shortlists_update_member" on public.research_shortlists
  for update to authenticated
  using (public.is_household_member(household_id))
  with check (
    public.is_household_member(household_id)
    and (trip_id is null or public.trip_household_id(trip_id) = household_id)
  );
create policy "research_shortlists_delete_member" on public.research_shortlists
  for delete to authenticated
  using (public.is_household_owner(household_id) or created_by = auth.uid());

alter table public.booking_references enable row level security;
drop policy if exists "booking_references_select_member" on public.booking_references;
drop policy if exists "booking_references_insert_member" on public.booking_references;
drop policy if exists "booking_references_update_member" on public.booking_references;
drop policy if exists "booking_references_delete_member" on public.booking_references;
create policy "booking_references_select_member" on public.booking_references
  for select to authenticated using (public.is_household_member(household_id));
create policy "booking_references_insert_member" on public.booking_references
  for insert to authenticated with check (
    public.is_household_member(household_id)
    and (trip_id is null or public.trip_household_id(trip_id) = household_id)
  );
create policy "booking_references_update_member" on public.booking_references
  for update to authenticated
  using (public.is_household_member(household_id))
  with check (
    public.is_household_member(household_id)
    and (trip_id is null or public.trip_household_id(trip_id) = household_id)
  );
create policy "booking_references_delete_member" on public.booking_references
  for delete to authenticated
  using (public.is_household_owner(household_id) or created_by = auth.uid());

alter table public.trip_budget_items enable row level security;
drop policy if exists "trip_budget_items_select_member" on public.trip_budget_items;
drop policy if exists "trip_budget_items_insert_member" on public.trip_budget_items;
drop policy if exists "trip_budget_items_update_member" on public.trip_budget_items;
drop policy if exists "trip_budget_items_delete_member" on public.trip_budget_items;
create policy "trip_budget_items_select_member" on public.trip_budget_items
  for select to authenticated using (public.is_household_member(household_id));
create policy "trip_budget_items_insert_member" on public.trip_budget_items
  for insert to authenticated with check (
    public.is_household_member(household_id)
    and public.trip_household_id(trip_id) = household_id
  );
create policy "trip_budget_items_update_member" on public.trip_budget_items
  for update to authenticated
  using (public.is_household_member(household_id))
  with check (
    public.is_household_member(household_id)
    and public.trip_household_id(trip_id) = household_id
  );
create policy "trip_budget_items_delete_member" on public.trip_budget_items
  for delete to authenticated
  using (public.is_household_owner(household_id) or created_by = auth.uid());

alter table public.carbon_estimates enable row level security;
drop policy if exists "carbon_estimates_select_member" on public.carbon_estimates;
drop policy if exists "carbon_estimates_insert_member" on public.carbon_estimates;
drop policy if exists "carbon_estimates_update_member" on public.carbon_estimates;
drop policy if exists "carbon_estimates_delete_member" on public.carbon_estimates;
create policy "carbon_estimates_select_member" on public.carbon_estimates
  for select to authenticated using (public.is_household_member(household_id));
create policy "carbon_estimates_insert_member" on public.carbon_estimates
  for insert to authenticated with check (public.is_household_member(household_id));
create policy "carbon_estimates_update_member" on public.carbon_estimates
  for update to authenticated
  using (public.is_household_member(household_id))
  with check (public.is_household_member(household_id));
create policy "carbon_estimates_delete_member" on public.carbon_estimates
  for delete to authenticated using (public.is_household_member(household_id));

alter table public.trip_shares enable row level security;
drop policy if exists "trip_shares_select_member_or_recipient" on public.trip_shares;
drop policy if exists "trip_shares_insert_owner" on public.trip_shares;
drop policy if exists "trip_shares_update_owner" on public.trip_shares;
drop policy if exists "trip_shares_delete_owner" on public.trip_shares;
create policy "trip_shares_select_member_or_recipient" on public.trip_shares
  for select to authenticated
  using (public.is_household_member(household_id) or shared_with_user_id = auth.uid());
-- Shares are created/revoked by the household owner via RPC (0012) so token
-- hashes are never client-writable; no direct insert/update policy.
create policy "trip_shares_delete_owner" on public.trip_shares
  for delete to authenticated using (public.is_household_owner(household_id));
revoke insert, update on public.trip_shares from authenticated;
grant select, delete on public.trip_shares to authenticated;

-- Shared-trip read access (viewer) and trip-row edit access (editor).
-- Additive policies: they OR with the member policies from 0009.
drop policy if exists "trips_select_shared" on public.trips;
drop policy if exists "trips_update_shared_editor" on public.trips;
create policy "trips_select_shared" on public.trips
  for select to authenticated using (public.has_trip_share(id, 'viewer'));
create policy "trips_update_shared_editor" on public.trips
  for update to authenticated
  using (public.has_trip_share(id, 'editor'))
  with check (public.has_trip_share(id, 'editor'));
drop policy if exists "trip_stops_select_shared" on public.trip_stops;
create policy "trip_stops_select_shared" on public.trip_stops
  for select to authenticated using (public.has_trip_share(trip_id, 'viewer'));
drop policy if exists "transport_legs_select_shared" on public.transport_legs;
create policy "transport_legs_select_shared" on public.transport_legs
  for select to authenticated using (public.has_trip_share(trip_id, 'viewer'));
drop policy if exists "accommodations_select_shared" on public.accommodations;
create policy "accommodations_select_shared" on public.accommodations
  for select to authenticated using (public.has_trip_share(trip_id, 'viewer'));
drop policy if exists "activities_select_shared" on public.trip_activities;
create policy "activities_select_shared" on public.trip_activities
  for select to authenticated using (public.has_trip_share(trip_id, 'viewer'));

grant select, insert, update, delete on
  public.annual_plans, public.plan_opportunities, public.company_closures,
  public.manual_constraints, public.trip_travellers, public.research_shortlists,
  public.booking_references, public.trip_budget_items, public.carbon_estimates
to authenticated;

-- updated_at triggers
drop trigger if exists annual_plans_updated_at on public.annual_plans;
create trigger annual_plans_updated_at before update on public.annual_plans
  for each row execute function public.set_updated_at();
drop trigger if exists plan_opportunities_updated_at on public.plan_opportunities;
create trigger plan_opportunities_updated_at before update on public.plan_opportunities
  for each row execute function public.set_updated_at();
drop trigger if exists company_closures_updated_at on public.company_closures;
create trigger company_closures_updated_at before update on public.company_closures
  for each row execute function public.set_updated_at();
drop trigger if exists manual_constraints_updated_at on public.manual_constraints;
create trigger manual_constraints_updated_at before update on public.manual_constraints
  for each row execute function public.set_updated_at();
drop trigger if exists research_shortlists_updated_at on public.research_shortlists;
create trigger research_shortlists_updated_at before update on public.research_shortlists
  for each row execute function public.set_updated_at();
drop trigger if exists booking_references_updated_at on public.booking_references;
create trigger booking_references_updated_at before update on public.booking_references
  for each row execute function public.set_updated_at();
drop trigger if exists trip_budget_items_updated_at on public.trip_budget_items;
create trigger trip_budget_items_updated_at before update on public.trip_budget_items
  for each row execute function public.set_updated_at();
drop trigger if exists trip_shares_updated_at on public.trip_shares;
create trigger trip_shares_updated_at before update on public.trip_shares
  for each row execute function public.set_updated_at();
