import type { TransportLeg, TripTransportMode } from "./types";

/**
 * Indicative transport emissions for trip planning.
 *
 * Factors are approximate well-to-wheel/lifecycle averages in kg CO2e per
 * passenger-km, in the range published by UK DESNZ conversion factors and
 * European Environment Agency transport comparisons. They are planning
 * signals, not a route-specific LCA: real emissions depend on vehicle,
 * load factor, energy mix and routing, hence the explicit uncertainty.
 */
export const EMISSIONS_METHODOLOGY = {
  version: "1.0.0",
  source:
    "Indicative averages aligned with UK DESNZ GHG conversion factors and EEA passenger-transport comparisons; to be replaced by a pinned official dataset before public launch.",
  assumptions: [
    "Distance is multiplied by a per-passenger-km factor per mode; car factors are per vehicle-km divided by occupancy.",
    "Walking is 0 kg CO2e; cycling uses a small lifecycle factor (bicycle production/maintenance amortised, food excluded).",
    "Flight factor is a medium-haul average including a modest non-CO2 uplift; short hops are worse per km, long-haul better.",
    "Accommodation, food and activities are excluded.",
    "Unknown or unsplit mixed legs are not silently estimated.",
  ],
  uncertainty: "±40% typical (mode averages hide vehicle, occupancy and energy-mix variation)",
  uncertaintyPercent: 40,
} as const;

/** kg CO2e per passenger-km. `car` is occupancy-dependent (see below) and
 *  `mixed` must be split, so neither has a single factor here. */
export const EMISSION_FACTORS_KG_PER_PKM: Partial<Record<TripTransportMode, number>> = {
  walk: 0,
  rail: 0.035,
  bus: 0.1,
  flight: 0.15,
  ferry: 0.11,
};

/** kg CO2e per vehicle-km by fuel type; divide by occupancy for per-person. */
export const CAR_EMISSION_FACTORS_KG_PER_VEHICLE_KM = {
  petrol: 0.18,
  diesel: 0.17,
  hybrid: 0.12,
  electric: 0.055,
} as const;

/** Cycling is not a TripTransportMode yet, but belongs in comparisons. */
export const BIKE_FACTOR_KG_PER_PKM = 0.01;

export interface EmissionsEstimate {
  totalKgCo2e: number;
  perTravellerKgCo2e: number;
  legs: Array<{ legId: string; mode: TripTransportMode; kgCo2e: number; factorKgPerPassengerKm: number | null; note?: string }>;
  methodology: string;
  methodologyVersion: string;
  uncertaintyPercent: number;
  confidence: "indicative";
}

export function estimateTripEmissions(legs: TransportLeg[]): EmissionsEstimate {
  const results = legs.map((leg) => {
    let factor = EMISSION_FACTORS_KG_PER_PKM[leg.mode] ?? null;
    let note: string | undefined;
    if (leg.mode === "car") {
      const occupancy = Math.max(1, leg.vehicleOccupancy ?? leg.travellers ?? 1);
      const carFactor = CAR_EMISSION_FACTORS_KG_PER_VEHICLE_KM[leg.fuelType ?? "petrol"];
      factor = carFactor / occupancy;
      note = `Car estimate divided by ${occupancy} occupants; vehicle and energy assumptions are approximate.`;
    }
    if (leg.mode === "walk") {
      factor = 0;
      note = "Walking counts as 0 kg CO2e.";
    }
    if (leg.mode === "mixed") {
      factor = null;
      note = "Mixed legs must be split into individual transport legs to estimate emissions.";
    }
    const kgCo2e = factor === null ? 0 : Math.max(0, leg.distanceKm) * Math.max(1, leg.travellers) * factor;
    return { legId: leg.id, mode: leg.mode, kgCo2e, factorKgPerPassengerKm: factor, note };
  });
  const totalKgCo2e = results.reduce((sum, leg) => sum + leg.kgCo2e, 0);
  const travellers = Math.max(1, legs.reduce((max, leg) => Math.max(max, leg.travellers), 1));
  return {
    totalKgCo2e: Math.round(totalKgCo2e * 10) / 10,
    perTravellerKgCo2e: Math.round((totalKgCo2e / travellers) * 10) / 10,
    legs: results,
    methodology: "Distance × indicative mode factor × passenger count. Car factors are divided by vehicle occupancy. Accommodation, food and activities are excluded; unknown or mixed legs are not silently estimated.",
    methodologyVersion: EMISSIONS_METHODOLOGY.version,
    uncertaintyPercent: EMISSIONS_METHODOLOGY.uncertaintyPercent,
    confidence: "indicative",
  };
}

export type ComparisonTransportMode = "walk" | "bike" | "rail" | "bus" | "car" | "ferry" | "flight";

export interface TransportModeComparison {
  mode: ComparisonTransportMode;
  factorKgPerPassengerKm: number;
  kgCo2ePerPerson: number;
  totalKgCo2e: number;
  /** Saving per person versus flying the same distance (0 for flight itself). */
  savingVsFlightKgPerPerson: number;
  savingVsFlightPercent: number;
  /** Saving per person versus driving (petrol, given occupancy). */
  savingVsCarKgPerPerson: number;
  savingVsCarPercent: number;
  uncertaintyPercent: number;
  note: string;
}

/**
 * Compares transport modes for one distance, cleanest first.
 * `occupancy` is the car occupancy (defaults to the traveller count).
 * All figures are indicative (see EMISSIONS_METHODOLOGY).
 */
export function compareTransportModes(
  distanceKm: number,
  travellers = 1,
  occupancy?: number,
): TransportModeComparison[] {
  const distance = Math.max(0, distanceKm);
  const people = Math.max(1, travellers);
  const carOccupancy = Math.max(1, occupancy ?? people);
  const factors: Array<{ mode: ComparisonTransportMode; factor: number; note: string }> = [
    { mode: "walk", factor: 0, note: "Zero emissions; only realistic for short distances." },
    { mode: "bike", factor: BIKE_FACTOR_KG_PER_PKM, note: "Lifecycle factor for the bicycle; food excluded." },
    { mode: "rail", factor: EMISSION_FACTORS_KG_PER_PKM.rail ?? 0.035, note: "Average European rail mix; electric high-speed is lower." },
    { mode: "bus", factor: EMISSION_FACTORS_KG_PER_PKM.bus ?? 0.1, note: "Coach average at typical load factors." },
    { mode: "car", factor: CAR_EMISSION_FACTORS_KG_PER_VEHICLE_KM.petrol / carOccupancy, note: `Petrol car shared by ${carOccupancy} occupant(s); electric would be roughly a third.` },
    { mode: "ferry", factor: EMISSION_FACTORS_KG_PER_PKM.ferry ?? 0.11, note: "Passenger ferry average; varies strongly by ship and load." },
    { mode: "flight", factor: EMISSION_FACTORS_KG_PER_PKM.flight ?? 0.15, note: "Medium-haul average including a modest non-CO2 uplift." },
  ];
  const perPerson = (factor: number) => distance * factor;
  const flightKg = perPerson(factors.find((f) => f.mode === "flight")?.factor ?? 0.15);
  const carKg = perPerson(factors.find((f) => f.mode === "car")?.factor ?? 0.18);
  const round1 = (value: number) => Math.round(value * 10) / 10;
  const percent = (saving: number, reference: number) =>
    reference > 0 ? Math.round((saving / reference) * 100) : 0;
  return factors
    .map(({ mode, factor, note }) => {
      const kg = perPerson(factor);
      return {
        mode,
        factorKgPerPassengerKm: Math.round(factor * 10000) / 10000,
        kgCo2ePerPerson: round1(kg),
        totalKgCo2e: round1(kg * people),
        savingVsFlightKgPerPerson: round1(flightKg - kg),
        savingVsFlightPercent: percent(flightKg - kg, flightKg),
        savingVsCarKgPerPerson: round1(carKg - kg),
        savingVsCarPercent: percent(carKg - kg, carKg),
        uncertaintyPercent: EMISSIONS_METHODOLOGY.uncertaintyPercent,
        note,
      };
    })
    .sort((a, b) => a.kgCo2ePerPerson - b.kgCo2ePerPerson);
}
