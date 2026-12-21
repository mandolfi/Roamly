-- 0012: atomic save RPCs, entitlement-gated trip creation, Stripe webhook
-- recording (service role only), trip sharing RPCs and GDPR export/deletion.
--
-- Contracts (camelCase JSON documents, matching the app domain types):
--  * save_trip_atomic(household_id, trip_document) -> trip uuid
--      trip_document: {id?, title, startDate, endDate, budgetEur?, currency?,
--        status?, isDetailed?/detailed?, originCity?, destinationSummary?,
--        travellers?[], itineraryDays?[], stops[], transportLegs[],
--        accommodations[], activities[], budgetItems?[]}
--      A NEW trip is detailed by default (isDetailed defaults to true) and
--      therefore passes the entitlement gate in 0011: first detailed trip
--      free, later ones need a paid/credit entitlement or the whole save
--      rolls back with PAYMENT_REQUIRED. Pass isDetailed:false only for a
--      lightweight draft shell. Updating an existing trip never re-charges.
--      budgetItems/travellers are replaced only when the key is present, so
--      a save that omits them cannot wipe actuals.
--  * save_annual_plan(household_id, plan_document) -> plan uuid
--      plan_document: {id?, calendarYear, mode, status?, annualBudgetEur?,
--        constraints?, optimizerInputs?, optimizerResult?, searchComplete?,
--        score?, totalCalendarDays?, totalLeaveDaysByMember?,
--        estimatedCostEur?, estimatedCo2eKg?, opportunities?[]}
--      mode accepts max_time_off|budget_conscious|balanced (plus hyphenated
--      aliases). Selecting a plan archives the previously selected plan for
--      the same household/year.
--  * accept_opportunity_as_trip(opportunity_id, trip_document?) -> trip uuid
--      Idempotent: accepting an already-accepted opportunity returns its trip.
--  * export_household_data(household_id) -> jsonb (GDPR access/portability)
--  * delete_account_data('DELETE') -> jsonb summary (GDPR erasure of app data;
--      deleting the auth.users row itself still needs the service-role admin
--      API and is reported in the summary).
-- Idempotent where possible.

-- ---------------------------------------------------------------------------
-- save_trip_atomic
-- ---------------------------------------------------------------------------
create or replace function public.save_trip_atomic(target_household_id uuid, trip_document jsonb)
returns uuid
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  target_trip_id uuid;
  existing_household_id uuid;
  existing_is_detailed boolean;
  want_detailed boolean;
  trip_status text;
  row_item jsonb;
  new_stop_id uuid;
  stop_map jsonb := '{}'::jsonb;
  from_id uuid;
  to_id uuid;
  mapped_stop uuid;
  member_ref uuid;
  child_ref uuid;
begin
  if auth.uid() is null or not public.is_household_member(target_household_id) then
    raise exception 'Household membership required';
  end if;
  if trip_document is null or jsonb_typeof(trip_document) <> 'object' then
    raise exception 'Trip document must be an object';
  end if;
  if nullif(trim(trip_document->>'title'), '') is null then
    raise exception 'Trip title is required';
  end if;
  if (trip_document->>'startDate') is null or (trip_document->>'endDate') is null then
    raise exception 'Trip startDate and endDate are required';
  end if;
  if (trip_document->>'endDate')::date < (trip_document->>'startDate')::date then
    raise exception 'Trip end date precedes start date';
  end if;
  if jsonb_typeof(coalesce(trip_document->'stops', '[]'::jsonb)) <> 'array'
     or jsonb_array_length(coalesce(trip_document->'stops', '[]'::jsonb)) > 100
     or jsonb_array_length(coalesce(trip_document->'transportLegs', '[]'::jsonb)) > 200
     or jsonb_array_length(coalesce(trip_document->'accommodations', '[]'::jsonb)) > 200
     or jsonb_array_length(coalesce(trip_document->'activities', '[]'::jsonb)) > 500
     or jsonb_array_length(coalesce(trip_document->'travellers', '[]'::jsonb)) > 50
     or jsonb_array_length(coalesce(trip_document->'budgetItems', '[]'::jsonb)) > 500 then
    raise exception 'Trip document arrays are missing or too large';
  end if;

  trip_status := coalesce(nullif(trip_document->>'status', ''), 'draft');
  if trip_status not in ('draft','planning','shortlisted','booked','completed','cancelled') then
    raise exception 'Invalid trip status: %', trip_status;
  end if;

  target_trip_id := coalesce(nullif(trip_document->>'id', '')::uuid, gen_random_uuid());
  select household_id, is_detailed into existing_household_id, existing_is_detailed
    from public.trips where id = target_trip_id;
  if existing_household_id is not null and existing_household_id <> target_household_id then
    raise exception 'Trip not found in this household';
  end if;

  want_detailed := coalesce(
    (trip_document->>'isDetailed')::boolean,
    (trip_document->>'detailed')::boolean,
    existing_is_detailed,
    true
  );

  insert into public.trips(id, household_id, title, start_date, end_date, budget_eur,
                           currency, status, created_by, is_detailed, origin_city,
                           destination_summary, travellers, itinerary_days, updated_at)
  values (target_trip_id, target_household_id, trim(trip_document->>'title'),
          (trip_document->>'startDate')::date, (trip_document->>'endDate')::date,
          coalesce((trip_document->>'budgetEur')::numeric, 0),
          coalesce(nullif(trip_document->>'currency', ''), 'EUR'),
          trip_status, auth.uid(), want_detailed,
          nullif(trip_document->>'originCity', ''),
          nullif(trip_document->>'destinationSummary', ''),
          coalesce(trip_document->'travellers', '[]'::jsonb),
          coalesce(trip_document->'itineraryDays', '[]'::jsonb),
          now())
  on conflict (id) do update set
    title = excluded.title,
    start_date = excluded.start_date,
    end_date = excluded.end_date,
    budget_eur = excluded.budget_eur,
    currency = excluded.currency,
    status = excluded.status,
    -- Promotion to detailed goes through the gate trigger; never demote.
    is_detailed = public.trips.is_detailed or excluded.is_detailed,
    origin_city = coalesce(excluded.origin_city, public.trips.origin_city),
    destination_summary = coalesce(excluded.destination_summary, public.trips.destination_summary),
    travellers = case when trip_document ? 'travellers' then excluded.travellers
                      else public.trips.travellers end,
    itinerary_days = case when trip_document ? 'itineraryDays' then excluded.itinerary_days
                          else public.trips.itinerary_days end,
    updated_at = now()
  where public.trips.household_id = target_household_id;

  if not exists (select 1 from public.trips
                  where id = target_trip_id and household_id = target_household_id) then
    raise exception 'Trip not found in this household';
  end if;

  delete from public.transport_legs where trip_id = target_trip_id;
  delete from public.accommodations where trip_id = target_trip_id;
  delete from public.trip_activities where trip_id = target_trip_id;
  delete from public.trip_stops where trip_id = target_trip_id;

  for row_item in select value from jsonb_array_elements(coalesce(trip_document->'stops', '[]'::jsonb)) loop
    if nullif(trim(row_item->>'name'), '') is null then
      raise exception 'Every stop needs a name';
    end if;
    if nullif(row_item->>'latitude', '') is not null
       and ((row_item->>'latitude')::double precision < -90
            or (row_item->>'latitude')::double precision > 90) then
      raise exception 'Stop latitude out of range';
    end if;
    if nullif(row_item->>'longitude', '') is not null
       and ((row_item->>'longitude')::double precision < -180
            or (row_item->>'longitude')::double precision > 180) then
      raise exception 'Stop longitude out of range';
    end if;
    new_stop_id := gen_random_uuid();
    stop_map := stop_map || jsonb_build_object(row_item->>'id', new_stop_id::text);
    insert into public.trip_stops(id, trip_id, name, country_code, arrival_date,
                                  departure_date, position, notes, latitude, longitude)
    values (new_stop_id, target_trip_id, trim(row_item->>'name'),
            nullif(upper(row_item->>'countryCode'), ''),
            nullif(row_item->>'arrivalDate', '')::date,
            nullif(row_item->>'departureDate', '')::date,
            coalesce((row_item->>'position')::integer, 0), row_item->>'notes',
            nullif(row_item->>'latitude', '')::double precision,
            nullif(row_item->>'longitude', '')::double precision);
  end loop;

  for row_item in select value from jsonb_array_elements(coalesce(trip_document->'transportLegs', '[]'::jsonb)) loop
    from_id := nullif(stop_map->>(row_item->>'fromStopId'), '')::uuid;
    to_id := nullif(stop_map->>(row_item->>'toStopId'), '')::uuid;
    if from_id is null or to_id is null or from_id = to_id then
      raise exception 'Transport leg references unknown stops';
    end if;
    if coalesce(row_item->>'mode', '') not in ('car','rail','flight','bus','ferry','walk','mixed') then
      raise exception 'Invalid transport mode: %', row_item->>'mode';
    end if;
    insert into public.transport_legs(trip_id, from_stop_id, to_stop_id, mode, distance_km,
                                      estimated_cost_eur, travellers, vehicle_occupancy,
                                      fuel_type, position)
    values (target_trip_id, from_id, to_id, row_item->>'mode',
            greatest(0, coalesce((row_item->>'distanceKm')::numeric, 0)),
            greatest(0, coalesce((row_item->>'estimatedCostEur')::numeric, 0)),
            greatest(1, coalesce((row_item->>'travellers')::integer, 1)),
            nullif(row_item->>'vehicleOccupancy', '')::integer,
            row_item->>'fuelType', coalesce((row_item->>'position')::integer, 0));
  end loop;

  for row_item in select value from jsonb_array_elements(coalesce(trip_document->'accommodations', '[]'::jsonb)) loop
    mapped_stop := nullif(stop_map->>(row_item->>'stopId'), '')::uuid;
    if mapped_stop is null then raise exception 'Accommodation references unknown stop'; end if;
    insert into public.accommodations(trip_id, stop_id, name, check_in, check_out,
                                      estimated_total_eur, booking_status, booking_url, notes)
    values (target_trip_id, mapped_stop, row_item->>'name',
            nullif(row_item->>'checkIn', '')::date, nullif(row_item->>'checkOut', '')::date,
            greatest(0, coalesce((row_item->>'estimatedTotalEur')::numeric, 0)),
            case when row_item->>'bookingStatus' in ('idea','shortlisted','booked','cancelled')
                 then row_item->>'bookingStatus' else 'idea' end,
            row_item->>'bookingUrl', row_item->>'notes');
  end loop;

  for row_item in select value from jsonb_array_elements(coalesce(trip_document->'activities', '[]'::jsonb)) loop
    mapped_stop := nullif(stop_map->>(row_item->>'stopId'), '')::uuid;
    if mapped_stop is null then raise exception 'Activity references unknown stop'; end if;
    insert into public.trip_activities(trip_id, stop_id, activity_date, title, category,
                                       estimated_cost_eur, booking_url, notes)
    values (target_trip_id, mapped_stop, nullif(row_item->>'date', '')::date,
            row_item->>'title', coalesce(nullif(row_item->>'category', ''), 'other'),
            greatest(0, coalesce((row_item->>'estimatedCostEur')::numeric, 0)),
            row_item->>'bookingUrl', row_item->>'notes');
  end loop;

  if trip_document ? 'travellers' then
    delete from public.trip_travellers where trip_id = target_trip_id;
    for row_item in select value from jsonb_array_elements(coalesce(trip_document->'travellers', '[]'::jsonb)) loop
      member_ref := nullif(row_item->>'householdMemberId', '')::uuid;
      child_ref := nullif(row_item->>'childId', '')::uuid;
      if member_ref is not null and not exists (
        select 1 from public.household_members hm
         where hm.id = member_ref and hm.household_id = target_household_id) then
        member_ref := null;
      end if;
      if child_ref is not null and not exists (
        select 1 from public.children c
         where c.id = child_ref and c.household_id = target_household_id) then
        child_ref := null;
      end if;
      insert into public.trip_travellers(trip_id, household_member_id, child_id, display_name,
                                         traveller_type, age_at_travel, is_primary, notes)
      values (target_trip_id, member_ref, child_ref,
              coalesce(nullif(trim(row_item->>'displayName'), ''),
                       nullif(trim(row_item->>'name'), ''), 'Traveller'),
              case when coalesce(row_item->>'travellerType', row_item->>'type')
                        in ('adult','child','guest')
                   then coalesce(row_item->>'travellerType', row_item->>'type')
                   else 'adult' end,
              nullif(row_item->>'ageAtTravel', '')::integer,
              coalesce((row_item->>'isPrimary')::boolean, false),
              row_item->>'notes')
      on conflict do nothing;
    end loop;
  end if;

  if trip_document ? 'budgetItems' then
    delete from public.trip_budget_items where trip_id = target_trip_id;
    for row_item in select value from jsonb_array_elements(coalesce(trip_document->'budgetItems', '[]'::jsonb)) loop
      insert into public.trip_budget_items(trip_id, household_id, category, title,
                                           planned_eur, actual_eur, status, paid_at, notes, created_by)
      values (target_trip_id, target_household_id,
              case when row_item->>'category' in ('transport','accommodation','food','activities','shopping','fees','other')
                   then row_item->>'category' else 'other' end,
              coalesce(nullif(trim(row_item->>'title'), ''), 'Budget item'),
              greatest(0, coalesce((row_item->>'plannedEur')::numeric, 0)),
              case when row_item->>'actualEur' is null then null
                   else greatest(0, (row_item->>'actualEur')::numeric) end,
              case when row_item->>'status' in ('planned','booked','paid','refunded','cancelled')
                   then row_item->>'status' else 'planned' end,
              nullif(row_item->>'paidAt', '')::timestamptz,
              row_item->>'notes', auth.uid());
    end loop;
  end if;

  insert into public.audit_log(household_id, actor_user_id, action, entity_type, entity_id, metadata)
  values (target_household_id, auth.uid(), 'trip.saved', 'trip', target_trip_id,
          jsonb_build_object('is_detailed', want_detailed,
                             'is_new', existing_household_id is null));
  return target_trip_id;
end;
$$;
revoke all on function public.save_trip_atomic(uuid,jsonb) from public, anon;
grant execute on function public.save_trip_atomic(uuid,jsonb) to authenticated;

-- Backwards-compatible wrapper: the pre-0012 RPC now delegates, so the old
-- save path gets travellers/itinerary persistence and the entitlement gate.
create or replace function public.save_household_trip(target_household_id uuid, trip_document jsonb)
returns uuid
language sql
security definer
set search_path = public, pg_temp
as $$
  select public.save_trip_atomic(target_household_id, trip_document);
$$;
revoke all on function public.save_household_trip(uuid,jsonb) from public, anon;
grant execute on function public.save_household_trip(uuid,jsonb) to authenticated;

-- ---------------------------------------------------------------------------
-- save_annual_plan
-- ---------------------------------------------------------------------------
create or replace function public.save_annual_plan(target_household_id uuid, plan_document jsonb)
returns uuid
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  target_plan_id uuid;
  existing_household_id uuid;
  plan_mode text;
  plan_status text;
  plan_year integer;
  row_item jsonb;
  opp_status text;
begin
  if auth.uid() is null or not public.is_household_member(target_household_id) then
    raise exception 'Household membership required';
  end if;
  if plan_document is null or jsonb_typeof(plan_document) <> 'object' then
    raise exception 'Plan document must be an object';
  end if;
  plan_year := coalesce((plan_document->>'calendarYear')::integer, (plan_document->>'year')::integer);
  if plan_year is null or plan_year < 2025 or plan_year > 2100 then
    raise exception 'calendarYear is required (2025-2100)';
  end if;
  plan_mode := replace(lower(coalesce(nullif(plan_document->>'mode', ''), 'balanced')), '-', '_');
  plan_mode := case plan_mode
    when 'maximum_time_off' then 'max_time_off'
    when 'max_time' then 'max_time_off'
    when 'budget' then 'budget_conscious'
    else plan_mode end;
  if plan_mode not in ('max_time_off','budget_conscious','balanced') then
    raise exception 'Invalid optimizer mode: %', plan_document->>'mode';
  end if;
  plan_status := coalesce(nullif(plan_document->>'status', ''), 'draft');
  if plan_status not in ('draft','selected','archived') then
    raise exception 'Invalid plan status: %', plan_status;
  end if;
  if jsonb_array_length(coalesce(plan_document->'opportunities', '[]'::jsonb)) > 200 then
    raise exception 'Too many opportunities in plan document';
  end if;

  target_plan_id := coalesce(nullif(plan_document->>'id', '')::uuid, gen_random_uuid());
  select household_id into existing_household_id from public.annual_plans where id = target_plan_id;
  if existing_household_id is not null and existing_household_id <> target_household_id then
    raise exception 'Plan not found in this household';
  end if;

  if plan_status = 'selected' then
    update public.annual_plans set status = 'archived'
     where household_id = target_household_id and calendar_year = plan_year
       and status = 'selected' and id <> target_plan_id;
  end if;

  insert into public.annual_plans(id, household_id, calendar_year, mode, status,
    annual_budget_eur, constraints, optimizer_inputs, optimizer_result, search_complete,
    score, total_calendar_days, total_leave_days_by_member, estimated_cost_eur,
    estimated_co2e_kg, generated_at, selected_at, created_by, updated_at)
  values (target_plan_id, target_household_id, plan_year, plan_mode, plan_status,
    nullif(plan_document->>'annualBudgetEur', '')::numeric,
    coalesce(plan_document->'constraints', '{}'::jsonb),
    coalesce(plan_document->'optimizerInputs', '{}'::jsonb),
    coalesce(plan_document->'optimizerResult', '{}'::jsonb),
    (plan_document->>'searchComplete')::boolean,
    nullif(plan_document->>'score', '')::numeric,
    greatest(0, coalesce((plan_document->>'totalCalendarDays')::integer, 0)),
    coalesce(plan_document->'totalLeaveDaysByMember', '{}'::jsonb),
    nullif(plan_document->>'estimatedCostEur', '')::numeric,
    nullif(plan_document->>'estimatedCo2eKg', '')::numeric,
    coalesce(nullif(plan_document->>'generatedAt', '')::timestamptz, now()),
    case when plan_status = 'selected' then now() end,
    auth.uid(), now())
  on conflict (id) do update set
    calendar_year = excluded.calendar_year, mode = excluded.mode, status = excluded.status,
    annual_budget_eur = excluded.annual_budget_eur, constraints = excluded.constraints,
    optimizer_inputs = excluded.optimizer_inputs, optimizer_result = excluded.optimizer_result,
    search_complete = excluded.search_complete, score = excluded.score,
    total_calendar_days = excluded.total_calendar_days,
    total_leave_days_by_member = excluded.total_leave_days_by_member,
    estimated_cost_eur = excluded.estimated_cost_eur,
    estimated_co2e_kg = excluded.estimated_co2e_kg,
    generated_at = excluded.generated_at,
    selected_at = case when excluded.status = 'selected'
                       then coalesce(public.annual_plans.selected_at, now()) end,
    updated_at = now()
  where public.annual_plans.household_id = target_household_id;

  if plan_document ? 'opportunities' then
    -- Accepted opportunities keep their trip link; replacing the candidate
    -- set must not orphan trips already created from this plan.
    delete from public.plan_opportunities
     where annual_plan_id = target_plan_id and status <> 'accepted';
    for row_item in select value from jsonb_array_elements(coalesce(plan_document->'opportunities', '[]'::jsonb)) loop
      opp_status := coalesce(nullif(row_item->>'status', ''), 'candidate');
      if opp_status not in ('candidate','accepted','rejected','saved') then
        raise exception 'Invalid opportunity status: %', opp_status;
      end if;
      if (row_item->>'endDate')::date < (row_item->>'startDate')::date then
        raise exception 'Opportunity end date precedes start date';
      end if;
      insert into public.plan_opportunities(
        id, annual_plan_id, household_id, title, destination_name, destination_country,
        chosen_destination, start_date, end_date, original_start_date, original_end_date,
        status, calendar_days, leave_days_by_member, school_days_affected,
        estimated_cost_eur, cost_confidence, estimated_co2e_kg, score, score_breakdown,
        rationale, source_anchors, travellers, position, decided_at, decided_by)
      values (
        coalesce(nullif(row_item->>'id', '')::uuid, gen_random_uuid()),
        target_plan_id, target_household_id,
        coalesce(nullif(trim(row_item->>'title'), ''), 'Vacation opportunity'),
        nullif(row_item->>'destinationName', ''),
        nullif(upper(row_item->>'destinationCountry'), ''),
        nullif(row_item->>'chosenDestination', ''),
        (row_item->>'startDate')::date, (row_item->>'endDate')::date,
        coalesce(nullif(row_item->>'originalStartDate', '')::date, (row_item->>'startDate')::date),
        coalesce(nullif(row_item->>'originalEndDate', '')::date, (row_item->>'endDate')::date),
        opp_status,
        nullif(row_item->>'calendarDays', '')::integer,
        coalesce(row_item->'leaveDaysByMember', '{}'::jsonb),
        nullif(row_item->>'schoolDaysAffected', '')::integer,
        nullif(row_item->>'estimatedCostEur', '')::numeric,
        case when row_item->>'costConfidence' in ('rough','researched','provider_quote')
             then row_item->>'costConfidence' else 'rough' end,
        nullif(row_item->>'estimatedCo2eKg', '')::numeric,
        nullif(row_item->>'score', '')::numeric,
        coalesce(row_item->'scoreBreakdown', '{}'::jsonb),
        row_item->>'rationale',
        coalesce(row_item->'sourceAnchors', '[]'::jsonb),
        coalesce(row_item->'travellers', '[]'::jsonb),
        coalesce((row_item->>'position')::integer, 0),
        case when opp_status in ('accepted','rejected','saved') then now() end,
        case when opp_status in ('accepted','rejected','saved') then auth.uid() end)
      on conflict (id) do update set
        title = excluded.title, destination_name = excluded.destination_name,
        destination_country = excluded.destination_country,
        chosen_destination = excluded.chosen_destination,
        start_date = excluded.start_date, end_date = excluded.end_date,
        status = excluded.status, calendar_days = excluded.calendar_days,
        leave_days_by_member = excluded.leave_days_by_member,
        school_days_affected = excluded.school_days_affected,
        estimated_cost_eur = excluded.estimated_cost_eur,
        cost_confidence = excluded.cost_confidence,
        estimated_co2e_kg = excluded.estimated_co2e_kg,
        score = excluded.score, score_breakdown = excluded.score_breakdown,
        rationale = excluded.rationale, source_anchors = excluded.source_anchors,
        travellers = excluded.travellers, position = excluded.position,
        decided_at = coalesce(excluded.decided_at, public.plan_opportunities.decided_at),
        decided_by = coalesce(excluded.decided_by, public.plan_opportunities.decided_by),
        updated_at = now()
      where public.plan_opportunities.household_id = target_household_id
        and public.plan_opportunities.annual_plan_id = target_plan_id;
    end loop;
  end if;

  insert into public.audit_log(household_id, actor_user_id, action, entity_type, entity_id, metadata)
  values (target_household_id, auth.uid(), 'annual_plan.saved', 'annual_plan', target_plan_id,
          jsonb_build_object('calendar_year', plan_year, 'mode', plan_mode, 'status', plan_status));
  return target_plan_id;
end;
$$;
revoke all on function public.save_annual_plan(uuid,jsonb) from public, anon;
grant execute on function public.save_annual_plan(uuid,jsonb) to authenticated;

-- ---------------------------------------------------------------------------
-- accept_opportunity_as_trip (entitlement-gated, idempotent)
-- ---------------------------------------------------------------------------
create or replace function public.accept_opportunity_as_trip(
  target_opportunity_id uuid,
  trip_document jsonb default '{}'::jsonb
) returns uuid
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  opportunity public.plan_opportunities%rowtype;
  merged_document jsonb;
  new_trip_id uuid;
begin
  select * into opportunity from public.plan_opportunities
   where id = target_opportunity_id for update;
  if not found then raise exception 'Opportunity not found'; end if;
  if auth.uid() is null or not public.is_household_member(opportunity.household_id) then
    raise exception 'Household membership required';
  end if;
  if opportunity.trip_id is not null then
    return opportunity.trip_id;
  end if;
  if opportunity.status = 'rejected' then
    raise exception 'A rejected opportunity cannot be accepted; save it first';
  end if;

  merged_document := jsonb_build_object(
      'title', coalesce(nullif(opportunity.chosen_destination, ''),
                        nullif(opportunity.destination_name, ''), opportunity.title),
      'startDate', opportunity.start_date::text,
      'endDate', opportunity.end_date::text,
      'budgetEur', opportunity.estimated_cost_eur,
      'destinationSummary', coalesce(opportunity.chosen_destination, opportunity.destination_name),
      'travellers', opportunity.travellers,
      'isDetailed', true,
      'status', 'planning')
    || coalesce(trip_document, '{}'::jsonb);
  -- The opportunity's dates/title win over empty overrides, and acceptance
  -- always creates a detailed trip (gate applies) unless explicitly opted out.
  if nullif(merged_document->>'title', '') is null then
    merged_document := jsonb_set(merged_document, '{title}', to_jsonb(opportunity.title));
  end if;

  new_trip_id := public.save_trip_atomic(opportunity.household_id, merged_document);

  update public.plan_opportunities
     set status = 'accepted', trip_id = new_trip_id,
         decided_at = now(), decided_by = auth.uid(), updated_at = now()
   where id = opportunity.id;

  insert into public.audit_log(household_id, actor_user_id, action, entity_type, entity_id, metadata)
  values (opportunity.household_id, auth.uid(), 'opportunity.accepted', 'plan_opportunity',
          opportunity.id, jsonb_build_object('trip_id', new_trip_id));
  return new_trip_id;
end;
$$;
revoke all on function public.accept_opportunity_as_trip(uuid,jsonb) from public, anon;
grant execute on function public.accept_opportunity_as_trip(uuid,jsonb) to authenticated;

-- ---------------------------------------------------------------------------
-- Trip sharing RPCs (hash-only tokens, owner-managed)
-- ---------------------------------------------------------------------------
create or replace function public.create_trip_share(
  target_trip_id uuid,
  share_email text,
  share_role text,
  share_token_hash text,
  expires_in_days integer default 30
) returns uuid
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  target_household_id uuid;
  share_id uuid;
begin
  target_household_id := public.trip_household_id(target_trip_id);
  if target_household_id is null or not public.is_household_owner(target_household_id) then
    raise exception 'Household owner permission required';
  end if;
  if share_role not in ('viewer','editor') then raise exception 'Invalid share role'; end if;
  if share_token_hash is null or share_token_hash !~ '^[0-9a-f]{64}$' then
    raise exception 'Invalid share token hash';
  end if;
  if share_email is not null and position('@' in share_email) <= 1 then
    raise exception 'A valid email is required';
  end if;
  insert into public.trip_shares(trip_id, household_id, shared_by, shared_with_email,
                                 role, token_hash, expires_at)
  values (target_trip_id, target_household_id, auth.uid(),
          nullif(lower(trim(share_email)), ''), share_role, share_token_hash,
          now() + make_interval(days => greatest(1, least(coalesce(expires_in_days, 30), 365))))
  returning id into share_id;
  return share_id;
end;
$$;

create or replace function public.accept_trip_share(share_token text)
returns uuid
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  share public.trip_shares%rowtype;
  current_email text;
begin
  if auth.uid() is null then raise exception 'Authentication required'; end if;
  if share_token is null or length(share_token) < 16 then
    raise exception 'Share link is invalid, expired, or already used';
  end if;
  select lower(email) into current_email from auth.users where id = auth.uid();
  select * into share from public.trip_shares
   where token_hash = public.sha256_hex(share_token)
     and accepted_at is null and revoked_at is null
     and (expires_at is null or expires_at > now())
   for update;
  if not found then raise exception 'Share link is invalid, expired, or already used'; end if;
  if share.shared_with_email is not null and share.shared_with_email <> current_email then
    raise exception 'Sign in with the invited email address';
  end if;
  update public.trip_shares
     set shared_with_user_id = auth.uid(), accepted_at = now(), token_hash = null
   where id = share.id;
  return share.trip_id;
end;
$$;

create or replace function public.revoke_trip_share(share_id uuid)
returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare target_household_id uuid;
begin
  select household_id into target_household_id from public.trip_shares where id = share_id;
  if target_household_id is null or not public.is_household_owner(target_household_id) then
    raise exception 'Household owner permission required';
  end if;
  update public.trip_shares set revoked_at = now(), token_hash = null where id = share_id;
end;
$$;

revoke all on function public.create_trip_share(uuid,text,text,text,integer) from public, anon;
revoke all on function public.accept_trip_share(text) from public, anon;
revoke all on function public.revoke_trip_share(uuid) from public, anon;
grant execute on function public.create_trip_share(uuid,text,text,text,integer) to authenticated;
grant execute on function public.accept_trip_share(text) to authenticated;
grant execute on function public.revoke_trip_share(uuid) to authenticated;

-- ---------------------------------------------------------------------------
-- Stripe webhook recording + credits: SERVICE ROLE ONLY.
-- The webhook handler must verify the Stripe signature and that the session
-- amount is EUR 10.00 before calling; this function re-checks the amount.
-- Idempotent on stripe_checkout_session_id.
-- ---------------------------------------------------------------------------
create or replace function public.record_stripe_payment(
  target_household_id uuid,
  payer_user_id uuid,
  checkout_session_id text,
  payment_intent_id text,
  customer_id text,
  amount_cents integer,
  payment_currency text default 'EUR'
) returns uuid
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare payment_id uuid;
begin
  if amount_cents <> 1000 or upper(coalesce(payment_currency, 'EUR')) <> 'EUR' then
    raise exception 'Unexpected amount/currency for a detailed-trip payment';
  end if;
  if checkout_session_id is null or length(checkout_session_id) < 8 then
    raise exception 'Stripe checkout session id required';
  end if;
  if not exists (select 1 from public.households where id = target_household_id) then
    raise exception 'Household not found';
  end if;

  insert into public.payments(household_id, user_id, stripe_checkout_session_id,
    stripe_payment_intent_id, stripe_customer_id, amount_cents, currency, status, paid_at)
  values (target_household_id, payer_user_id, checkout_session_id, payment_intent_id,
          customer_id, amount_cents, 'EUR', 'paid', now())
  on conflict (stripe_checkout_session_id) do update set
    status = 'paid', paid_at = coalesce(public.payments.paid_at, now()),
    stripe_payment_intent_id = coalesce(excluded.stripe_payment_intent_id,
                                        public.payments.stripe_payment_intent_id)
  returning id into payment_id;

  if not exists (select 1 from public.trip_entitlements where payment_id = payment_id) then
    insert into public.trip_entitlements(household_id, source, payment_id, status)
    values (target_household_id, 'paid', payment_id, 'available');
  end if;

  insert into public.audit_log(household_id, actor_user_id, action, entity_type, entity_id, metadata)
  values (target_household_id, payer_user_id, 'payment.recorded', 'payment', payment_id,
          jsonb_build_object('amount_cents', amount_cents, 'currency', 'EUR'));
  return payment_id;
end;
$$;
revoke all on function public.record_stripe_payment(uuid,uuid,text,text,text,integer,text)
  from public, anon, authenticated;
grant execute on function public.record_stripe_payment(uuid,uuid,text,text,text,integer,text)
  to service_role;

create or replace function public.grant_trip_credit(
  target_household_id uuid,
  credit_source text default 'credit',
  expires_at timestamptz default null
) returns uuid
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare entitlement_id uuid;
begin
  if credit_source not in ('credit','admin_grant') then
    raise exception 'Invalid credit source';
  end if;
  insert into public.trip_entitlements(household_id, source, status, expires_at)
  values (target_household_id, credit_source, 'available', expires_at)
  returning id into entitlement_id;
  insert into public.audit_log(household_id, actor_user_id, action, entity_type, entity_id, metadata)
  values (target_household_id, null, 'entitlement.granted', 'trip_entitlement', entitlement_id,
          jsonb_build_object('source', credit_source));
  return entitlement_id;
end;
$$;
revoke all on function public.grant_trip_credit(uuid,text,timestamptz)
  from public, anon, authenticated;
grant execute on function public.grant_trip_credit(uuid,text,timestamptz) to service_role;

-- ---------------------------------------------------------------------------
-- GDPR export
-- ---------------------------------------------------------------------------
create or replace function public.export_household_data(target_household_id uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = public, pg_temp
as $$
declare result jsonb;
begin
  if auth.uid() is null or not public.is_household_member(target_household_id) then
    raise exception 'Household membership required';
  end if;

  select jsonb_build_object(
    'exported_at', now(),
    'exported_by', auth.uid(),
    'household', (select to_jsonb(h) from public.households h where h.id = target_household_id),
    'members', coalesce((select jsonb_agg(to_jsonb(m) order by m.created_at)
                            from public.household_members m
                           where m.household_id = target_household_id), '[]'::jsonb),
    'children', coalesce((select jsonb_agg(to_jsonb(c))
                             from public.children c
                            where c.household_id = target_household_id), '[]'::jsonb),
    'travel_profile', (select to_jsonb(p) from public.household_travel_profiles p
                        where p.household_id = target_household_id),
    'adult_leave_settings', coalesce((select jsonb_agg(to_jsonb(l))
                                         from public.adult_leave_settings l
                                        where l.household_id = target_household_id), '[]'::jsonb),
    'company_closures', coalesce((select jsonb_agg(to_jsonb(x))
                                     from public.company_closures x
                                    where x.household_id = target_household_id), '[]'::jsonb),
    'manual_constraints', coalesce((select jsonb_agg(to_jsonb(x))
                                       from public.manual_constraints x
                                      where x.household_id = target_household_id), '[]'::jsonb),
    'annual_plans', coalesce((select jsonb_agg(to_jsonb(p) order by p.created_at)
                                 from public.annual_plans p
                                where p.household_id = target_household_id), '[]'::jsonb),
    'plan_opportunities', coalesce((select jsonb_agg(to_jsonb(o) order by o.start_date)
                                       from public.plan_opportunities o
                                      where o.household_id = target_household_id), '[]'::jsonb),
    'trips', coalesce((select jsonb_agg(to_jsonb(t) order by t.start_date)
                          from public.trips t
                         where t.household_id = target_household_id), '[]'::jsonb),
    'trip_stops', coalesce((select jsonb_agg(to_jsonb(s))
                               from public.trip_stops s
                               join public.trips t on t.id = s.trip_id
                              where t.household_id = target_household_id), '[]'::jsonb),
    'transport_legs', coalesce((select jsonb_agg(to_jsonb(s))
                                   from public.transport_legs s
                                   join public.trips t on t.id = s.trip_id
                                  where t.household_id = target_household_id), '[]'::jsonb),
    'accommodations', coalesce((select jsonb_agg(to_jsonb(s))
                                   from public.accommodations s
                                   join public.trips t on t.id = s.trip_id
                                  where t.household_id = target_household_id), '[]'::jsonb),
    'trip_activities', coalesce((select jsonb_agg(to_jsonb(s))
                                    from public.trip_activities s
                                    join public.trips t on t.id = s.trip_id
                                   where t.household_id = target_household_id), '[]'::jsonb),
    'trip_travellers', coalesce((select jsonb_agg(to_jsonb(s))
                                    from public.trip_travellers s
                                    join public.trips t on t.id = s.trip_id
                                   where t.household_id = target_household_id), '[]'::jsonb),
    'trip_budget_items', coalesce((select jsonb_agg(to_jsonb(s))
                                      from public.trip_budget_items s
                                     where s.household_id = target_household_id), '[]'::jsonb),
    'research_shortlists', coalesce((select jsonb_agg(to_jsonb(s))
                                        from public.research_shortlists s
                                       where s.household_id = target_household_id), '[]'::jsonb),
    'booking_references', coalesce((select jsonb_agg(to_jsonb(s))
                                       from public.booking_references s
                                      where s.household_id = target_household_id), '[]'::jsonb),
    'carbon_estimates', coalesce((select jsonb_agg(to_jsonb(s))
                                     from public.carbon_estimates s
                                    where s.household_id = target_household_id), '[]'::jsonb),
    'trip_shares', coalesce((select jsonb_agg(to_jsonb(s) - 'token_hash')
                                from public.trip_shares s
                               where s.household_id = target_household_id), '[]'::jsonb),
    'payments', coalesce((select jsonb_agg(to_jsonb(p) - 'stripe_checkout_session_id'
                                                  - 'stripe_payment_intent_id'
                                                  - 'stripe_customer_id')
                             from public.payments p
                            where p.household_id = target_household_id), '[]'::jsonb),
    'trip_entitlements', coalesce((select jsonb_agg(to_jsonb(e))
                                      from public.trip_entitlements e
                                     where e.household_id = target_household_id), '[]'::jsonb),
    'my_ai_conversations', coalesce((select jsonb_agg(to_jsonb(c))
                                        from public.ai_conversations c
                                       where c.household_id = target_household_id
                                         and c.user_id = auth.uid()), '[]'::jsonb),
    'my_ai_messages', coalesce((select jsonb_agg(to_jsonb(m) order by m.created_at)
                                   from public.ai_messages m
                                   join public.ai_conversations c on c.id = m.conversation_id
                                  where c.household_id = target_household_id
                                    and c.user_id = auth.uid()), '[]'::jsonb),
    'my_consents', coalesce((select jsonb_agg(to_jsonb(c))
                                from public.consents c
                               where c.user_id = auth.uid()), '[]'::jsonb)
  ) into result;
  return result;
end;
$$;
revoke all on function public.export_household_data(uuid) from public, anon;
grant execute on function public.export_household_data(uuid) to authenticated;

-- ---------------------------------------------------------------------------
-- GDPR account deletion (application data)
-- ---------------------------------------------------------------------------
create or replace function public.delete_account_data(confirmation text)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  caller uuid := auth.uid();
  deleted_households integer := 0;
  left_households integer := 0;
  blocking_household uuid;
begin
  if caller is null then raise exception 'Authentication required'; end if;
  if confirmation is distinct from 'DELETE' then
    raise exception 'Type DELETE to confirm account deletion';
  end if;

  -- Shared households where the caller is the only owner need a transfer or
  -- explicit household deletion first; never orphan other members' data.
  select hm.household_id into blocking_household
    from public.household_members hm
   where hm.user_id = caller and hm.role = 'owner'
     and exists (select 1 from public.household_members other
                  where other.household_id = hm.household_id and other.user_id <> caller)
     and not exists (select 1 from public.household_members other_owner
                      where other_owner.household_id = hm.household_id
                        and other_owner.role = 'owner' and other_owner.user_id <> caller)
   limit 1;
  if blocking_household is not null then
    raise exception 'Promote another owner or delete the shared household before deleting your account';
  end if;

  -- Households where the caller is the sole member are deleted entirely
  -- (cascades trips, plans, payments, entitlements, shares, ...).
  with doomed as (
    select h.id from public.households h
    join public.household_members hm on hm.household_id = h.id and hm.user_id = caller
    where not exists (select 1 from public.household_members other
                       where other.household_id = h.id and other.user_id <> caller)
  ), removed as (
    delete from public.households where id in (select id from doomed) returning id
  )
  select count(*) into deleted_households from removed;

  -- Leave remaining (shared) households.
  with removed as (
    delete from public.household_members where user_id = caller returning id
  )
  select count(*) into left_households from removed;

  delete from public.ai_conversations where user_id = caller;
  delete from public.consents where user_id = caller;
  delete from public.trip_shares where shared_with_user_id = caller or shared_by = caller;
  delete from public.household_invitations where created_by = caller;
  -- Financial records in surviving households are retained with the payer
  -- anonymised (legal retention); audit entries are anonymised, not erased.
  update public.payments set user_id = null where user_id = caller;
  update public.audit_log set actor_user_id = null where actor_user_id = caller;

  return jsonb_build_object(
    'deleted_households', deleted_households,
    'left_households', left_households,
    'auth_user_deletion', 'pending: delete the auth.users row via the Supabase service-role admin API to finish erasure'
  );
end;
$$;
revoke all on function public.delete_account_data(text) from public, anon;
grant execute on function public.delete_account_data(text) to authenticated;
