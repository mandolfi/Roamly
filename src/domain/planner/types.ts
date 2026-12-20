export type OptimizationMode = "balanced" | "maximum-time-off" | "budget-conscious";
export type TransportMode = "car" | "rail" | "flight" | "bus" | "mixed";

export interface AdultAvailability {
  id: string;
  name: string;
  annualLeaveDays: number;
  workingWeekdays: number[]; // 0 = Sunday ... 6 = Saturday
  unavailableDates?: string[];
}
export interface SchoolCalendar {
  childId: string;
  childName: string;
  closedDates: string[];
  sourceName: string;
  sourceUrl?: string;
  verifiedAt?: string;
}
export interface CalendarEvent {
  id: string;
  name: string;
  startDate: string;
  endDate: string;
  kind: "public-holiday" | "school-holiday" | "company-closure" | "personal";
  jurisdiction: string;
  sourceName: string;
  sourceUrl?: string;
  verifiedAt?: string;
}
export interface HouseholdCalendar {
  year: number;
  countryCode: string;
  regionCode: string;
  adults: AdultAvailability[];
  schoolCalendars: SchoolCalendar[];
  events: CalendarEvent[];
}
export interface Opportunity {
  id: string;
  title: string;
  startDate: string;
  endDate: string;
  calendarDays: number;
  leaveByAdult: Record<string, number>;
  schoolDaysClosed: number;
  estimatedCostEur: number;
  costConfidence: "rough" | "researched";
  includedAdultIds: string[];
  includedChildIds: string[];
  eventIds: string[];
  explanation: string[];
}
export interface OptimizerConstraints {
  mode: OptimizationMode;
  annualBudgetEur: number;
  maxTrips?: number;
  minimumTripDays?: number;
  adultLeaveOverrides?: Record<string, number>;
  costWeight?: number;
}
export interface OptimizedPlan {
  selected: Opportunity[];
  totalCalendarDays: number;
  totalEstimatedCostEur: number;
  leaveUsedByAdult: Record<string, number>;
  unusedBudgetEur: number;
  score: number;
  mode: OptimizationMode;
  rejected: Array<{ opportunityId: string; reason: string }> ;\n  searchComplete: boolean;
}
