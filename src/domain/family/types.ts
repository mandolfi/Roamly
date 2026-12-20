export type SupportedCountry = "DE" | "IT" | "AT" | "CH" | "NL";
export type SchoolSystem = "primary" | "lower-secondary" | "upper-secondary" | "kindergarten" | "other";

export interface FamilyAdult {
  id: string;
  fullName: string;
  email?: string;
  annualLeaveAllowance: number;
  workingWeekdays: number[];
  workingHoursPerWeek?: number;
  homeCity: string;
  homeCountry: SupportedCountry;
  preferredLanguage: "en" | "it" | "de";
}
export interface FamilyChild {
  id: string;
  firstName: string;
  dateOfBirth: string;
  schoolSystem: SchoolSystem;
  schoolCountry: SupportedCountry;
  schoolRegionCode: string;
}
export interface FamilyGroup {
  id: string;
  name: string;
  ownerAdultId: string;
  adults: FamilyAdult[];
  children: FamilyChild[];
  annualTravelBudgetEur: number;
  createdAt: string;
  updatedAt: string;
}
export function ageOnDate(dateOfBirth: string, onDate: string): number {
  const birth = new Date(dateOfBirth + "T12:00:00Z");
  const date = new Date(onDate + "T12:00:00Z");
  if (Number.isNaN(birth.getTime()) || Number.isNaN(date.getTime()) || birth > date) {
    throw new Error("Invalid date of birth or reference date");
  }
  let age = date.getUTCFullYear() - birth.getUTCFullYear();
  const birthdayPending = date.getUTCMonth() < birth.getUTCMonth()
    || (date.getUTCMonth() === birth.getUTCMonth() && date.getUTCDate() < birth.getUTCDate());
  if (birthdayPending) age--;
  return age;
}
