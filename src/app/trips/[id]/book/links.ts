import { LOCAL_ID, travelEnds } from "@/domain/trips/travel";
import { directOfferMail, hotelLang, mailtoUrl } from "@/domain/trips/direct";
import { cityName, nightsOf, platformLinks, type Party } from "@/domain/trips/lodging";
import { transportLinks } from "@/domain/trips/transport";
import type { Booking, Trip } from "@/domain/trips/types";

export type Links = { links: Array<{ label: string; url: string }>; mail?: string };

/** Where to book an item, prefilled as far as each site allows. */
export function bookingLinks(b: Booking, trip: Trip, home: string, party: Party): Links {
  const own = b.url ? [{ label: new URL(b.url).hostname.replace(/^www\./, ""), url: b.url }] : [];
  if (!b.id.startsWith(LOCAL_ID) && (b.kind === "volo" || b.kind === "treno") && trip.destination && trip.transportMode) {
    return { links: [...own, ...transportLinks(trip.transportMode, { from: home, to: travelEnds(trip).arrive, out: trip.from, back: trip.to, party })] };
  }
  if (b.kind === "alloggio") {
    const base = trip.bases.find((x) => x.id === b.baseId);
    const l = base?.lodgings.find((x) => x.chosen);
    if (!base || !l) return { links: own };
    const nights = nightsOf(base.from, base.to);
    const official = l.officialUrl && l.officialUrl !== b.url ? [{ label: new URL(l.officialUrl).hostname.replace(/^www\./, ""), url: l.officialUrl }] : [];
    return {
      links: [...official, ...own, ...platformLinks({ place: `${l.name}, ${cityName(base.place.name)}`, from: base.from, to: base.to, party }).slice(0, 1)],
      mail: l.email ? mailtoUrl(l.email, directOfferMail({ lang: hotelLang(base.place.country), hotel: l.name, from: base.from, to: base.to, nights, party, room: l.sleeping })) : undefined,
    };
  }
  return { links: own };
}
