# Travel price research: integration decision

**Status: external research links + persisted shortlists/booking references
implemented; no provider price API connected. No live prices are shown.**

## Product requirement
For a selected opportunity and destination, research uses the departure city,
exact dates, adult/child counts and transport preferences. Results must be
dated and attributable to a source. Illustrative annual budget estimates
(`cost_confidence = 'rough'`) are never mixed with researched prices.

## Current implementation
- External search links per destination/opportunity (transport, accommodation,
  activities): research shortcuts, not live quotes; they guarantee no
  availability and write no price into the plan.
- `research_shortlists` (migration 0010): user/AI-curated candidates per
  category (flight, train, car/campervan rental, accommodation, museum, zoo,
  safari, concert, festival, restaurant, event) with provider, URL, search
  query and status.
- `booking_references`: the user's record of an external option/booking —
  category, provider, URL, observed price with `price_observed_at` and
  `price_source` (a price without an observation timestamp is rejected by a
  CHECK constraint), status, cancellation deadline/policy. Confirmation
  codes (`external_reference`) are sensitive: never logged, never sent to AI
  providers.

## Provider findings (checked 20 December 2026)
- **Duffel** exposes a self-serve flights API with published pay-as-you-go
  pricing ($3 per confirmed order, 1% Managed Content; 1,500 searches per
  order included, $0.005 excess search). It is booking-capable: adopting it
  moves Roamly toward in-app booking and adds commercial/support/payment
  obligations. Env: `DUFFEL_ACCESS_TOKEN` (only with a deliberate decision).
  https://duffel.com/pricing
- **Amadeus** decommissioned its self-service developer portal on
  17 July 2026; enterprise access is by request. Not a suitable default for
  a low-cost MVP. `AMADEUS_*` env vars are documented for completeness only.
  https://developers.amadeus.com/
- **Ticketmaster** (`TICKETMASTER_API_KEY`) is the candidate for
  concerts/events discovery; coverage and affiliate terms to confirm.
- **Accommodation** supply (Booking.com, Expedia, …) is partner/contract
  gated. Do not assume access without approval and terms
  (`BOOKING_AFFILIATE_ID`, `EXPEDIA_API_KEY` stay empty until then).

## Recommended sequence
1. Ship on user-initiated external research links + shortlists/booking
   references. Consistent with the no-autonomous-booking model (ADR-004/005).
2. Add a provider-neutral server adapter for date-stamped offers only after
   choosing a supplier and obtaining credentials/terms. Secrets server-only.
3. Persist every offer with provider, retrieval timestamp, currency, total
   price, party composition, dates, inclusions, cancellation conditions and
   outbound URL (the `booking_references` shape).
4. Refresh selected offers before a user acts; prices/availability change.
5. Evaluate Duffel only if Roamly deliberately enters flight booking;
   evaluate accommodation partners separately — no single API covers all
   transport and lodging.

## Required safeguards
- Never show a live-price badge unless a supplier returned an offer with a
  retrieval timestamp.
- Never extrapolate a per-person price to a family total unless the
  provider's price semantics are explicit.
- Compare total family price, baggage, transfers, cancellation and payment
  conditions — not headline fare alone.
- Keep estimates visually and structurally separate from retrieved offers.
- Affiliate/commission relationships, if any, are disclosed and must not
  bias ranking (PRD §7).
