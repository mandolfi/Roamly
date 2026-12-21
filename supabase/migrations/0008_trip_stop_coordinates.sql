-- Persist map coordinates for each stop and keep atomic trip saving in sync.
alter table public.trip_stops add column if not exists latitude double precision;
alter table public.trip_stops add column if not exists longitude double precision;

-- Atomic replacement of a household trip and its child records.
create or replace function public.save_household_trip(target_household_id uuid, trip_document jsonb)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  target_trip_id uuid;
  stop_row jsonb;
  leg_row jsonb;
  item_row jsonb;
  new_stop_id uuid;
  stop_map jsonb := '{}'::jsonb;
  from_id uuid;
  to_id uuid;
  mapped_stop uuid;
begin
  if auth.uid() is null or not public.is_household_member(target_household_id) then
    raise exception 'Household membership required';
  end if;
  if jsonb_typeof(trip_document) <> 'object' then raise exception 'Trip document must be an object'; end if;
  if nullif(trim(trip_document->>'title'),'') is null then raise exception 'Trip title is required'; end if;
  if (trip_document->>'endDate')::date < (trip_document->>'startDate')::date then raise exception 'Trip end date precedes start date'; end if;

  target_trip_id := coalesce(nullif(trip_document->>'id','')::uuid,gen_random_uuid());
  insert into public.trips(id,household_id,title,start_date,end_date,budget_eur,currency,status,created_by,updated_at)
  values(target_trip_id,target_household_id,trim(trip_document->>'title'),(trip_document->>'startDate')::date,
    (trip_document->>'endDate')::date,coalesce((trip_document->>'budgetEur')::numeric,0),'EUR','draft',auth.uid(),now())
  on conflict(id) do update set title=excluded.title,start_date=excluded.start_date,end_date=excluded.end_date,
    budget_eur=excluded.budget_eur,updated_at=now()
  where public.trips.household_id=target_household_id;

  if not exists(select 1 from public.trips where id=target_trip_id and household_id=target_household_id) then
    raise exception 'Trip not found in this household';
  end if;

  delete from public.transport_legs where trip_id=target_trip_id;
  delete from public.accommodations where trip_id=target_trip_id;
  delete from public.trip_activities where trip_id=target_trip_id;
  delete from public.trip_stops where trip_id=target_trip_id;

  for stop_row in select value from jsonb_array_elements(coalesce(trip_document->'stops','[]'::jsonb)) loop
    new_stop_id:=gen_random_uuid();
    stop_map:=stop_map || jsonb_build_object(stop_row->>'id',new_stop_id::text);
    insert into public.trip_stops(id,trip_id,name,country_code,arrival_date,departure_date,position,notes,latitude,longitude)
    values(new_stop_id,target_trip_id,stop_row->>'name',nullif(stop_row->>'countryCode',''),
      nullif(stop_row->>'arrivalDate','')::date,nullif(stop_row->>'departureDate','')::date,
      coalesce((stop_row->>'position')::integer,0),stop_row->>'notes',
      nullif(stop_row->>'latitude','')::double precision,nullif(stop_row->>'longitude','')::double precision);
  end loop;

  for leg_row in select value from jsonb_array_elements(coalesce(trip_document->'transportLegs','[]'::jsonb)) loop
    from_id:=nullif(stop_map->>(leg_row->>'fromStopId'),'')::uuid;
    to_id:=nullif(stop_map->>(leg_row->>'toStopId'),'')::uuid;
    if from_id is not null and to_id is not null and from_id<>to_id then
      insert into public.transport_legs(trip_id,from_stop_id,to_stop_id,mode,distance_km,estimated_cost_eur,travellers,vehicle_occupancy,fuel_type,position)
      values(target_trip_id,from_id,to_id,leg_row->>'mode',coalesce((leg_row->>'distanceKm')::numeric,0),
        coalesce((leg_row->>'estimatedCostEur')::numeric,0),greatest(1,coalesce((leg_row->>'travellers')::integer,1)),
        nullif(leg_row->>'vehicleOccupancy','')::integer,leg_row->>'fuelType',coalesce((leg_row->>'position')::integer,0));
    end if;
  end loop;

  for item_row in select value from jsonb_array_elements(coalesce(trip_document->'accommodations','[]'::jsonb)) loop
    mapped_stop:=nullif(stop_map->>(item_row->>'stopId'),'')::uuid;
    if mapped_stop is not null then
      insert into public.accommodations(trip_id,stop_id,name,check_in,check_out,estimated_total_eur,booking_status,booking_url,notes)
      values(target_trip_id,mapped_stop,item_row->>'name',nullif(item_row->>'checkIn','')::date,nullif(item_row->>'checkOut','')::date,
        coalesce((item_row->>'estimatedTotalEur')::numeric,0),coalesce(item_row->>'bookingStatus','idea'),item_row->>'bookingUrl',item_row->>'notes');
    end if;
  end loop;

  for item_row in select value from jsonb_array_elements(coalesce(trip_document->'activities','[]'::jsonb)) loop
    mapped_stop:=nullif(stop_map->>(item_row->>'stopId'),'')::uuid;
    if mapped_stop is not null then
      insert into public.trip_activities(trip_id,stop_id,activity_date,title,category,estimated_cost_eur,booking_url,notes)
      values(target_trip_id,mapped_stop,nullif(item_row->>'date','')::date,item_row->>'title',
        coalesce(item_row->>'category','other'),coalesce((item_row->>'estimatedCostEur')::numeric,0),item_row->>'bookingUrl',item_row->>'notes');
    end if;
  end loop;
  return target_trip_id;
end;
$$;

revoke all on function public.save_household_trip(uuid,jsonb) from public, anon;
grant execute on function public.save_household_trip(uuid,jsonb) to authenticated;
