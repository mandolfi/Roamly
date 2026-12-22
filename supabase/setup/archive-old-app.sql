-- Run ONCE, before migrations/0001_init.sql, only when reusing the Supabase project of the old Roamly app.
-- Moves every old table and function from "public" to a "legacy" schema: no data is deleted,
-- the names become free for the new schema, and the old objects are no longer reachable from the app's API.
do $$
declare r record;
begin
  if to_regclass('public.household_members') is null then
    raise notice 'Old app not found: nothing to move.';
    return;
  end if;
  if to_regclass('public.members') is not null then
    raise exception 'The new schema is already installed: stop here.';
  end if;
  create schema if not exists legacy;
  for r in select tablename from pg_tables where schemaname = 'public' loop
    execute format('alter table public.%I set schema legacy', r.tablename);
  end loop;
  for r in select p.oid::regprocedure as sig from pg_proc p
           where p.pronamespace = 'public'::regnamespace
             and not exists (select 1 from pg_depend d where d.objid = p.oid and d.deptype = 'e') loop
    execute format('alter routine %s set schema legacy', r.sig);
  end loop;
  revoke all on schema legacy from public;
  execute 'revoke all on schema legacy from anon, authenticated';
  raise notice 'Old app moved to schema legacy.';
end $$;
