/** Curated background photos (Unsplash, free licence). */
export const PHOTOS = {
  lake: { url: "https://images.unsplash.com/photo-1501785888041-af3ef285b470?auto=format&fit=crop&w=2000&q=70", credit: "Unsplash" },
  coast: { url: "https://images.unsplash.com/photo-1507525428034-b723cf961d3e?auto=format&fit=crop&w=2000&q=70", credit: "Unsplash" },
  mountains: { url: "https://images.unsplash.com/photo-1464822759023-fed622ff2c3b?auto=format&fit=crop&w=2000&q=70", credit: "Unsplash" },
  city: { url: "https://images.unsplash.com/photo-1467269204594-9661b134dd2b?auto=format&fit=crop&w=2000&q=70", credit: "Unsplash" },
  road: { url: "https://images.unsplash.com/photo-1469854523086-cc02fe5d8800?auto=format&fit=crop&w=2000&q=70", credit: "Unsplash" },
} as const;

export function photoForType(type: string) {
  return { citta: PHOTOS.city, mare: PHOTOS.coast, montagna: PHOTOS.mountains, roadtrip: PHOTOS.road, campeggio: PHOTOS.lake }[type] ?? PHOTOS.lake;
}
