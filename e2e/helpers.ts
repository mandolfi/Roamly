import { expect, type Page } from "@playwright/test";

/** A fresh family: sign in, finish onboarding, land on the year planner. Returns the planner's year. */
export async function newFamily(page: Page): Promise<number> {
  await page.route(/tile\.openstreetmap\.org/, (r) => r.abort());
  await page.goto("/login");
  await page.click('form[action="/auth/dev"] button');
  await page.waitForURL(/onboarding/);
  await page.fill('input[placeholder*="Munich"]', "München");
  await page.click('button:has-text("5. Trips")');
  await page.click('button:has-text("Create our year")');
  await page.waitForURL(/\/year\/\d+/);
  return Number(page.url().match(/year\/(\d+)/)![1]);
}

/** Simulated payment of the Year Pass. */
export async function buyYearPass(page: Page, year: number) {
  await page.goto(`/checkout?kind=year&year=${year}`);
  await page.click('button:has-text("Pay (simulated)")');
  await expect(page.getByText("Purchase recorded")).toBeVisible();
}

/** From the planner: ask for ideas, pick the first, plan the trip. Returns the trip's path. */
export async function newTrip(page: Page, year: number): Promise<string> {
  await page.goto(`/year/${year}`);
  await page.click('aside button:has-text("Find 3 ideas")');
  await page.locator('aside button:has-text("Save idea")').first().click();
  await page.locator('aside button:has-text("Choose this destination")').first().click();
  await page.click('aside a:has-text("Plan the trip")');
  await page.waitForURL(/\/trips\/[\w-]+$/);
  return new URL(page.url()).pathname;
}

// The tabs come after the planner steps, which can carry the same names.
export const tab = (page: Page, name: string) => page.getByRole("button", { name, exact: true }).last().click();
