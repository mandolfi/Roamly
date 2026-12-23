import type { PoiCategory } from "@/domain/trips/types";
import { msg } from "@/i18n/core";

/** Labels are English source strings: show them with t(). */
export const POI_CAT: Record<PoiCategory, { label: string; color: string }> = {
  museo: { label: msg("Museums"), color: "#7b4fa3" },
  attivita: { label: msg("Activities"), color: "#e0563b" },
  natura: { label: msg("Nature"), color: "#2e8b6e" },
  ristorante: { label: msg("Food"), color: "#c9821b" },
  intrattenimento: { label: msg("Entertainment"), color: "#1d7aa3" },
  altro: { label: msg("Other"), color: "#5b7280" },
};

export const BOOKING_KIND = {
  volo: msg("Flight"), treno: msg("Train"), auto: msg("Car"), alloggio: msg("Lodging"), biglietti: msg("Tickets"), assicurazione: msg("Insurance"), altro: msg("Other"),
} as const;
export const LODGING_KIND = { hotel: msg("Hotel"), appartamento: msg("Apartment"), insolito: msg("Unusual"), campeggio: msg("Camping") } as const;
