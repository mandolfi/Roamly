import { describe, expect, it } from "vitest";
import { CATEGORY_IMAGES, IMAGES, imageForDestination, imageForInterest } from "./images";
import { DESTINATION_CATALOG } from "../domain/discovery/catalog";

describe("IMAGES catalog", () => {
  it("has the required hero/category/destination keys", () => {
    for (const key of [
      "hero",
      "beach",
      "mountains",
      "city",
      "road",
      "italianRiviera",
      "dolomites",
      "vienna",
      "lakeGarda",
      "tuscany",
      "paris",
      "family",
      "train",
      "mapEurope",
    ]) {
      expect(IMAGES[key], key).toBeDefined();
    }
    expect(CATEGORY_IMAGES.beach).toBe(IMAGES.beach);
    expect(CATEGORY_IMAGES.mountains).toBe(IMAGES.mountains);
    expect(CATEGORY_IMAGES.city).toBe(IMAGES.city);
    expect(CATEGORY_IMAGES.road).toBe(IMAGES.road);
  });

  it("uses only https image URLs with alt text and credit, never placeholders", () => {
    for (const [key, image] of Object.entries(IMAGES)) {
      expect(image.src, key).toMatch(/^https:\/\//);
      expect(image.src, key).not.toContain("picsum");
      expect(image.src, key).not.toContain("placehold");
      expect(image.alt.length, key).toBeGreaterThan(10);
      expect(image.credit.length, key).toBeGreaterThan(0);
      expect(image.creditUrl, key).toMatch(/^https:\/\//);
    }
  });
});

describe("imageForDestination", () => {
  it("maps every discovery-catalog destination to a specific photo", () => {
    expect(DESTINATION_CATALOG).toHaveLength(41);
    for (const destination of DESTINATION_CATALOG) {
      const image = imageForDestination(destination.name);
      expect(image, destination.name).toBeDefined();
      expect(image, destination.name).not.toBe(IMAGES.hero);
    }
  });

  it("maps known places case- and diacritics-insensitively", () => {
    expect(imageForDestination("Cinque Terre")).toBe(IMAGES.hero);
    expect(imageForDestination("VIENNA")).toBe(IMAGES.vienna);
    expect(imageForDestination("Wien")).toBe(IMAGES.vienna);
    expect(imageForDestination("München")).toBe(IMAGES.munich);
    expect(imageForDestination("Malmö")).toBe(IMAGES.malmo);
    expect(imageForDestination("Göteborg")).toBe(IMAGES.gothenburg);
    expect(imageForDestination("Lake Garda, Italy")).toBe(IMAGES.lakeGarda);
    expect(imageForDestination("Weekend in Paris")).toBe(IMAGES.paris);
    expect(imageForDestination("Genova")).toBe(IMAGES.genoa);
    expect(imageForDestination("Nizza")).toBe(IMAGES.nice);
  });

  it("falls back thematically by keyword, then to the hero", () => {
    expect(imageForDestination("Some Alpine Lake")).toBe(IMAGES.alpineLake);
    expect(imageForDestination("Hidden Island")).toBe(IMAGES.islandCoast);
    expect(imageForDestination("Quiet Vineyard Hills")).toBe(IMAGES.vineyard);
    expect(imageForDestination("High Mountain Pass")).toBe(IMAGES.mountains);
    expect(imageForDestination("")).toBe(IMAGES.hero);
    expect(imageForDestination("Nowhere in Particular")).toBe(IMAGES.hero);
  });
});

describe("imageForInterest", () => {
  it("maps trip styles and interests", () => {
    expect(imageForInterest("beach")).toBe(IMAGES.beach);
    expect(imageForInterest("mountains")).toBe(IMAGES.mountains);
    expect(imageForInterest("city")).toBe(IMAGES.city);
    expect(imageForInterest("road-trip")).toBe(IMAGES.road);
    expect(imageForInterest("culture")).toBe(IMAGES.culture);
    expect(imageForInterest("agriturismo")).toBe(IMAGES.tuscany);
    expect(imageForInterest("family")).toBe(IMAGES.family);
    expect(imageForInterest("train")).toBe(IMAGES.train);
    expect(imageForInterest("unknown-interest")).toBe(IMAGES.hero);
  });
});
