import { z } from "zod";

const date = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);
const range = z.object({ from: date, to: date }).refine((r) => r.from <= r.to, "Data di fine prima dell'inizio");
const name = z.string().trim().min(1).max(40);

/** Household fields the settings page may change. id, createdAt and coordinates stay server-side. */
export const HouseholdPatchZ = z.object({
  name: z.string().trim().min(1).max(80),
  regionCode: z.string().max(12),
  homeCity: z.string().trim().min(1).max(120),
  locale: z.enum(["it", "de", "en"]),
  adults: z.array(z.object({
    id: z.string().max(20), name, leavePerYear: z.number().min(0).max(60), carryOver: z.number().min(0).max(60),
    workDays: z.array(z.number().int().min(1).max(7)).max(7), companyClosures: z.array(range).max(30),
  })).min(1).max(4),
  children: z.array(z.object({
    id: z.string().max(20), name, birthYear: z.number().int().min(1990).max(2100),
    attends: z.enum(["school", "kita", "hort", "none"]), canSkip: z.boolean(),
    manualClosures: z.array(range).max(60), manualOpenDays: z.array(date).max(60),
  })).max(8),
  budgetRules: z.object({
    carPerDay: z.number().min(0).max(1000), litersPer100: z.number().min(0).max(40), fuelPrice: z.number().min(0).max(10),
    lodgingPerNight: z.number().min(0).max(5000), spendPerDay: z.number().min(0).max(5000),
  }),
  annualBudget: z.number().min(0).max(1_000_000).optional(),
  visited: z.array(z.string().trim().min(1).max(80)).max(300),
  preferredTypes: z.array(z.enum(["citta", "mare", "montagna", "roadtrip", "campeggio", "altro"])).max(6),
});
export type HouseholdPatch = z.infer<typeof HouseholdPatchZ>;
