-- Expiring, single-use household invitations. Tokens are stored only as SHA-256 hashes.
create table if not exists public.household_invitations (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null references public.households(id) on delete cascade,
  email text not null,
  display_name text not null,
  token_hash text not null unique,
  expires_at timestamptz not null,
  accepted_at timestamptz,
  created_by uuid not null references auth.users(id) on delete cascade,
  created_at timestamptz not null default now(),
  check (expires_at > created_at)
);
create index if not exists household_invitations_household_idx
  on public.household_invitations(household_id, created_at desc);

alter table public.household_invitations enable row level security;
create policy "invitations_select_owner" on public.household_invitations
for select to authenticated using (public.is_household_owner(household_id));
create policy "invitations_delete_owner" on public.household_invitations
for delete to authenticated using (public.is_household_owner(household_id));
grant select, delete on public.household_invitations to authenticated;

create or replace function public.create_household_invitation(
  target_household_id uuid,
  invite_email text,
  invite_display_name text,
  invite_token_hash text
) returns uuid
language plpgsql security definer set search_path = public
as $$
declare invitation_id uuid;
begin
  if auth.uid() is null or not public.is_household_owner(target_household_id) then
    raise exception 'Household owner permission required';
  end if;
  if nullif(trim(invite_email),'') is null or position('@' in invite_email)=0 then
    raise exception 'A valid email is required';
  end if;
  if length(invite_token_hash) <> 64 then raise exception 'Invalid invitation token'; end if;

  insert into public.household_invitations(household_id,email,display_name,token_hash,expires_at,created_by)
  values(target_household_id,lower(trim(invite_email)),coalesce(nullif(trim(invite_display_name),''),'Family member'),
         invite_token_hash,now()+interval '7 days',auth.uid())
  returning id into invitation_id;
  return invitation_id;
end;
$$;

create or replace function public.accept_household_invitation(invitation_token text)
returns uuid
language plpgsql security definer set search_path = public
as $$
declare
  invitation public.household_invitations%rowtype;
  current_email text;
begin
  if auth.uid() is null then raise exception 'Authentication required'; end if;
  select lower(email) into current_email from auth.users where id=auth.uid();
  if current_email is null then raise exception 'Authenticated email required'; end if;

  select * into invitation
  from public.household_invitations
  where token_hash=encode(digest(invitation_token,'sha256'),'hex')
    and accepted_at is null and expires_at > now()
  for update;

  if not found then raise exception 'Invitation is invalid, expired, or already used'; end if;
  if current_email <> invitation.email then raise exception 'Sign in with the invited email address'; end if;

  insert into public.household_members(household_id,user_id,role,display_name,email)
  values(invitation.household_id,auth.uid(),'adult',invitation.display_name,current_email)
  on conflict(household_id,user_id) do nothing;

  update public.household_invitations set accepted_at=now() where id=invitation.id;
  return invitation.household_id;
end;
$$;

revoke all on function public.create_household_invitation(uuid,text,text,text) from public, anon;
revoke all on function public.accept_household_invitation(text) from public, anon;
grant execute on function public.create_household_invitation(uuid,text,text,text) to authenticated;
grant execute on function public.accept_household_invitation(text) to authenticated;
