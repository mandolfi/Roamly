import { haversineKm } from "@/domain/geo";
import { countryCode } from "@/domain/trips/transport";
import { COUNTRY_PHOTO, PLACES, photoSrc } from "./photo-library";

/** Curated background photos (Unsplash, free licence). */
export const PHOTOS = {
  lake: { url: "https://images.unsplash.com/photo-1501785888041-af3ef285b470?auto=format&fit=crop&w=1600&q=60", credit: "Unsplash" },
  coast: { url: "https://images.unsplash.com/photo-1507525428034-b723cf961d3e?auto=format&fit=crop&w=1600&q=60", credit: "Unsplash" },
  mountains: { url: "https://images.unsplash.com/photo-1464822759023-fed622ff2c3b?auto=format&fit=crop&w=1600&q=60", credit: "Unsplash" },
  city: { url: "https://images.unsplash.com/photo-1467269204594-9661b134dd2b?auto=format&fit=crop&w=1600&q=60", credit: "Unsplash" },
  road: { url: "https://images.unsplash.com/photo-1469854523086-cc02fe5d8800?auto=format&fit=crop&w=1600&q=60", credit: "Unsplash" },
  manarola: { url: "https://images.unsplash.com/photo-1516483638261-f4dbaf036963?auto=format&fit=crop&w=2400&q=75", credit: "Unsplash" },
  lagoonBoats: { url: "https://images.unsplash.com/photo-1506929562872-bb421503ef21?auto=format&fit=crop&w=1200&q=75", credit: "Unsplash" },
  braies: { url: "https://images.unsplash.com/photo-1476514525535-07fb3b4ae5f1?auto=format&fit=crop&w=1200&q=75", credit: "Unsplash" },
  rothenburg: { url: "https://images.unsplash.com/photo-1467269204594-9661b134dd2b?auto=format&fit=crop&w=1200&q=75", credit: "Unsplash" },
  van: { url: "https://images.unsplash.com/photo-1469854523086-cc02fe5d8800?auto=format&fit=crop&w=1200&q=75", credit: "Unsplash" },
  vernazza: { url: "https://images.unsplash.com/photo-1499678329028-101435549a4e?auto=format&fit=crop&w=2400&q=75", credit: "Unsplash" },
  venice: { url: "https://images.unsplash.com/photo-1520175480921-4edfa2983e0f?auto=format&fit=crop&w=600&q=70", credit: "Unsplash" },
  vienna: { url: "https://images.unsplash.com/photo-1516550893923-42d28e5677af?auto=format&fit=crop&w=600&q=70", credit: "Unsplash" },
  alps: { url: "https://images.unsplash.com/photo-1464822759023-fed622ff2c3b?auto=format&fit=crop&w=600&q=70", credit: "Unsplash" },
} as const;

export const PLACE_RADIUS_KM = 40;

/**
 * The best photo for a destination: the nearest library place within 40 km, else the country's photo,
 * else the trip type's. Credits always come with it.
 */
export function photoForPlace(q: { lat?: number; lng?: number; country?: string; type: string }, w = 1600): { url: string; credit: string; place?: string } {
  if (q.lat != null && q.lng != null) {
    let best: { d: number; p: (typeof PLACES)[number] } | null = null;
    for (const p of PLACES) {
      const d = haversineKm({ lat: q.lat, lng: q.lng }, { lat: p[1], lng: p[2] });
      if (d <= PLACE_RADIUS_KM && (!best || d < best.d)) best = { d, p };
    }
    if (best) return { ...photoSrc(best.p[4], w), place: best.p[0] };
  }
  const c = countryCode(q.country);
  if (c && COUNTRY_PHOTO[c]) return photoSrc(COUNTRY_PHOTO[c], w);
  return photoForType(q.type);
}

export function photoForType(type: string) {
  return { citta: PHOTOS.city, mare: PHOTOS.coast, montagna: PHOTOS.mountains, roadtrip: PHOTOS.road, campeggio: PHOTOS.lake }[type] ?? PHOTOS.lake;
}

// The same picture at another size is still the generic one: compare without the query.
const picture = (url: string) => url.split("?")[0];
const TYPE_PICTURES: ReadonlySet<string> = new Set(Object.values(PHOTOS).map((p) => picture(p.url)));

/**
 * A trip's photo. A photo the family chose is kept; a generic type photo (older trips) is replaced
 * by the destination's photo when the destination is known.
 */
export function tripPhoto(t: { photoUrl?: string; photoCredit?: string; type: string; destination?: { lat: number; lng: number; country?: string } }, w = 1600): { url: string; credit: string } {
  if (t.photoUrl && !TYPE_PICTURES.has(picture(t.photoUrl))) return { url: t.photoUrl, credit: t.photoCredit ?? "" };
  return photoForPlace({ ...t.destination, type: t.type }, w);
}
