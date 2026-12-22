/** Curated background photos (Unsplash, free licence). */
export const PHOTOS = {
  lake: { url: "https://images.unsplash.com/photo-1501785888041-af3ef285b470?auto=format&fit=crop&w=2000&q=70", credit: "Unsplash" },
  coast: { url: "https://images.unsplash.com/photo-1507525428034-b723cf961d3e?auto=format&fit=crop&w=2000&q=70", credit: "Unsplash" },
  mountains: { url: "https://images.unsplash.com/photo-1464822759023-fed622ff2c3b?auto=format&fit=crop&w=2000&q=70", credit: "Unsplash" },
  city: { url: "https://images.unsplash.com/photo-1467269204594-9661b134dd2b?auto=format&fit=crop&w=2000&q=70", credit: "Unsplash" },
  road: { url: "https://images.unsplash.com/photo-1469854523086-cc02fe5d8800?auto=format&fit=crop&w=2000&q=70", credit: "Unsplash" },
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

export function photoForType(type: string) {
  return { citta: PHOTOS.city, mare: PHOTOS.coast, montagna: PHOTOS.mountains, roadtrip: PHOTOS.road, campeggio: PHOTOS.lake }[type] ?? PHOTOS.lake;
}
