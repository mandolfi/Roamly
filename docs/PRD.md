# Roamly — Product Requirements Document

**Version:** 1.0  
**Status:** Working baseline

## 1. Vision

Roamly helps households plan their annual time off and turn selected opportunities into memorable trips. It combines family availability, public and school holidays, leave allowances, budgets and travel preferences in one coherent experience.

The product should feel like a joyful travel companion, not a spreadsheet.

## 2. Target users

1. Families with children (primary).
2. Couples without children.
3. Solo travellers.

A household can contain multiple adults and children. Adults have independent leave allowances and availability. A trip may include only some household members while others remain at home or work.

## 3. Initial markets and languages

- Markets: Germany, Italy, Austria, Switzerland and the Netherlands.
- Product languages: English (default), Italian and German.
- Sign-in: Google SSO.

## 4. Core product modules

### 4.1 My Year
- Annual calendar with national, regional and relevant local public holidays.
- Official school holiday periods based on each child's school type and region.
- Company closure periods and manually entered constraints.
- Individual adult leave allowance, planned leave and remaining balance.
- Household view showing who is available on each date.

### 4.2 Travel Profile
- Household members and their availability.
- Children's age/date-of-birth data and school context (collect the minimum needed).
- Previously visited destinations, wishlist and travel preferences.
- Annual intentions, e.g. summer beach holiday, mountains/agriturismo or city break.
- Household and per-trip budgets.

### 4.3 Vacation Opportunities
- Generate candidate date windows from weekends, public holidays, school closures and leave allowance.
- Show calendar days away, leave days used per adult, school days affected, estimated budget and estimated CO₂e.
- Initial annual cost estimates may be rounded to approximately €100 and must be labelled as estimates.
- Offer alternative destinations proactively, considering seasonality, crowding, costs, connections and profile preferences.

### 4.4 Annual optimizer
Offer three modes:
- Maximum time off.
- Budget conscious.
- Balanced.

The optimizer proposes a compatible set of trips under each adult's leave allowance, household budget and date-conflict constraints. It must explain trade-offs. Users review and accept or reject suggestions; the system never commits on their behalf.

### 4.5 AI Travel Advisor
- Conversational assistance for understanding options and trade-offs.
- Explain why an opportunity or destination is suggested.
- Research and summarize options with traceable sources.
- Never autonomously book, pay, or make irreversible decisions.
- Never present unverified dates, prices, opening times or availability as facts.

### 4.6 Trip Planner
- Supports single-destination holidays and multi-stop road trips.
- Supports multiple countries and mixed modes of transport.
- Visual map and destination photography are primary; a day-by-day list/grid is a useful companion.
- Each day can contain destinations, stops, travel legs, accommodation, activities and notes.
- Users can add, remove, reorder and edit days/stops.
- Show distance, travel time, budget and transport alternatives where data is available.

### 4.7 Research and booking assistance
Initially research, shortlist and link to external booking providers. Cover flights, trains, car rental, accommodation, campervan/caravan, museums, zoos, safaris, concerts, festivals, restaurants and local events where reliable sources exist.

Direct in-app booking is a later phase requiring commercial partner/API agreements.

### 4.8 Sustainability
- Estimate trip CO₂e and per-person emissions.
- Compare car, train and plane where comparable data exists.
- Show assumptions, data source and uncertainty.
- Encourage lower-emission alternatives without blocking user choices.

### 4.9 Roamly Discovery
A proactive section for alternative destinations and less crowded periods/places, with reasons and supporting evidence. Do not equate low popularity with suitability without considering the household profile and season.

### 4.10 My Trips
Store chosen trips, itinerary, transport, accommodation, activities, planned/actual budget, external links, booking status and cancellation deadlines entered by the user.

## 5. Business model

- Annual planner and vacation-opportunity selection: free.
- First detailed trip: free.
- Each additional detailed trip: €10, pay per trip.
- No mandatory subscription in the initial model.
- Future booking commissions may supplement revenue, but must not bias recommendations.

## 6. UX and visual direction

- Large travel photography, visual maps and an inviting editorial feel.
- Palette: deep blue, sky blue, warm orange and green, on warm neutral backgrounds.
- Clear distinction between verified data, estimates and AI suggestions.
- Mobile-friendly, accessible and usable by multiple household members.

## 7. Technical direction

- Next.js App Router, React and TypeScript.
- Tailwind CSS and reusable accessible components.
- Supabase Postgres, authentication and storage (subject to provisioning).
- Vercel hosting, GitHub source control.
- AI and travel data providers behind server-side adapters.
- Deterministic calendar and optimization logic, independently tested.

## 8. Privacy and trust

- GDPR-oriented data minimization, export and deletion.
- Children do not need independent accounts.
- Protect household data with server-side authorization and database row-level security.
- Never expose service-role keys or provider secrets in browser code.
- Make data provenance and freshness visible.
- Obtain explicit user confirmation before changing plans or initiating any paid action.

## 9. MVP acceptance criteria

1. A user can create a household and configure adults, children, home location and leave allowances.
2. The user can set region/school context and see supported official holiday data with source/freshness metadata.
3. The app generates candidate vacation windows and calculates leave use separately per adult.
4. The user can compare the three optimization modes and understand the reasons behind suggestions.
5. The user can save a selected opportunity as a trip.
6. The trip planner supports a day-by-day outline and multiple stops.
7. Estimates and missing integrations are clearly labelled; no fake live data is shown.
8. The app is deployable on Vercel and works without optional provider credentials.

## 10. Explicitly out of scope for initial release

- Autonomous booking or payment to travel suppliers.
- Guaranteed coverage of every school district before data sources are validated.
- Social network or public sharing feed.
- Native iOS/Android apps.
