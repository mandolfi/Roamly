"use server";
import { getT } from "@/i18n";
import { redirect } from "next/navigation";
import { DEFAULT_BUDGET_RULES, type Adult, type Child, type Household, type TripType } from "@/domain/household/types";
import { regionByCode } from "@/domain/calendar/regions";
import { geocode } from "@/server/geo/geocode";
import { getStore } from "@/server/store";
import { requireUser } from "@/server/session";

export type OnboardingInput = {
  name: string;
  regionCode: string;
  homeCity: string;
  adults: Array<Pick<Adult, "name" | "leavePerYear" | "carryOver" | "workDays">>;
  children: Array<Pick<Child, "name" | "birthYear" | "attends" | "canSkip">>;
  visited: string;
  preferredTypes: TripType[];
  annualBudget?: number;
  locale: Household["locale"];
};

const clamp = (n: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, Number.isFinite(n) ? n : lo));

export async function completeOnboarding(input: OnboardingInput): Promise<{ error?: string }> {
  const user = await requireUser("/onboarding");
  const { t } = await getT();
  if (!regionByCode(input.regionCode)) return { error: t("Invalid region") };
  if (!input.adults.length) return { error: t("At least one adult is needed") };
  const store = await getStore();
  if (await store.householdIdForUser(user.id)) redirect("/year");
  const geo = await geocode(input.homeCity);
  const h: Omit<Household, "id"> = {
    name: input.name.trim().slice(0, 80) || t("Our family"),
    regionCode: input.regionCode,
    homeCity: input.homeCity.trim().slice(0, 120),
    homeLat: geo?.lat,
    homeLng: geo?.lng,
    adults: input.adults.slice(0, 4).map((a, i) => ({
      id: `a${i + 1}`,
      name: a.name.trim().slice(0, 40) || t("Adult {n}", { n: i + 1 }),
      leavePerYear: clamp(a.leavePerYear, 0, 60),
      carryOver: clamp(a.carryOver, 0, 60),
      workDays: a.workDays.filter((d) => d >= 1 && d <= 7),
      companyClosures: [],
    })),
    children: input.children.slice(0, 8).map((c, i) => ({
      id: `c${i + 1}`,
      name: c.name.trim().slice(0, 40) || t("Child {n}", { n: i + 1 }),
      birthYear: clamp(c.birthYear, 1990, new Date().getFullYear()),
      attends: c.attends,
      canSkip: c.attends === "school" ? false : c.canSkip,
      manualClosures: [],
      manualOpenDays: [],
    })),
    budgetRules: DEFAULT_BUDGET_RULES,
    annualBudget: input.annualBudget && input.annualBudget > 0 ? input.annualBudget : undefined,
    visited: input.visited.split(/[,\n]/).map((s) => s.trim()).filter(Boolean).slice(0, 300),
    preferredTypes: input.preferredTypes,
    manualPeriods: [],
    locale: input.locale,
    createdAt: new Date().toISOString(),
  };
  await store.createHousehold(user.id, h);
  redirect(`/year/${new Date().getMonth() >= 9 ? new Date().getFullYear() + 1 : new Date().getFullYear()}`);
}
