export type OptimizationMode = "balanced" | "maximum-time-off" | "budget-conscious";
export type TransportMode = "car" | "rail" | "flight" | "bus" | "mixed";
export type CalendarConfidence = "high" | "medium" | "low";

export interface AdultAvailability { id:string; name:string; annualLeaveDays:number; workingWeekdays:number[]; unavailableDates?:string[]; }
export interface SchoolCalendar { childId:string; childName:string; closedDates:string[]; sourceName:string; sourceUrl?:string; verifiedAt?:string; }
export interface CalendarEvent {
  id:string; name:string; startDate:string; endDate:string;
  kind:"public-holiday"|"school-holiday"|"company-closure"|"personal";
  jurisdiction:string; sourceName:string; sourceUrl?:string; verifiedAt?:string;
  /** How certain the date/rule is. Rule-computed national holidays are "high";
   *  regional/cantonal/patron-saint entries that vary locally are "medium". */
  confidence?:CalendarConfidence;
  note?:string;
}
export interface HouseholdCalendar { year:number; countryCode:string; regionCode:string; adults:AdultAvailability[]; schoolCalendars:SchoolCalendar[]; events:CalendarEvent[]; }

export interface OpportunityCostBreakdown {
  /** Indicative estimate only (not a live quote), each component rounded to ~€100. */
  transport:number;
  accommodation:number;
  activitiesFood:number;
  /** Equals Opportunity.estimatedCostEur. */
  total:number;
}
export interface ChildSchoolDays {
  /** Weekdays (Mon-Fri) in the window on which this child's school is closed
   *  (school closure or public holiday). */
  closed:number;
  /** Weekdays in the window on which this child's school is open.
   *  A child is only included when this is 0. */
  open:number;
  included:boolean;
}
export interface Opportunity {
  id:string; title:string; startDate:string; endDate:string; calendarDays:number;
  leaveByAdult:Record<string,number>;
  /** Weekdays closed for every included child (0 when no child is included). */
  schoolDaysClosed:number;
  /** Weekdays on which at least one considered child has school open.
   *  >0 explains why some/all children are not included. */
  schoolDaysOpen?:number;
  childSchoolDays?:Record<string,ChildSchoolDays>;
  estimatedCostEur:number;
  costBreakdown?:OpportunityCostBreakdown;
  costConfidence:"rough"|"researched";
  /** Indicative estimate only, based on an assumed round-trip distance. */
  estimatedCo2eKg?:number;
  /** Names of suggested destinations for this window (see discovery catalog). */
  destinationSuggestions?:string[];
  /** Kinds of calendar anchors this window was generated from,
   *  e.g. "public-holiday", "school-holiday", "company-closure", "weekend". */
  anchorKinds?:string[];
  includedAdultIds:string[]; includedChildIds:string[]; eventIds:string[]; explanation:string[];
}
export interface OptimizerConstraints {
  mode:OptimizationMode; annualBudgetEur:number; maxTrips?:number; minimumTripDays?:number;
  adultLeaveOverrides?:Record<string,number>; costWeight?:number;
  /** Balanced mode only: multiplier for the CO2e term (default 1). */
  co2Weight?:number;
  /** Balanced mode only: per-opportunity preference score in [0,1],
   *  e.g. derived from destination/profile matching. Absent = neutral. */
  preferenceScoreByOpportunityId?:Record<string,number>;
}
export interface OptimizedPlan {
  selected:Opportunity[]; totalCalendarDays:number; totalEstimatedCostEur:number;
  leaveUsedByAdult:Record<string,number>; unusedBudgetEur:number; score:number;
  mode:OptimizationMode; rejected:Array<{opportunityId:string;reason:string}>;
  searchComplete:boolean;
  /** Human-readable explanation of the objective, binding constraints and
   *  trade-offs versus the other modes. */
  explanations?:string[];
}
