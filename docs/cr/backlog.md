# Change requests: backlog

Collected from the first real use (December 2026). Order = development order.
Each CR is merged into `claude/cr-batch`; one production deploy at the end (main deploys automatically).

| # | CR | Size | Status |
|---|----|------|--------|
| 1 | CR-06 Custom dates inside a period | M | done |
| 2 | CR-07 Tell the agent what you want (mode, travel time, budget) | M | done |
| 3 | CR-01a Comparable lodging (total, budget, map, 4 perks, links) | M | done |
| 4 | CR-05a How we get there: plane / train / car scenarios | L | done |
| 5 | CR-03 Book direct and save | M | done |
| 6 | CR-02 Destination photos | M | done |
| 7 | CR-01b More platforms and "search this area" | M | done |
| 8 | CR-05b/c Car as adventure, booking reminders, night trains | L | done |
| 9 | CR-04 Three languages: English (default), Italian, German | L | done |
| 10 | CR-08 Verify Italian 2027 school calendars | S | done |

## CR-06 · Custom dates inside a period
**Problem:** only fixed variants (one week, two weeks); the family cannot pick the length, e.g. 4 nights in Madrid at Whitsun.
**Proposal:** a "Custom" variant in the period panel: nights − n +, start ◀ day ▶; or pick start and end in the calendar inside the
selected period. Leave days per adult, school days lost and rough budget update live. Slight overflow outside the period allowed with
clear warnings. Trip dates editable on the trip overview with the same checks; lodging nights and days follow, with a warning when a
booked lodging no longer covers the dates.
**Accept:** (1) 4 nights at Whitsun with any start, numbers updated; (2) agent uses those dates; (3) editing a trip's dates updates budget/days and warns about lodging.

## CR-07 · Tell the agent what you want
**Problem:** no way to say how you want to travel or your limits.
**Proposal:** before "Find 3 ideas": travel modes (any, plane, train, car, car with stops; multi-select), max travel time (3/5/8 h/any),
max budget (optional), trip type, free text. The agent follows them; results over budget or travel time are dropped. Chosen mode shown
first on each proposal. Preferences remembered as family defaults. New tweaks "Easier by train", "No flights".
**Accept:** (1) "Train, max 8 h" never returns a flight-only or >8 h train destination; (2) budget cap respected; (3) prefilled next time.

## CR-01a · Comparable lodging
**Problem:** lodging proposals show only a small per-night price, are not on the map, have no link.
**Proposal:** stay total in big ("~2,520 € · 9 nights") with per-night below; badge vs family lodging budget (within / +15 % / over);
sort by total or distance; lodging on the trip map (🛏), card ↔ marker highlight; "Open site"; only 4 perks: breakfast, parking, pool,
free cancellation, with "?" when unknown; prefilled "Search on Booking / Airbnb / Vrbo…" buttons (city, dates, adults, children ages).
The exact price, once entered, replaces the estimate in the budget.
**Accept:** total and budget badge on every proposal; every proposal with coordinates on the map; working link; sortable by price.

## CR-05a · How we get there
**Problem:** no help choosing plane, train or car. What counts: duration and cost. The car is also an adventure (stops on the way).
**Proposal:** three side-by-side scenarios with door-to-door duration and family cost (plane: fares, luggage, transfers; train: family
fares; car: fuel, tolls, vignettes AT/CH/SI, plus nights on the way). Car shows what you gain (towns on the way) and the extra days.
Prefilled search buttons (Google Flights, Skyscanner, DB, ÖBB, Trenitalia, Italo, Trainline, Google Maps). Choosing a scenario updates
budget and bookings to do.
**Accept:** Munich → Rome shows the three scenarios; choosing one updates budget and bookings; search buttons carry dates and passengers.

## CR-03 · Book direct and save
**Proposal:** official site for every hotel; direct vs portal price when both are visible ("you save ~180 €"), never invented;
"Ask for a direct offer" opens a ready mail (hotel's language, dates, family, portal price seen); entered offers marked "direct offer".
**Accept:** official link when it exists; saving shown when both prices exist; the mail is complete and in the right language.

## CR-02 · Destination photos
**Proposal:** curated library of the most common destinations for DE/AT/IT families, one photo per country as fallback, trip-type photo
last. Matched by coordinates (nearest library place within ~40 km), credits shown.
**Accept:** Rome shows Rome; a small Tuscan village shows Tuscany/Italy; unknown shows the type photo; every photo credited.

## CR-01b · More platforms and "search this area"
**Proposal:** the agent searches on purpose across Booking, Airbnb, Vrbo/FeWo-direkt, Agriturismo.it, Pincamp/Camping.info and official
sites, showing "seen on". Moving/zooming the trip map shows "Search lodging in this area": new proposals only inside the box (checked by
coordinates), never repeating earlier ones. Too large an area asks to zoom in.

## CR-05b/c · Car as adventure, reminders, night trains
**Proposal:** car scenario with agent-proposed stopovers and nights on the way ("outbound with stops, return direct"), costs and days
updated; booking-window reminders (e.g. DB opens ~6 months ahead); night trains (Nightjet) in the train scenario.

## CR-04 · Three languages
**Proposal:** all screens, errors, mails and PDFs in EN/IT/DE. First visit: browser language if EN/IT/DE, else English; choice saved
on the account. The agent answers in the chosen language (saved content stays as created). Kids mission language selectable.
Locale formats. English paths (/year, /trips, /pricing) with redirects from the old ones. A test fails the build on a missing key.

## CR-08 · Italian 2027 school calendars
Verify the 2026/27 and 2027/28 regional calendars against official sources and mark them verified.

## Phase 2
CR-09 to CR-18 (year proposal, trip planner agent, assisted booking): see [phase-2.md](phase-2.md).
