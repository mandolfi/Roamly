# Year first, trips later: destination ideas inside the planner

## Why
Families first sketch the year (periods and dates), collect a few destination ideas per period,
and only later plan each trip in detail. The old flow left the calendar for a separate search page
and turned the first chosen card into a full trip.

## Decisions
- The agent search runs inside the planner's side panel. The separate search page is gone
  (old links redirect to the planner with that period open).
- Each period has one idea board (a stored `DestinationSearch`). Its first agent run counts as one
  of the yearly searches; later runs on the same board are tweaks (10 free, 30 with the pass).
- Each proposal can be saved as an idea (☆) or dismissed (never proposed again). Families can also
  add their own idea by name (geocoded when possible). Saving costs nothing.
- Several ideas per period. "Choose" fixes the destination on the period: it creates a trip with
  status "scelto" and stays in the planner. Detailed planning starts only from "Plan the trip".
- Period status shown in the panel and the List view: free, ideas, destination chosen, planned.
  The calendar marks periods that have saved ideas.
- New UI text is in English; the full IT/DE translation comes at the end.

## Approaches considered
1. Board inside the side panel (picked): no page change, the calendar stays visible.
2. Modal over the planner: more room for cards, but hides the calendar.
3. Keep the separate page and only add "save idea": least work, but keeps the page switch the user disliked.
