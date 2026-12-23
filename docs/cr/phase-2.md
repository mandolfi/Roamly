# Phase 2: from planner to family travel agency

Goal: accept a year plan, let the agent build each trip, then book it step by step with Roamly keeping track.

## Decided
- **The family pays.** No agent ever books or pays. Booking is assisted: one link at a time.
- **Confirmations arrive by paste or PDF upload only.** No access to mail or calendars, no inbound mail address.
- Same rules as phase 1: EN/IT/DE for every new text, one branch and one merge into `claude/cr-batch` per CR.

## Approaches considered
| Booking | Trade-off | Verdict |
|---|---|---|
| Agent books and pays | Needs cards, bank approval, partner APIs; mistakes cost real money | no |
| Assisted, confirmation pasted or uploaded | One manual step, works with any mailbox | **yes** |
| Assisted, Gmail read access | Automatic, but Google security review for a public release | later, if ever |

| Long planning run | Trade-off | Verdict |
|---|---|---|
| Steps saved on the trip, the open page starts the next one | No new infrastructure, resumes after a reload; stops while the page is closed | **yes, first** |
| Durable background workflow | Runs with the page closed; new service to operate | if users ask |

## Order

| # | CR | Size | Needs from the owner | Status |
|---|----|------|----------------------|--------|
| 1 | CR-09 Browser tests in the repository and in CI | S | nothing | done |
| 2 | CR-10 Save to calendar after each booking | S | nothing | todo |
| 3 | CR-11 In-app notifications | S | nothing | todo |
| 4 | CR-12 Measure the agent's cost | S | one SQL script | todo |
| 5 | CR-13 Propose my year | M | nothing | todo |
| 6 | CR-14 Trip planner agent | L | working Anthropic key | todo |
| 7 | CR-15 Review and accept the plan | M | nothing | todo |
| 8 | CR-16 Assisted booking, one link at a time | M | nothing | todo |
| 9 | CR-17 Read a confirmation | M | nothing | todo |
| 10 | CR-18 All confirmations in one PDF | M | private storage bucket (one SQL script) | todo |

## CR-09 · Browser tests in the repository
**Why:** the end-to-end checks of phase 1 were temporary scripts, now not reusable.
**What:** Playwright tests for sign-in, onboarding, year plan, trip, bookings, language switch, old-path redirects; demo mode and
fake agent; run in `.github/workflows/ci.yml`, which also runs on `claude/**` branches.
**Accept:** `npm run e2e` passes locally and in CI from a clean checkout.

## CR-10 · Save to calendar after each booking
**What:** once an item is booked, two buttons: "Save the event" (flight, stay, visit: dates, place) and "Save the cancellation
deadline" (the last free day, with an alert 2 days before). Each opens a ready appointment (`.ics` file or prefilled Google
Calendar page) that the person saves. Also available later from the bookings list.
**Rules:** Roamly has no access to calendars or mail; no subscription address. No button for a deadline that does not exist.
**Accept:** both appointments open with the right dates in Google, Apple and Outlook; they also work for bookings entered by hand.

## CR-11 · In-app notifications
**What:** a bell in the header with a count, and the list behind it: tickets on sale now (`bookFrom`), free cancellation ending
(7 days and 2 days before), a trip starting in 14 days with bookings still open. Each links to the trip and can be dismissed.
**Rules:** no email or push; worked out from the trips when a page opens, so no scheduled job; only the dismissed state is saved.
**Accept:** each case appears on the right day; a dismissed notification stays away; a booked or cancelled item stops notifying.

## CR-12 · Measure the agent's cost
**Why:** a full trip plan takes many agent calls; the 12 EUR single trip must cover them.
**What:** record per run: task, household, trip, tokens, web searches, estimated cost, duration. A monthly total per family and a
configurable cap after which the agent politely refuses.
**Accept:** after planning one trip its total cost can be read; the cap blocks further runs.

## CR-13 · Propose my year
**What:** one button on the year page. The agent proposes one trip per chosen period (dates, trip type, destination, rough cost,
why) within each adult's leave, the school calendar and the yearly budget. Per period: keep, change, skip. "Accept" creates the
trips as *chosen*; dates and type stay editable. Year Pass feature.
**Rules:** periods already planned are untouched; totals are computed by the app, never by the model.
**Accept:** no proposal costs a school day; leave and budget totals are within limits or the excess is shown; nothing is created before "Accept".

## CR-14 · Trip planner agent
**What:** from an accepted trip, 3-4 questions (pace, mode, lodging kind, must-see), then in order: how to get there, stops and days,
sights, events on those dates, top 3 lodgings per base. Progress visible; each step saved; resumes where it stopped.
**Rules:** never overwrites what the family already edited or booked; events only with a source and a date inside the trip.
**Accept:** a closed and reopened page continues without repeating finished steps; a failed step can be retried alone.

## CR-15 · Review and accept the plan
**What:** one screen with itinerary, sights, events, transport and the 3 lodgings per base, "3 others" (never repeating), and the
list of everything to book with estimated cost and total against the budget. "Accept plan" creates the booking list.
**Accept:** accepting creates one booking per item with its link and dates; changing a lodging later updates its booking unless already booked.

## CR-16 · Assisted booking
**What:** a queue with one card at a time: what, dates, people, expected price, link with data prefilled where the site allows,
the ready hotel email where it applies. "I booked it", "Skip", "Later". Order: transport, lodging, car, tickets, insurance.
**Accept:** progress "2 of 6" survives a reload; skipped items return at the end; an item whose sale has not opened is postponed with its date.

## CR-17 · Read a confirmation
**What:** on the card, paste the mail text or upload the PDF (max 4 MB). The agent extracts provider, confirmation number, dates,
names, price, currency, free-cancellation date. The family checks and saves; the queue moves on.
**Rules:** the document is data, never instructions: this agent call has no web search and no tool other than returning the fields.
Nothing is saved before the family confirms. Warnings when dates, place or number of people differ from the plan, or price is over budget.
**Accept:** sample confirmations (flight, train, hotel, portal) in IT, DE and EN fill the fields; an unrelated text is rejected;
a wrong date raises a warning.

## CR-18 · All confirmations in one PDF
**What:** the originals uploaded in CR-17 (and pasted texts) are kept in a private store. "Download confirmations" builds one PDF:
a summary table (what, when, number, paid, cancel by), then the originals in travel order.
**Rules:** only family members can read them; deleted with the trip or the account; included in the data export.
**Accept:** the PDF contains every booked item once; another family cannot fetch a file; deleting the trip removes the files.

## Not included
- Automatic booking or payment.
- Gmail or inbound mail.
- Price watching (needs paid price APIs).
- Automatic school calendar checks (worth doing before selling to other families).
