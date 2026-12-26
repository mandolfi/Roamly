import { describe, expect, it } from "vitest";
import { COUNTRY_PHOTO, PLACES } from "./photo-library";
import { PHOTOS, photoForPlace, tripPhoto } from "./photos";

describe("photoForPlace", () => {
  it("shows Rome for Rome", () => {
    expect(photoForPlace({ lat: 41.89, lng: 12.49, country: "Italia", type: "citta" }).place).toBe("Roma");
  });
  it("falls back to the country for a small village", () => {
    const p = photoForPlace({ lat: 38.68, lng: 15.9, country: "Italia", type: "citta" }); // Tropea: far from every library place
    expect(p.place).toBeUndefined();
    expect(p.url).toContain("30855265");
  });
  it("falls back to the trip type when nothing is known", () => {
    expect(photoForPlace({ type: "mare" }).url).toBe(PHOTOS.coast.url);
  });
  it("credits every library photo and covers every country used", () => {
    for (const p of PLACES) expect(COUNTRY_PHOTO[p[3]], p[0]).toBeTruthy();
    expect(photoForPlace({ lat: 48.2, lng: 16.37, type: "citta" }).credit).toMatch(/Unsplash|Pexels/);
  });
});

it("replaces an older size of a generic photo with the destination's", () => {
  const old = PHOTOS.city.url.replace(/\?.*/, "?w=2000&q=70");
  expect(tripPhoto({ type: "citta", photoUrl: old, destination: { lat: 41.9, lng: 12.5 } }).url).toBe(photoForPlace({ lat: 41.9, lng: 12.5, type: "citta" }).url);
});
