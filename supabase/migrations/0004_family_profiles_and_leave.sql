-- Family profile and per-year leave settings.
alter table public.households
  add column if not exists home_region_code text,
  add column if not exists annual_budget_eur numeric(12,2) not null default 0 check (annual_budget_eur >= 0);

alter table public.children
  add column if not exists school_name text,
  add column if not exists school_region_name text,
  add column if not exists school_calendar_source text,
  add column if not exists school_calendar_verified_at timestamptz;

create table if not exists public.adult_leave_settings (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null references public.households(id) on delete cascade,
  household_member_id uuid not null references public.household_members(id) on delete cascade,
  calendar_year integer not null check (calendar_year between 2025 and 2100),
  annual_leave_allowance integer not null default 30 check (annual_leave_allowance between 0 and 60),
  working_weekdays smallint[] not null default array[1,2,3,4,5]::smallint[],
  unavailable_dates date[] not null default '{}',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique(household_member_id,calendar_year)
);
create index if not exists adult_leave_settings_household_year_idx
  on public.adult_leave_settings(household_id,calendar_year);

alter table public.adult_leave_settings enable row level security;
create policy "adult_leave_household_access" on public.adult_leave_settings
for all to authenticated
using (public.is_household_member(household_id))
with check (
  public.is_household_owner(household_id)
  and exists(select 1 from public.household_members hm
    where hm.id=household_member_id and hm.household_id=adult_leave_settings.household_id)
);
grant select,insert,update,delete on public.adult_leave_settings to authenticated;

-- Prevent members from changing household ownership or other adults' identity fields.
drop policy if exists "members_update_owner_only" on public.household_members;
create policy "members_update_owner_or_self" on public.household_members
for update to authenticated
using (public.is_household_owner(household_id) or user_id=auth.uid())
with check (
  (public.is_household_owner(household_id) and role in ('owner','adult'))
  or (user_id=auth.uid() and role='adult')
);
