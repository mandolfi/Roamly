export type ResearchCategory = "transport" | "stays" | "activities";

export interface DestinationResearchInput {
  originCity: string;
  destination: string;
  startDate: string;
  endDate: string;
  adults: number;
  children: number;
  preferredTransportModes?: string[];
}

function clean(value: string) {
  return value.trim().replace(/\\s+/g, " ");
}

export function buildDestinationResearchLinks(input: DestinationResearchInput) {
  const origin = clean(input.originCity) || "Munich";
  const destination = clean(input.destination);
  const travellers = input.adults + input.children;
  const party = `${travellers} travellers (${input.adults} adults, ${input.children} children)`;
  const dates = `${input.startDate} to ${input.endDate}`;
  const modes = input.preferredTransportModes?.length
    ? input.preferredTransportModes.join(" or ")
    : "train, flight or car";
  const search = (query: string) => `https://www.google.com/search?q=${encodeURIComponent(query)}`;
  return {
    transport: search(`travel from ${origin} to ${destination}, ${dates}, ${party}, compare ${modes} prices and journey times`),
    stays: search(`family accommodation in ${destination}, ${dates}, ${party}, total price and cancellation policy`),
    activities: search(`family activities and attractions in ${destination}, ${dates}`),
  };
}
