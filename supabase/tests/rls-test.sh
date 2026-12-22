#!/usr/bin/env bash
# Applies the migration to a throwaway local Postgres (with a minimal Supabase stub) and checks the access rules.
# Usage: PGHOST=/path/to/socket PGPORT=5499 PGUSER=postgres supabase/tests/rls-test.sh
set -euo pipefail
cd "$(dirname "$0")/../.."
db=roamly_rls_$$
psql -q -c "create database $db"
trap 'psql -q -c "drop database $db" >/dev/null' EXIT
P="psql -d $db -q -t -A -v ON_ERROR_STOP=1"
$P -f supabase/tests/supabase-stub.sql
$P -f supabase/migrations/0001_init.sql
A=00000000-0000-0000-0000-00000000000a; B=00000000-0000-0000-0000-00000000000b
HA=10000000-0000-0000-0000-00000000000a; HB=10000000-0000-0000-0000-00000000000b
$P -c "insert into auth.users values ('$A'),('$B');
insert into households(id,data) values ('$HA','{\"name\":\"A\"}'),('$HB','{\"name\":\"B\"}');
insert into members values ('$HA','$A','owner'),('$HB','$B','owner');
insert into trips values (gen_random_uuid(),'$HB',2027,'{}');"
fail=0
as_a() { psql -d "$db" -q -t -A -c "set role authenticated; set request.jwt.claim.sub='$A'; $1" 2>&1 | tail -1 || true; }
expect() { local got; got=$(as_a "$2"); if [[ "$got" == $3 ]]; then echo "ok   $1"; else echo "FAIL $1: $got"; fail=1; fi; }
expect "sees only own household" "select string_agg(data->>'name',',') from households;" "A"
expect "cannot see other trips" "select count(*) from trips;" "0"
expect "can add own trip" "insert into trips values (gen_random_uuid(),'$HA',2027,'{}'); select 'ok';" "ok"
expect "cannot add trip to other" "insert into trips values (gen_random_uuid(),'$HB',2027,'{}');" "ERROR*"
expect "cannot edit other household" "with u as (update households set data='{}' where id='$HB' returning 1) select count(*) from u;" "0"
expect "cannot create household" "insert into households(data) values ('{}');" "ERROR*"
expect "cannot join other household" "insert into members values ('$HB','$A','member');" "ERROR*"
expect "cannot reset usage" "update usage set searches=0;" "ERROR*"
expect "cannot grant purchase" "insert into purchases(household_id,data) values ('$HA','{}');" "ERROR*"
expect "cannot read invites" "select count(*) from invites;" "ERROR*"
expect "cannot read agent cache" "select count(*) from agent_cache;" "ERROR*"
exit $fail
