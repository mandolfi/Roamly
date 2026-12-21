import type { PoiCategory } from "@/domain/trips/types";

export const POI_CAT: Record<PoiCategory, { label: string; color: string }> = {
  museo: { label: "Musei", color: "#7b4fa3" },
  attivita: { label: "Attività", color: "#e0563b" },
  natura: { label: "Natura", color: "#2e8b6e" },
  ristorante: { label: "Mangiare", color: "#c9821b" },
  intrattenimento: { label: "Intrattenimento", color: "#1d7aa3" },
  altro: { label: "Altro", color: "#5b7280" },
};

export const BOOKING_KIND = { volo: "Volo", treno: "Treno", auto: "Auto", alloggio: "Alloggio", biglietti: "Biglietti", assicurazione: "Assicurazione", altro: "Altro" } as const;
export const LODGING_KIND = { hotel: "Hotel", appartamento: "Appartamento", insolito: "Insolito", campeggio: "Campeggio" } as const;
