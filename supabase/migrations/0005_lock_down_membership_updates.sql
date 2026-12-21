-- Keep household membership identity and ownership changes under owner control.
-- Adult members may read household data, but cannot alter their membership row.
drop policy if exists "members_update_owner_or_self" on public.household_members;
drop policy if exists "members_update_owner_only" on public.household_members;
create policy "members_update_owner_only" on public.household_members
for update to authenticated
using (public.is_household_owner(household_id))
with check (public.is_household_owner(household_id));
