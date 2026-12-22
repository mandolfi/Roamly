-- Roamly schema v1. Documents are stored as jsonb; access is limited to household members.
-- Writes to purchases, usage and agent_cache happen only server-side with the service role.

create extension if not exists pgcrypto;

create table public.households (
  id uuid primary key default gen_random_uuid(),
  data jsonb not null,
  created_at timestamptz not null default now()
);

create table public.members (
  household_id uuid not null references public.households(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  role text not null default 'owner' check (role in ('owner', 'member')),
  created_at timestamptz not null default now(),
  primary key (household_id, user_id)
);
create index members_user_idx on public.members(user_id);

create table public.invites (
  token_hash text primary key,
  household_id uuid not null references public.households(id) on delete cascade,
  created_by uuid not null references auth.users(id) on delete cascade,
  expires_at timestamptz not null,
  used_at timestamptz
);

create table public.trips (
  id uuid primary key,
  household_id uuid not null references public.households(id) on delete cascade,
  year int not null,
  data jsonb not null,
  updated_at timestamptz not null default now()
);
create index trips_household_idx on public.trips(household_id, year);

create table public.searches (
  id uuid primary key,
  household_id uuid not null references public.households(id) on delete cascade,
  year int not null,
  data jsonb not null,
  updated_at timestamptz not null default now()
);
create index searches_household_idx on public.searches(household_id, year);

create table public.purchases (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null references public.households(id) on delete cascade,
  data jsonb not null,
  created_at timestamptz not null default now()
);

create table public.usage (
  household_id uuid not null references public.households(id) on delete cascade,
  year int not null,
  searches int not null default 0,
  primary key (household_id, year)
);

create table public.agent_cache (
  key text primary key,
  value jsonb not null,
  created_at timestamptz not null default now()
);

create or replace function public.is_member(h uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.members m where m.household_id = h and m.user_id = auth.uid());
$$;

alter table public.households enable row level security;
alter table public.members enable row level security;
alter table public.invites enable row level security;
alter table public.trips enable row level security;
alter table public.searches enable row level security;
alter table public.purchases enable row level security;
alter table public.usage enable row level security;
alter table public.agent_cache enable row level security;

create policy households_select on public.households for select using (public.is_member(id));
create policy households_update on public.households for update using (public.is_member(id)) with check (public.is_member(id));

create policy members_select on public.members for select using (public.is_member(household_id));

create policy trips_all on public.trips for all using (public.is_member(household_id)) with check (public.is_member(household_id));
create policy searches_all on public.searches for all using (public.is_member(household_id)) with check (public.is_member(household_id));

create policy purchases_select on public.purchases for select using (public.is_member(household_id));
create policy usage_select on public.usage for select using (public.is_member(household_id));
-- invites and agent_cache: no client policies (service role only).

-- Explicit grants: do not rely on the project's default privileges.
revoke all on public.households, public.members, public.invites, public.trips, public.searches,
  public.purchases, public.usage, public.agent_cache from anon, authenticated;
grant select, update on public.households to authenticated;
grant select on public.members, public.purchases, public.usage to authenticated;
grant select, insert, update, delete on public.trips, public.searches to authenticated;
grant all on public.households, public.members, public.invites, public.trips, public.searches,
  public.purchases, public.usage, public.agent_cache to service_role;
grant execute on function public.is_member(uuid) to authenticated, service_role;
