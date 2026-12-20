# Travel price research: MVP integration decision

**Status: external research links implemented; provider API integration not connected.**

## Product requirement
For a selected opportunity and destination, research must use the departure city, exact dates, adult/child counts and transport preferences. Results must be dated and attributable to a source. Do not mix illustrative annual budget estimates with researched destination prices.

## Current implementation
The annual planner now builds three search links per destination suggestion:
- Transport: origin, destination, date range, party size and preferred modes.
- Accommodation: destination, date range, party size and cancellation-policy query.
- Activities: family activities and attractions for the destination and dates.

These open external search results. They are research shortcuts, not a live API quote, do not guarantee availability and do not write a price into the plan.

## Provider findings (checked 20 December 2026)
- Duffel exposes a self-serve flights API and published pay-as-you-go pricing. Its current pricing page lists $3 per confirmed order and 1% of order value for Managed Content; its help page explains the 1,500 searches per order allowance and $0.005 excess-search charge. The product is a booking-capable API, so adopting it would move Roamly closer to the later in-app booking model and introduce commercial, support and payment obligations. See https://duffel.com/pricing and https://help.duffel.com/hc/en-gb/articles/4412912264466-What-is-Excess-Search.
- Amadeus states that its self-service developer portal was decommissioned on 17 July 2026; its Enterprise API portal remains available by request. It is not a suitable default for a low-cost self-serve MVP. See https://developers.amadeus.com/.
- Accommodation supply is more gated and commonly partner/contract based. Do not assume Booking.com or Expedia access without approval and terms.

## Recommended sequence
1. Keep this first release on user-initiated external research links. This is consistent with the current no-direct-booking business model and avoids pretending that unsupported API credentials exist.
2. Add a provider-neutral server interface for date-stamped offers only after choosing a supplier and obtaining credentials/terms. Never expose API secrets to the browser.
3. For each offer, persist provider, retrieval timestamp, currency, total price, party composition, dates, inclusions, cancellation conditions and outbound booking URL.
4. Refresh selected offers before a user acts. Prices and availability can change.
5. Evaluate Duffel only if Roamly deliberately moves into flight booking. Evaluate accommodation partners separately; do not imply that one API covers all transport and lodging.

## Required safeguards
- Never show a live-price badge unless the supplier returned an offer with a retrieval timestamp.
- Never extrapolate a per-person price to a family total unless the provider's price semantics are explicit.
- Compare total family price, baggage, transfers, cancellation and payment conditions—not headline fare alone.
- Keep estimates visually separate from retrieved offers.
