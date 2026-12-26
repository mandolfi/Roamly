import { expect, test } from "vitest";
import { cityName, lodgingTotal, siteName } from "./lodging";

test("a price of zero means no price was found", () => {
  expect(lodgingTotal({ id: "l", name: "H", kind: "hotel", url: "", priceFrom: 0 }, 8)).toBeNull();
});

test("searches get the city, not the neighbourhood", () => {
  expect(cityName("Madrid – Centro (Sol / Barrio de las Letras)")).toBe("Madrid");
  expect(cityName("Baden-Baden")).toBe("Baden-Baden");
  expect(cityName("Roma, Trastevere")).toBe("Roma");
});

test("the site a price was seen on is just its name", () => {
  expect(siteName("Official site (no price shown), also listed on Booking")).toBe("Official site");
  expect(siteName("Booking")).toBe("Booking");
});
