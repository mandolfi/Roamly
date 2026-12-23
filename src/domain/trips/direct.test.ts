import { describe, expect, it } from "vitest";
import { directOfferMail, directSaving, hotelLang, mailtoUrl } from "./direct";

describe("book direct", () => {
  it("picks the hotel's language from its country", () => {
    expect([hotelLang("Italia"), hotelLang("Österreich"), hotelLang("Spain"), hotelLang(undefined)]).toEqual(["it", "de", "en", "en"]);
  });

  it("shows a saving only when both prices were seen and direct is cheaper", () => {
    expect(directSaving(245, 225, 9)).toBe(180);
    expect(directSaving(245, undefined, 9)).toBeNull();
    expect(directSaving(200, 220, 9)).toBeNull();
  });

  it("writes the request with dates, family and the portal price", () => {
    const m = directOfferMail({ lang: "it", hotel: "Casa Monti", from: "2027-03-20", to: "2027-03-29", nights: 9, party: { adults: 2, childAges: [7, 10] }, portal: { name: "Booking", perNight: 245 } });
    expect(m.body).toContain("20 marzo 2027");
    expect(m.body).toContain("2 bambini di 7, 10 anni");
    expect(m.body).toContain("Su Booking abbiamo visto circa 245 €");
    expect(m.body).not.toContain("\n\n\n");
    const de = directOfferMail({ lang: "de", hotel: "X", from: "2027-03-20", to: "2027-03-29", nights: 9, party: { adults: 2, childAges: [] } });
    expect(de.body).toContain("2 Erwachsene");
    expect(mailtoUrl("info@hotel.it", m)).toMatch(/^mailto:info%40hotel\.it\?subject=/);
  });
});
