import type { TransportLeg, TripTransportMode } from "./types";

/**
 * Approximate planning factors, kg CO2e per passenger-km.
 * Indicative well-to-wheel/lifecycle averages, not a live or route-specific LCA.
 * Source basis to be replaced with a versioned official dataset before public launch:
 * UK DESNZ conversion factors and European Environment Agency transport comparisons.
 */
export const EMISSION_FACTORS_KG_PER_PKM: Partial<Record<TripTransportMode, number>> = {
  rail: 0.035,
  bus: 0.10,
  flight: 0.15,
  ferry: 0.11,
};

export interface EmissionsEstimate {
  totalKgCo2e: number;
  perTravellerKgCo2e: number;
  legs: Array<{ legId: string; mode: TripTransportMode; kgCo2e: number; factorKgPerPassengerKm: number | null; note?: string }>;
  methodology: string;
  confidence: "indicative";
}

export function estimateTripEmissions(legs: TransportLeg[]): EmissionsEstimate {
  const results = legs.map(leg => {
    let factor = EMISSION_FACTORS_KG_PER_PKM[leg.mode] ?? null;
    let note: string | undefined;
    if (leg.mode === "car") {
      const occupancy = Math.max(1, leg.vehicleOccupancy ?? leg.travellers ?? 1);
      const carFactor = leg.fuelType === "electric" ? 0.055 : leg.fuelType === "hybrid" ? 0.12 : leg.fuelType === "diesel" ? 0.17 : 0.18;
      factor = carFactor / occupancy;
      note = `Car estimate divided by ${occupancy} occupants; vehicle and energy assumptions are approximate.`;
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
    perTravellerKgCo2e: Math.round(totalKgCo2e / travellers * 10) / 10,
    legs: results,
    methodology: "Distance × indicative mode factor × passenger count. Car factors are divided by vehicle occupancy. Accommodation, food and activities are excluded; unknown or mixed legs are not silently estimated.",
    confidence: "indicative",
  };
}
