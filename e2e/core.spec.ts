import { readFileSync, writeFileSync } from "node:fs";
import { expect, test } from "@playwright/test";
import { buyYearPass, newFamily, newTrip, tab } from "./helpers";

test("year plan, trip and booking checklist", async ({ page }) => {
  const year = await newFamily(page);
  await buyYearPass(page, year);
  await newTrip(page, year);
  await tab(page, "Bookings");
  await page.click('button:has-text("Add the standard items")');
  await expect(page.getByText(/0 of [1-9]\d* booked/)).toBeVisible();
});

test("language switch is kept, old Italian paths redirect", async ({ page }) => {
  const year = await newFamily(page);
  await page.click('form button[value="it"]');
  await expect(page.getByRole("link", { name: "Il nostro anno" })).toBeVisible();
  await page.goto(`/anno/${year}`);
  await expect(page).toHaveURL(new RegExp(`/year/${year}$`));
  await expect(page.getByRole("link", { name: "Il nostro anno" })).toBeVisible();
});

test("a booked item offers the calendar appointments", async ({ page }) => {
  const year = await newFamily(page);
  await buyYearPass(page, year);
  await newTrip(page, year);
  await tab(page, "Bookings");
  await page.click('button:has-text("Add the standard items")');
  // Insurance covers the whole trip, so it always has a date.
  await page.locator("li", { has: page.locator('input[value="Travel insurance"]') }).getByRole("checkbox", { name: "Booked" }).check();
  await expect(page.getByText("Save the event")).toBeVisible();
  const href = await page.getByRole("link", { name: "Calendar file" }).first().getAttribute("href");
  await expect(page.getByText("Saved", { exact: true })).toBeVisible();
  const res = await page.request.get(href!);
  expect(res.headers()["content-type"]).toContain("text/calendar");
  expect(await res.text()).toContain("BEGIN:VEVENT");
});

test("a cancellation deadline shows as a notification until dismissed", async ({ page }) => {
  const year = await newFamily(page);
  await buyYearPass(page, year);
  await newTrip(page, year);
  await tab(page, "Bookings");
  await page.click('button:has-text("Add the standard items")');
  const row = page.locator("li", { has: page.locator('input[value="Travel insurance"]') });
  await row.getByRole("checkbox", { name: "Booked" }).check();
  const tomorrow = new Date(Date.now() + 86_400_000).toISOString().slice(0, 10);
  await row.getByLabel("Cancel by").fill(tomorrow);
  await expect(page.getByText("Saved", { exact: true })).toBeVisible();
  await page.goto("/notifications");
  const notice = page.getByText("Free cancellation of Travel insurance ends on");
  await expect(notice).toBeVisible();
  // The trip may be close enough for a second notice, so dismiss this card only.
  await page.locator("div.flex-wrap", { has: notice }).getByRole("button", { name: "Dismiss" }).click();
  await expect(notice).toHaveCount(0);
});

test("agent use is shown on the account", async ({ page }) => {
  const year = await newFamily(page);
  await newTrip(page, year);
  await page.goto("/account");
  await expect(page.getByText(/Agent use this month: 1 runs/)).toBeVisible();
});

test("propose my year: nothing exists until the family accepts", async ({ page }) => {
  const year = await newFamily(page);
  await buyYearPass(page, year);
  await page.goto(`/year/${year}/plan`);
  await page.getByRole("button", { name: "Propose my year" }).click();
  await expect(page.getByRole("button", { name: "Accept the plan" })).toBeVisible();
  await page.goto("/trips");
  await expect(page.locator('a[href^="/trips/"]')).toHaveCount(0);
  await page.goto(`/year/${year}/plan`);
  await page.getByRole("button", { name: "Accept the plan" }).click();
  await page.waitForURL("**/trips");
  await expect(page.locator('a[href^="/trips/"]').first()).toBeVisible();
});

test("the trip planner fills the trip step by step and keeps it", async ({ page }) => {
  const year = await newFamily(page);
  await buyYearPass(page, year);
  await newTrip(page, year);
  await page.getByRole("button", { name: "Plan with the agent" }).click();
  await page.getByRole("button", { name: "Plan my trip" }).click();
  await expect(page.getByText("The plan is ready.")).toBeVisible();
  await page.reload();
  await expect(page.getByText("The plan is ready.")).toBeVisible();
  await tab(page, "What to see");
  await expect(page.getByRole("link", { name: "Festa di paese" })).toBeVisible();
  await tab(page, "Lodging");
  await expect(page.locator('[id^="lodg-"]')).toHaveCount(3);
});

test("accepting the reviewed plan creates the booking list", async ({ page }) => {
  const year = await newFamily(page);
  await buyYearPass(page, year);
  await newTrip(page, year);
  await page.getByRole("button", { name: "Plan with the agent" }).click();
  await page.getByRole("button", { name: "Plan my trip" }).click();
  await page.getByRole("link", { name: "Review and accept" }).click();
  await expect(page.getByRole("radio")).toHaveCount(3);
  await page.getByRole("button", { name: "Show 3 others" }).click();
  await expect(page.getByRole("button", { name: "Show 3 others" })).toBeEnabled();
  await page.getByRole("button", { name: "Accept the plan" }).click();
  await page.waitForURL("**tab=bookings");
  await expect(page.locator('input[value^="Lodging "]')).toHaveCount(1);
  await expect(page.locator('input[value="Travel insurance"]')).toHaveCount(1);
});

test("assisted booking keeps its progress", async ({ page }) => {
  const year = await newFamily(page);
  await buyYearPass(page, year);
  await newTrip(page, year);
  await tab(page, "Bookings");
  await page.click('button:has-text("Add the standard items")');
  await expect(page.getByText("Saved", { exact: true })).toBeVisible();
  await page.getByRole("link", { name: "Book one at a time" }).click();
  await expect(page.getByText(/^0 of \d+ booked$/)).toBeVisible();
  const first = await page.getByRole("heading", { level: 2 }).textContent();
  await page.getByRole("button", { name: "Skip" }).click();
  await expect(page.getByRole("heading", { level: 2 })).not.toHaveText(first!);
  await page.getByRole("button", { name: "I booked it" }).click();
  await expect(page.getByText(/^1 of \d+ booked$/)).toBeVisible();
  await page.waitForLoadState("networkidle");
  await page.reload();
  await expect(page.getByText(/^1 of \d+ booked$/)).toBeVisible();
});

test("a pasted confirmation is checked before anything is saved", async ({ page }) => {
  const year = await newFamily(page);
  await buyYearPass(page, year);
  await newTrip(page, year);
  await tab(page, "Bookings");
  await page.click('button:has-text("Add the standard items")');
  await expect(page.getByText("Saved", { exact: true })).toBeVisible();
  await page.getByRole("link", { name: "Book one at a time" }).click();
  await page.waitForURL("**/book");
  await page.getByText("I have the confirmation: read it").click();
  await page.getByLabel("Confirmation text").fill("Shopping list: bread");
  await page.getByRole("button", { name: "Read it" }).click();
  await expect(page.getByText("This does not look like a booking confirmation.")).toBeVisible();
  await page.getByLabel("Confirmation text").fill(`Booking confirmation. Number: AB12345. Date ${year}-12-20. Total 80 EUR`);
  await page.getByRole("button", { name: "Read it" }).click();
  await expect(page.getByText(/does not fit this booking/)).toBeVisible();
  await expect(page.getByText(/^0 of \d+ booked$/)).toBeVisible();
  await page.getByRole("button", { name: "Save as booked" }).click();
  await expect(page.getByText(/^1 of \d+ booked$/)).toBeVisible();
});

test("the confirmations come as one PDF, only for the family", async ({ page, browser }) => {
  const year = await newFamily(page);
  await buyYearPass(page, year);
  await newTrip(page, year);
  await tab(page, "Bookings");
  await page.click('button:has-text("Add the standard items")');
  await expect(page.getByText("Saved", { exact: true })).toBeVisible();
  await page.getByRole("link", { name: "Book one at a time" }).click();
  await page.waitForURL("**/book");
  await page.getByText("I have the confirmation: read it").click();
  await page.getByLabel("Confirmation text").fill("Booking confirmation. Number: ZZ999999. 80 EUR");
  await page.getByRole("button", { name: "Read it" }).click();
  await page.getByRole("button", { name: "Save as booked" }).click();
  await expect(page.getByText(/^1 of \d+ booked$/)).toBeVisible();
  const url = page.url().replace(/book$/, "confirmations");
  const pdf = await page.request.get(url);
  expect(pdf.headers()["content-type"]).toBe("application/pdf");
  expect((await pdf.body()).subarray(0, 5).toString()).toBe("%PDF-");
  const other = await browser.newPage();
  await newFamily(other);
  expect((await other.request.get(url)).status()).toBe(404);
  await other.close();
});

test("trips can be planned or removed from the year list", async ({ page }) => {
  const year = await newFamily(page);
  await buyYearPass(page, year);
  const path = await newTrip(page, year);
  await page.goto(`/year/${year}`);
  await page.getByRole("link", { name: /Our trips \(1\)/ }).click();
  await page.waitForURL("**/trips");
  await page.getByRole("link", { name: "Plan trip" }).click();
  await expect(page.getByRole("button", { name: "Plan my trip" })).toBeVisible();
  expect(new URL(page.url()).pathname).toBe(path);
  await page.goto(`/year/${year}`);
  await page.getByRole("button", { name: "List" }).click();
  page.once("dialog", (d) => d.accept());
  await page.getByRole("button", { name: "Remove" }).click();
  await expect(page.getByRole("link", { name: /Our trips \(0\)/ })).toBeVisible();
  // The period is open again: the idea can be chosen or dropped.
  await page.goto(`/year/${year}`);
  await expect(page.locator('aside button:has-text("Choose this destination")').first()).toBeVisible();
  await expect(page.locator('aside a:has-text("Plan the trip")')).toHaveCount(0);
});

test("a lodging of one's own has an address, a cancellation rule and distances", async ({ page }) => {
  const year = await newFamily(page);
  await buyYearPass(page, year);
  await newTrip(page, year);
  await tab(page, "Lodging");
  await page.getByRole("button", { name: /^Create the base in/ }).click();
  await page.getByPlaceholder("Address or place").fill("Piazza Grande 1");
  await page.getByPlaceholder("Name (optional)").fill("Friends");
  await page.getByRole("button", { name: "Add place" }).click();
  await page.getByPlaceholder("Lodging you found yourself").fill("Albergo Prova");
  await page.getByPlaceholder("Address", { exact: true }).fill("Via Roma 12");
  await page.getByRole("button", { name: "Add", exact: true }).first().click();
  await expect(page.getByText(/km from Friends/)).toBeVisible();
  await page.getByLabel("Cancellation", { exact: true }).selectOption("no");
  await expect(page.getByText("Saved", { exact: true })).toBeVisible();
  await page.reload();
  await tab(page, "Lodging");
  await expect(page.getByLabel("Cancellation", { exact: true })).toHaveValue("no");
  await expect(page.getByText(/km from Friends/)).toBeVisible();
});

test("the status follows the choices, days show the weekday, a train gets links", async ({ page }) => {
  const year = await newFamily(page);
  await buyYearPass(page, year);
  await newTrip(page, year);
  await expect(page.getByText("Destination chosen, nothing planned yet.")).toBeVisible();
  await page.getByRole("button", { name: "Planned", exact: true }).click();
  await expect(page.getByText("Set by hand.")).toBeVisible();
  await page.getByRole("button", { name: "Back to automatic" }).click();
  await expect(page.getByText("Destination chosen, nothing planned yet.")).toBeVisible();
  await tab(page, "What to see");
  await page.getByPlaceholder("Add a place, e.g. Science Museum").fill("Museo");
  await page.getByRole("button", { name: "Add", exact: true }).click();
  await expect(page.locator("option", { hasText: /Day 1 · (Mon|Tue|Wed|Thu|Fri|Sat|Sun) / })).toHaveCount(1);
  await tab(page, "Bookings");
  await page.getByRole("button", { name: "Add the standard items" }).click();
  await page.locator("select").filter({ hasText: "Train" }).first().selectOption("treno");
  await expect(page.getByRole("button", { name: "Copy the details" })).toBeVisible();
  await expect(page.getByRole("link", { name: /Trainline/ })).toBeVisible();
});

test("a tour: half days, rental car or train between cities", async ({ page }) => {
  const year = await newFamily(page);
  await buyYearPass(page, year);
  const path = await newTrip(page, year);
  // The stand-in geocoder knows one spot only: the two cities are written into the demo data.
  const file = "/tmp/roamly-demo/db.json";
  const data = JSON.parse(readFileSync(file, "utf8"));
  const walk = (o: unknown) => {
    if (!o || typeof o !== "object") return;
    const x = o as Record<string, unknown>;
    if (x.destination && x.bases) {
      const city = (name: string, lat: number, lng: number, from: unknown, to: unknown) => ({ id: name, place: { name, lat, lng }, from, to, lodgings: [] });
      x.bases = [city("Stockholm", 59.33, 18.07, x.from, "2027-01-02"), city("Malmö", 55.6, 13.0, "2027-01-02", x.to)];
    }
    Object.values(x).forEach(walk);
  };
  walk(data);
  writeFileSync(file, JSON.stringify(data));
  await page.goto(path);
  await tab(page, "Getting there");
  await page.getByRole("button", { name: "Choose", exact: true }).first().click();
  await expect(page.getByText("Arrival and departure")).toBeVisible();
  await page.getByText("🚗 Rental car").locator("..").getByRole("button", { name: "Choose" }).click();
  await tab(page, "Bookings");
  await expect(page.locator('input[value^="Rental car:"]')).toBeVisible();
});

test("an activity added to a day shows in the days, and can be moved", async ({ page }) => {
  const year = await newFamily(page);
  await buyYearPass(page, year);
  await newTrip(page, year);
  await tab(page, "What to see");
  await page.getByPlaceholder("Add a place, e.g. Science Museum").fill("Skansen");
  await page.getByRole("button", { name: "Add", exact: true }).click();
  await page.locator("select", { hasText: "Add to a day" }).selectOption("0");
  await expect(page.getByText("Your days")).toBeVisible();
  await page.getByLabel("Move “Skansen”").selectOption("1");
  await expect(page.getByText("Saved", { exact: true })).toBeVisible();
  await page.reload();
  await tab(page, "Days");
  await expect(page.locator("details", { hasText: "Skansen" })).toContainText(/2 Jan/);
});

test("the family's own Claude plans a trip through MCP; their own key can be saved", async ({ page, request }) => {
  const year = await newFamily(page);
  await buyYearPass(page, year);
  const path = await newTrip(page, year);
  const tripId = path.split("/").pop()!;
  await page.goto("/account");
  await page.getByRole("radio", { name: /Your own API key/ }).check();
  await page.getByLabel("Anthropic API key").fill("sk-ant-test-0000000000000000000000abcd");
  await page.getByRole("button", { name: "Save key" }).click();
  await expect(page.getByText("Key saved, ending in abcd.")).toBeVisible();
  await page.getByLabel("Model").selectOption("claude-haiku-5-5");
  await page.getByLabel("Monthly spending limit ($)").fill("5");
  await page.getByRole("button", { name: "Save", exact: true }).click();
  await expect(page.getByText("Saved", { exact: true })).toBeVisible();
  await page.reload();
  await expect(page.getByLabel("Model")).toHaveValue("claude-haiku-5-5");
  await page.getByRole("button", { name: "Save", exact: true }).waitFor();
  await page.waitForTimeout(1500);
  await page.screenshot({ path: "/tmp/claude-0/s/419929680621/scratchpad/model.png" , fullPage: true });
  await page.getByRole("radio", { name: /Your Claude/ }).check();
  await page.getByRole("button", { name: "Create an access token" }).click();
  const address = await page.locator("code").first().innerText();
  const token = new URL(address).searchParams.get("token")!;

  expect((await request.post("/api/mcp", { data: { jsonrpc: "2.0", id: 1, method: "ping" } })).status()).toBe(401);
  const rpc = async (method: string, params?: object) =>
    (await (await request.post("/api/mcp", { headers: { authorization: `Bearer ${token}` }, data: { jsonrpc: "2.0", id: 1, method, params } })).json()).result;
  expect((await rpc("tools/list")).tools.map((t: { name: string }) => t.name)).toContain("save_plan");
  const trip = JSON.parse((await rpc("tools/call", { name: "get_trip", arguments: { tripId } })).content[0].text);
  const saved = await rpc("tools/call", {
    name: "save_plan",
    arguments: {
      tripId,
      bases: [{ name: "Riva", lat: 45.88, lng: 10.84, from: trip.from, to: trip.to }],
      days: [{ date: trip.from, stops: ["Castle of Arco"] }],
      lodgings: [{ base: "Riva", name: "Hotel Example", kind: "hotel", url: "https://example.com/hotel" }],
    },
  });
  expect(saved.isError).toBeUndefined();

  await page.goto(path);
  await expect(page.getByText(`trip id ${tripId}`)).toBeVisible();
  await tab(page, "Days");
  await expect(page.locator("details", { hasText: "Castle of Arco" })).toBeVisible();
  await tab(page, "Lodging");
  await expect(page.locator('input[value="Hotel Example"]').or(page.getByText("Hotel Example")).first()).toBeVisible();
  await page.screenshot({ path: "/tmp/claude-0/s/419929680621/scratchpad/mcp-trip.png" });
  await page.goto("/account");
  await page.screenshot({ path: "/tmp/claude-0/s/419929680621/scratchpad/account.png", fullPage: true });
});
