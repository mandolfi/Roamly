-- 0011: payments + trip entitlements, AI conversations, consents, audit log.
--
-- Business model (PRD): annual planner free, first detailed trip free, each
-- additional detailed trip EUR 10, no mandatory subscription. The entitlement
-- gate is enforced in the database (trigger on trips), not only in app code,
-- so direct PostgREST inserts cannot bypass it. Payments/entitlements are
-- written only by the service role (verified Stripe webhook) or SECURITY
-- DEFINER functions; authenticated clients can only read their own.
-- Idempotent where possible.

-- ---------------------------------------------------------------------------
-- Payments (Stripe) — written by webhook/service role only
-- ---------------------------------------------------------------------------
create table if not exists public.payments (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null references public.households(id) on delete cascade,
  user_id uuid references auth.users(id) on delete set null,
  provider text not null default 'stripe' check (provider in ('stripe')),
  stripe_checkout_session_id text unique,
  stripe_payment_intent_id text unique,
  stripe_customer_id text,
  purpose text not null default 'detailed_trip' check (purpose in ('detailed_trip')),
  amount_cents integer not null check (amount_cents > 0),
  currency char(3) not null default 'EUR' check (currency ~ '^[A-Z]{3}$'),
  status text not null default 'pending'
    check (status in ('pending','paid','failed','refunded','cancelled')),
  trip_id uuid references public.trips(id) on delete set null,
  metadata jsonb not null default '{}'::jsonb check (jsonb_typeof(metadata) = 'object'),
  paid_at timestamptz,
  refunded_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (status <> 'paid' or paid_at is not null)
);
create index if not exists payments_household_idx
  on public.payments(household_id, created_at desc);
create index if not exists payments_user_idx
  on public.payments(user_id) where user_id is not null;

-- ---------------------------------------------------------------------------
-- Trip entitlements: free first trip, paid/credit entitlements for the rest
-- ---------------------------------------------------------------------------
create table if not exists public.trip_entitlements (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null references public.households(id) on delete cascade,
  -- Set when consumed. ON DELETE SET NULL keeps the consumed record (and the
  -- one-free-trip rule) even if the trip is later deleted: deleting a trip
  -- does not mint a new free trip.
  trip_id uuid references public.trips(id) on delete set null,
  source text not null check (source in ('free_first','paid','credit','admin_grant')),
  payment_id uuid references public.payments(id) on delete set null,
  status text not null default 'available'
    check (status in ('available','consumed','refunded','revoked','expired')),
  granted_at timestamptz not null default now(),
  consumed_at timestamptz,
  expires_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (source <> 'paid' or payment_id is not null),
  check (status <> 'consumed' or consumed_at is not null)
);
create index if not exists trip_entitlements_household_status_idx
  on public.trip_entitlements(household_id, status, granted_at);
-- Exactly one free-first entitlement per household, ever.
create unique index if not exists trip_entitlements_one_free_idx
  on public.trip_entitlements(household_id) where source = 'free_first';
-- A trip can be covered by at most one consumed entitlement.
create unique index if not exists trip_entitlements_one_per_trip_idx
  on public.trip_entitlements(trip_id) where trip_id is not null and status = 'consumed';

-- Claim an entitlement for a detailed trip. Serialised per household by
-- locking the household row. Raises PAYMENT_REQUIRED when the household has
-- used its free trip and holds no available paid/credit entitlement.
create or replace function public.claim_trip_entitlement(
  target_household_id uuid,
  target_trip_id uuid
) returns uuid
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  entitlement_id uuid;
  detailed_trip_count integer;
begin
  perform 1 from public.households where id = target_household_id for update;
  if not found then raise exception 'Household not found'; end if;

  -- Already covered (idempotent re-save of the same trip).
  select id into entitlement_id from public.trip_entitlements
   where trip_id = target_trip_id and status = 'consumed';
  if entitlement_id is not null then return entitlement_id; end if;

  -- Oldest available paid/credit/admin entitlement first.
  select id into entitlement_id from public.trip_entitlements
   where household_id = target_household_id
     and status = 'available'
     and source in ('paid','credit','admin_grant')
     and (expires_at is null or expires_at > now())
   order by granted_at asc
   limit 1
   for update;
  if entitlement_id is not null then
    update public.trip_entitlements
       set status = 'consumed', trip_id = target_trip_id, consumed_at = now()
     where id = entitlement_id;
    return entitlement_id;
  end if;

  -- Free first detailed trip: only if no free entitlement was ever granted
  -- and this is the household's first detailed trip.
  select count(*) into detailed_trip_count from public.trips
   where household_id = target_household_id and is_detailed and id <> target_trip_id;
  if detailed_trip_count = 0
     and not exists (select 1 from public.trip_entitlements
                      where household_id = target_household_id and source = 'free_first') then
    insert into public.trip_entitlements(household_id, trip_id, source, status, consumed_at)
    values (target_household_id, target_trip_id, 'free_first', 'consumed', now())
    returning id into entitlement_id;
    return entitlement_id;
  end if;

  raise exception 'PAYMENT_REQUIRED: the first detailed trip is free; additional detailed trips cost EUR 10 each'
    using errcode = 'P0001';
end;
$$;
revoke all on function public.claim_trip_entitlement(uuid,uuid) from public, anon, authenticated;

-- Gate trigger: any detailed trip created or promoted by an authenticated
-- user must claim an entitlement in the same transaction. The service role
-- (auth.uid() is null) bypasses the gate for support/admin operations; every
-- such bypass should be recorded in audit_log by the caller.
create or replace function public.enforce_detailed_trip_entitlement()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  if auth.uid() is null then
    return new;
  end if;
  if tg_op = 'INSERT' and new.is_detailed then
    perform public.claim_trip_entitlement(new.household_id, new.id);
  elsif tg_op = 'UPDATE' and new.is_detailed and not old.is_detailed then
    new.detailed_at := coalesce(new.detailed_at, now());
    perform public.claim_trip_entitlement(new.household_id, new.id);
  end if;
  return new;
end;
$$;

create or replace function public.stamp_detailed_trip()
returns trigger
language plpgsql
set search_path = public, pg_temp
as $$
begin
  if new.is_detailed then
    new.detailed_at := coalesce(new.detailed_at, now());
  end if;
  return new;
end;
$$;
drop trigger if exists trips_stamp_detailed on public.trips;
create trigger trips_stamp_detailed
  before insert on public.trips
  for each row execute function public.stamp_detailed_trip();
-- AFTER INSERT so the entitlement row can reference the trip; BEFORE UPDATE
-- for promotion. Both run inside the caller's transaction, so a
-- PAYMENT_REQUIRED exception rolls the whole save back.
drop trigger if exists trips_entitlement_gate_insert on public.trips;
create trigger trips_entitlement_gate_insert
  after insert on public.trips
  for each row execute function public.enforce_detailed_trip_entitlement();
drop trigger if exists trips_entitlement_gate_update on public.trips;
create trigger trips_entitlement_gate_update
  before update of is_detailed on public.trips
  for each row execute function public.enforce_detailed_trip_entitlement();

-- How many detailed trips can this household still create right now?
-- (free trip unused = 1, plus available paid/credit entitlements)
create or replace function public.detailed_trip_credits(target_household_id uuid)
returns integer
language plpgsql
stable
security definer
set search_path = public, pg_temp
as $$
declare credits integer;
begin
  if not public.is_household_member(target_household_id) then
    raise exception 'Household membership required';
  end if;
  select count(*) into credits from public.trip_entitlements
   where household_id = target_household_id and status = 'available'
     and source in ('paid','credit','admin_grant')
     and (expires_at is null or expires_at > now());
  if not exists (select 1 from public.trip_entitlements
                  where household_id = target_household_id and source = 'free_first')
     and not exists (select 1 from public.trips
                      where household_id = target_household_id and is_detailed) then
    credits := credits + 1;
  end if;
  return credits;
end;
$$;
revoke all on function public.detailed_trip_credits(uuid) from public, anon;
grant execute on function public.detailed_trip_credits(uuid) to authenticated;

-- ---------------------------------------------------------------------------
-- AI advisor conversations (private to the creating user)
-- ---------------------------------------------------------------------------
create table if not exists public.ai_conversations (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null references public.households(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  trip_id uuid references public.trips(id) on delete set null,
  annual_plan_id uuid references public.annual_plans(id) on delete set null,
  title text,
  locale text not null default 'en' check (locale in ('en','it','de')),
  model_provider text,
  model_name text,
  status text not null default 'active' check (status in ('active','archived')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists ai_conversations_user_idx
  on public.ai_conversations(user_id, updated_at desc);
create index if not exists ai_conversations_household_idx
  on public.ai_conversations(household_id);

create table if not exists public.ai_messages (
  id uuid primary key default gen_random_uuid(),
  conversation_id uuid not null references public.ai_conversations(id) on delete cascade,
  role text not null check (role in ('user','assistant','system','tool')),
  content text not null check (length(content) <= 100000),
  structured jsonb check (structured is null or jsonb_typeof(structured) = 'object'),
  citations jsonb not null default '[]'::jsonb check (jsonb_typeof(citations) = 'array'),
  model_name text,
  input_tokens integer check (input_tokens is null or input_tokens >= 0),
  output_tokens integer check (output_tokens is null or output_tokens >= 0),
  created_at timestamptz not null default now()
);
create index if not exists ai_messages_conversation_idx
  on public.ai_messages(conversation_id, created_at);

-- ---------------------------------------------------------------------------
-- Consents + audit log (GDPR / trust)
-- ---------------------------------------------------------------------------
create table if not exists public.consents (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  household_id uuid references public.households(id) on delete cascade,
  consent_type text not null
    check (consent_type in ('terms','privacy','marketing','ai_processing','analytics','cookies')),
  version text not null,
  granted boolean not null,
  granted_at timestamptz,
  withdrawn_at timestamptz,
  source text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (user_id, consent_type, version),
  check ((granted and granted_at is not null) or (not granted))
);
create index if not exists consents_user_idx on public.consents(user_id, consent_type);

create table if not exists public.audit_log (
  id uuid primary key default gen_random_uuid(),
  household_id uuid references public.households(id) on delete cascade,
  actor_user_id uuid references auth.users(id) on delete set null,
  action text not null,
  entity_type text,
  entity_id uuid,
  metadata jsonb not null default '{}'::jsonb check (jsonb_typeof(metadata) = 'object'),
  created_at timestamptz not null default now()
);
create index if not exists audit_log_household_idx
  on public.audit_log(household_id, created_at desc);
create index if not exists audit_log_actor_idx
  on public.audit_log(actor_user_id, created_at desc) where actor_user_id is not null;

create or replace function public.log_audit_event(
  target_household_id uuid,
  event_action text,
  event_entity_type text default null,
  event_entity_id uuid default null,
  event_metadata jsonb default '{}'::jsonb
) returns uuid
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare audit_id uuid;
begin
  if auth.uid() is null then raise exception 'Authentication required'; end if;
  if target_household_id is not null and not public.is_household_member(target_household_id) then
    raise exception 'Household membership required';
  end if;
  insert into public.audit_log(household_id, actor_user_id, action, entity_type, entity_id, metadata)
  values (target_household_id, auth.uid(), event_action, event_entity_type, event_entity_id,
          coalesce(event_metadata, '{}'::jsonb))
  returning id into audit_id;
  return audit_id;
end;
$$;
revoke all on function public.log_audit_event(uuid,text,text,uuid,jsonb) from public, anon;
grant execute on function public.log_audit_event(uuid,text,text,uuid,jsonb) to authenticated;

-- ---------------------------------------------------------------------------
-- RLS
-- ---------------------------------------------------------------------------
alter table public.payments enable row level security;
drop policy if exists "payments_select_member_or_payer" on public.payments;
create policy "payments_select_member_or_payer" on public.payments
  for select to authenticated
  using (public.is_household_member(household_id) or user_id = auth.uid());
-- No insert/update/delete policies: webhook (service role) writes payments.
revoke insert, update, delete on public.payments from authenticated;
grant select on public.payments to authenticated;

alter table public.trip_entitlements enable row level security;
drop policy if exists "trip_entitlements_select_member" on public.trip_entitlements;
create policy "trip_entitlements_select_member" on public.trip_entitlements
  for select to authenticated using (public.is_household_member(household_id));
revoke insert, update, delete on public.trip_entitlements from authenticated;
grant select on public.trip_entitlements to authenticated;

alter table public.ai_conversations enable row level security;
drop policy if exists "ai_conversations_select_own" on public.ai_conversations;
drop policy if exists "ai_conversations_insert_own" on public.ai_conversations;
drop policy if exists "ai_conversations_update_own" on public.ai_conversations;
drop policy if exists "ai_conversations_delete_own" on public.ai_conversations;
create policy "ai_conversations_select_own" on public.ai_conversations
  for select to authenticated using (user_id = auth.uid());
create policy "ai_conversations_insert_own" on public.ai_conversations
  for insert to authenticated
  with check (user_id = auth.uid() and public.is_household_member(household_id));
create policy "ai_conversations_update_own" on public.ai_conversations
  for update to authenticated
  using (user_id = auth.uid())
  with check (user_id = auth.uid() and public.is_household_member(household_id));
create policy "ai_conversations_delete_own" on public.ai_conversations
  for delete to authenticated using (user_id = auth.uid());
grant select, insert, update, delete on public.ai_conversations to authenticated;

alter table public.ai_messages enable row level security;
drop policy if exists "ai_messages_select_own" on public.ai_messages;
drop policy if exists "ai_messages_insert_own_user" on public.ai_messages;
drop policy if exists "ai_messages_delete_own" on public.ai_messages;
create policy "ai_messages_select_own" on public.ai_messages
  for select to authenticated using (
    exists (select 1 from public.ai_conversations c
            where c.id = conversation_id and c.user_id = auth.uid())
  );
-- Clients may only append their own user messages; assistant/system/tool
-- messages are written by the server (service role) so they cannot be spoofed.
create policy "ai_messages_insert_own_user" on public.ai_messages
  for insert to authenticated with check (
    role = 'user'
    and exists (select 1 from public.ai_conversations c
                where c.id = conversation_id and c.user_id = auth.uid())
  );
create policy "ai_messages_delete_own" on public.ai_messages
  for delete to authenticated using (
    exists (select 1 from public.ai_conversations c
            where c.id = conversation_id and c.user_id = auth.uid())
  );
revoke update on public.ai_messages from authenticated;
grant select, insert, delete on public.ai_messages to authenticated;

alter table public.consents enable row level security;
drop policy if exists "consents_select_own" on public.consents;
drop policy if exists "consents_insert_own" on public.consents;
drop policy if exists "consents_update_own" on public.consents;
create policy "consents_select_own" on public.consents
  for select to authenticated using (user_id = auth.uid());
create policy "consents_insert_own" on public.consents
  for insert to authenticated with check (user_id = auth.uid());
create policy "consents_update_own" on public.consents
  for update to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());
-- No delete: consent history is evidence; account deletion cascades.
revoke delete on public.consents from authenticated;
grant select, insert, update on public.consents to authenticated;

alter table public.audit_log enable row level security;
drop policy if exists "audit_log_select_owner_or_actor" on public.audit_log;
drop policy if exists "audit_log_insert_actor" on public.audit_log;
create policy "audit_log_select_owner_or_actor" on public.audit_log
  for select to authenticated
  using (actor_user_id = auth.uid()
         or (household_id is not null and public.is_household_owner(household_id)));
create policy "audit_log_insert_actor" on public.audit_log
  for insert to authenticated
  with check (actor_user_id = auth.uid()
              and (household_id is null or public.is_household_member(household_id)));
-- Append-only for clients.
revoke update, delete on public.audit_log from authenticated;
grant select, insert on public.audit_log to authenticated;

drop trigger if exists payments_updated_at on public.payments;
create trigger payments_updated_at before update on public.payments
  for each row execute function public.set_updated_at();
drop trigger if exists trip_entitlements_updated_at on public.trip_entitlements;
create trigger trip_entitlements_updated_at before update on public.trip_entitlements
  for each row execute function public.set_updated_at();
drop trigger if exists ai_conversations_updated_at on public.ai_conversations;
create trigger ai_conversations_updated_at before update on public.ai_conversations
  for each row execute function public.set_updated_at();
drop trigger if exists consents_updated_at on public.consents;
create trigger consents_updated_at before update on public.consents
  for each row execute function public.set_updated_at();
