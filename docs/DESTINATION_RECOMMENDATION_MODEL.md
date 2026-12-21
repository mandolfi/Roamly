# Annual destination recommendation model

**Status (2026-12-21):** deterministic seed-catalogue ranking; the extended
travel profile (migration 0010: interests, avoid lists, driving limits,
climate, with/without children, per-trip budget) is the input contract for
the next iteration. No live price/weather/crowding data feeds the ranking
yet, and the rough opportunity cost must never be used to claim one
destination is cheaper than another (ADR-007).

## Purpose
Rank destination ideas against a selected annual-planner opportunity and the household travel profile. Recommendations are advisory; they never select or book a destination.

## Current signals
The deterministic ranking in `src/domain/planner/recommendations.ts` uses:
- Season of the opportunity start date: +2 when the destination catalog marks the season as suitable.
- Matching preferred trip styles: +3 per matching style.
- Matching annual intention for the season: +4 per matching style.
- At least one preferred transport mode supported by the destination: +1.
- At least one preferred accommodation type represented by the destination: +2.
- Matching travel pace: +1.
- Destination or country on wishlist: +8.
- Destination or country already visited: -12.

Results are sorted by score, then alphabetically. The UI shows the first two suggestions and up to two short reasons. Visited destinations remain visible but are ranked lower.

## Important limits
- The current catalog is a small curated seed for Germany, Italy, Austria, Switzerland and the Netherlands. It is not a comprehensive destination database.
- Seasonal suitability and compatibility tags are editorial metadata, not forecasts or guarantees.
- No live airfare, rail fare, hotel rate, crowding, weather or route availability is fetched by this ranking function.
- The annual opportunity cost is a rough household planning estimate. It is not a destination-specific quote and must not be used to claim that one suggested destination is cheaper than another.
- The travel-profile comfort/budget level is stored, but is not yet used to rank destinations because comparable destination price data is not connected.
- Destination suggestions do not override the optimizer's leave, overlap or annual-budget constraints.

## Next data integrations
1. Add source-backed seasonal and school-calendar coverage for the supported regions.
2. Add a research layer that fetches dated transport and accommodation price ranges for a selected opportunity, household size and departure city.
3. Record source, retrieval timestamp, currency, travel dates, party assumptions and exclusions for every price range.
4. Only then add a transparent budget-fit comparison between destinations.
5. Add crowding/seasonality indicators with methodology and freshness metadata.

## Tests
Vitest covers wishlist boosts, visited-place downranking, accommodation and pace preferences, and annual-intention/style matching.
