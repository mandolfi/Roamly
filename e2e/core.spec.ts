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
