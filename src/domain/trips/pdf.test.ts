import { describe, expect, it } from "vitest";
import { buildDayPlans, dayPlansTotal } from "./day-plan";
import {
  buildStopGuides,
  buildTripPdfLines,
  countPdfPages,
  fetchTripPdfPhotos,
  generateTripPdf,
  isAllowedTripPhotoUrl,
  parseJpegInfo,
  pdfPhotoUrl,
  planTripPdfPhotos,
  type TripPdfPhoto,
} from "./pdf";
import type { TripPlan } from "./types";

// A real 16x12 JPEG (solid colour), generated once and inlined so the
// photo-embedding tests need no network or binary fixture files.
const JPEG_16X12 = Uint8Array.from(
  atob(
    "/9j/4AAQSkZJRgABAQAAAQABAAD/2wBDAAUDBAQEAwUEBAQFBQUGBwwIBwcHBw8LCwkMEQ8SEhEPERETFhwXExQaFRERGCEYGh0dHx8fExciJCIeJBweHx7/2wBDAQUFBQcGBw4ICA4eFBEUHh4eHh4eHh4eHh4eHh4eHh4eHh4eHh4eHh4eHh4eHh4eHh4eHh4eHh4eHh4eHh4eHh7/wAARCAAMABADASIAAhEBAxEB/8QAHwAAAQUBAQEBAQEAAAAAAAAAAAECAwQFBgcICQoL/8QAtRAAAgEDAwIEAwUFBAQAAAF9AQIDAAQRBRIhMUEGE1FhByJxFDKBkaEII0KxwRVS0fAkM2JyggkKFhcYGRolJicoKSo0NTY3ODk6Q0RFRkdISUpTVFVWV1hZWmNkZWZnaGlqc3R1dnd4eXqDhIWGh4iJipKTlJWWl5iZmqKjpKWmp6ipqrKztLW2t7i5usLDxMXGx8jJytLT1NXW19jZ2uHi4+Tl5ufo6erx8vP09fb3+Pn6/8QAHwEAAwEBAQEBAQEBAQAAAAAAAAECAwQFBgcICQoL/8QAtREAAgECBAQDBAcFBAQAAQJ3AAECAxEEBSExBhJBUQdhcRMiMoEIFEKRobHBCSMzUvAVYnLRChYkNOEl8RcYGRomJygpKjU2Nzg5OkNERUZHSElKU1RVVldYWVpjZGVmZ2hpanN0dXZ3eHl6goOEhYaHiImKkpOUlZaXmJmaoqOkpaanqKmqsrO0tba3uLm6wsPExcbHyMnK0tPU1dbX2Nna4uPk5ebn6Onq8vP09fb3+Pn6/9oADAMBAAIRAxEAPwDEooor8/P2U//Z",
  ),
  (c) => c.charCodeAt(0),
);

const coverPhoto: TripPdfPhoto = {
  role: "cover", label: "Verona", credit: "Unsplash", creditUrl: "https://unsplash.com", jpeg: JPEG_16X12,
};
const stopPhoto: TripPdfPhoto = {
  role: "stop", label: "Genoa", credit: "Pexels", creditUrl: "https://www.pexels.com", jpeg: JPEG_16X12,
};

/** Every xref offset must point exactly at its "N 0 obj" header. */
function expectValidXref(bytes: Uint8Array) {
  const text = new TextDecoder("latin1").decode(bytes);
  const startxref = Number(text.match(/startxref\n(\d+)/)![1]);
  expect(text.slice(startxref, startxref + 4)).toBe("xref");
  const entries = [...text.slice(startxref).matchAll(/^(\d{10}) 00000 n $/gm)];
  expect(entries.length).toBeGreaterThan(0);
  entries.forEach((entry, i) => {
    const offset = Number(entry[1]);
    expect(text.slice(offset, offset + `${i + 1} 0 obj`.length)).toBe(`${i + 1} 0 obj`);
  });
}

const tour: TripPlan = {
  id: "t1", title: "Riviera tour", kind: "tour",
  startDate: "2027-07-18", endDate: "2027-07-20",
  travellers: [{ id: "a1", displayName: "Anna", ageBand: "adult" }, { id: "a2", displayName: "Ben", ageBand: "adult" }],
  stops: [
    { id: "s1", name: "Verona", countryCode: "IT", arrivalDate: "2027-07-18", departureDate: "2027-07-19" },
    { id: "s2", name: "Genoa", countryCode: "IT", arrivalDate: "2027-07-19", departureDate: "2027-07-20" },
  ],
  transportLegs: [{ id: "l1", fromStopId: "s1", toStopId: "s2", mode: "car", distanceKm: 280, travellers: 2 }],
  accommodations: [{ id: "h1", stopId: "s1", name: "Hotel Verona", checkIn: "2027-07-18", checkOut: "2027-07-19", estimatedTotalEur: 140, bookingStatus: "shortlisted" }],
  activities: [{ id: "ac1", stopId: "s2", date: "2027-07-19", title: "Aquarium", category: "family", estimatedCostEur: 50 }],
  days: [], budgetEur: 900, currency: "EUR",
};

describe("day plans (tour spreadsheet model)", () => {
  it("computes fuel from km x consumption x price and warns on missing hotel", () => {
    const plans = buildDayPlans(tour);
    const drive = plans.find((d) => d.date === "2027-07-19")!;
    expect(drive.km).toBe(280);
    expect(drive.costs.fuel).toBeCloseTo(280 * 0.07 * 1.8, 5);
    expect(drive.sleepStop).toBe("Genoa");
    expect(drive.warnings).toContain("no-hotel");
    expect(dayPlansTotal(plans)).toBeGreaterThan(0);
  });
});

describe("trip PDF", () => {
  it("generates a valid PDF containing stops and budget", () => {
    const bytes = generateTripPdf(tour, [{ label: "Hotel Verona", status: "booked", priceEur: 140 }]);
    const text = new TextDecoder().decode(bytes);
    expect(text.startsWith("%PDF-1.4")).toBe(true);
    expect(text).toContain("%%EOF");
    expect(text).toContain("Verona");
    expect(text).toContain("Genoa");
    expect(text).toContain("900");
    expect(text).toContain("to confirm");
  });
  it("easy trips get the short version", () => {
    const lines = buildTripPdfLines({ ...tour, kind: "easy" });
    expect(lines.join("\n")).toContain("Easy trip");
    expect(lines.join("\n")).not.toContain("DAY BY DAY");
  });
});

describe("trip PDF photos", () => {
  const bookings = [{ label: "Hotel Verona", status: "booked", priceEur: 140, url: "https://example.com/hotel", cancellationDeadline: "2027-07-10" }];

  it("embeds cover and stop photos as DCTDecode images with credits", () => {
    const bytes = generateTripPdf(tour, bookings, undefined, [coverPhoto, stopPhoto]);
    const text = new TextDecoder("latin1").decode(bytes);
    expect(text.startsWith("%PDF-1.4")).toBe(true);
    expect(text).toContain("%%EOF");
    expectValidXref(bytes);
    expect(text.match(/\/Subtype \/Image/g)).toHaveLength(2);
    expect(text.match(/\/Filter \/DCTDecode/g)).toHaveLength(2);
    expect(text).toContain("/Width 16 /Height 12");
    // The raw JPEG bytes are embedded verbatim.
    const jpegStart = text.indexOf("\xff\xd8\xff");
    expect(jpegStart).toBeGreaterThan(0);
    expect(bytes.slice(jpegStart, jpegStart + JPEG_16X12.length)).toEqual(JPEG_16X12);
    // Captions and credits from the catalog data.
    expect(text).toContain("Photo: Unsplash");
    expect(text).toContain("Photo: Pexels");
    expect(text).toContain("Photo credits");
    expect(text).toContain("https://unsplash.com");
  });

  it("keeps the full text content identical with and without photos", () => {
    const withPhotos = new TextDecoder("latin1").decode(generateTripPdf(tour, bookings, undefined, [coverPhoto, stopPhoto]));
    const without = new TextDecoder("latin1").decode(generateTripPdf(tour, bookings));
    for (const needle of [
      "Riviera tour", "Preparation", "Hotel Verona", "booked",
      "https://example.com/hotel", "2027-07-10",
      "Budget", "900", "Logistics", "Verona", "Genoa", "Day by day", "Aquarium", "to confirm",
    ]) {
      expect(withPhotos).toContain(needle);
      expect(without).toContain(needle);
    }
    expect(without).not.toContain("/Subtype /Image");
    expect(without).not.toContain("https://unsplash.com");
    expectValidXref(generateTripPdf(tour, bookings));
  });

  it("ignores non-JPEG photo bytes instead of corrupting the PDF", () => {
    const png = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
    const bytes = generateTripPdf(tour, bookings, undefined, [{ ...coverPhoto, jpeg: png }]);
    const text = new TextDecoder("latin1").decode(bytes);
    expect(text).not.toContain("/Subtype /Image");
    expect(text).toContain("Riviera tour");
    expectValidXref(bytes);
  });

  it("plans cover + deduped stop photos for tours, cover only for easy trips", () => {
    const plan = planTripPdfPhotos(tour);
    expect(plan[0].role).toBe("cover");
    expect(plan[0].label).toBe("Verona");
    // Verona's photo is the cover, so only Genoa gets a stop photo.
    expect(plan.slice(1).map((p) => p.label)).toEqual(["Genoa"]);
    expect(new Set(plan.map((p) => p.image.src)).size).toBe(plan.length);
    expect(planTripPdfPhotos({ ...tour, kind: "easy" }).length).toBeLessThanOrEqual(2); // cover + first stop

    const manyStops: TripPlan = {
      ...tour,
      stops: ["Verona", "Genoa", "Rome", "Venice", "Florence", "Naples", "Milan", "Turin", "Bologna"].map(
        (name, i) => ({ id: `s${i}`, name, countryCode: "IT", arrivalDate: "2027-07-18", departureDate: "2027-07-19" }),
      ),
    };
    expect(planTripPdfPhotos(manyStops).length).toBeLessThanOrEqual(9); // cover + max 8 stops
  });

  it("requests ~1200px JPEG variants from catalog URLs", () => {
    expect(pdfPhotoUrl("https://images.unsplash.com/photo-x?auto=format&fit=crop&w=2400&h=1500&q=82"))
      .toBe("https://images.unsplash.com/photo-x?fit=crop&w=1200&h=750&q=82&fm=jpg");
    expect(pdfPhotoUrl("https://images.pexels.com/photos/1/p.jpeg?auto=compress&cs=tinysrgb&w=1600"))
      .toContain("w=1200");
    expect(pdfPhotoUrl("https://example.com/photo.jpg")).toBe("https://example.com/photo.jpg");
  });

  it("falls back silently when photo downloads fail or are not JPEGs", async () => {
    const failing = async () => { throw new Error("CORS"); };
    await expect(fetchTripPdfPhotos(tour, failing)).resolves.toEqual([]);

    const png = async () => new Uint8Array([0x89, 0x50, 0x4e, 0x47]);
    await expect(fetchTripPdfPhotos(tour, png)).resolves.toEqual([]);

    let calls = 0;
    const flaky = async () => {
      calls += 1;
      if (calls === 1) throw new Error("network");
      return JPEG_16X12;
    };
    const partial = await fetchTripPdfPhotos(tour, flaky);
    expect(partial).toHaveLength(1);
    expect(partial[0].role).toBe("stop");
    expect(partial[0].credit).toBeTruthy();

    const all = await fetchTripPdfPhotos(tour, async () => JPEG_16X12);
    expect(all.map((p) => p.role)).toEqual(["cover", "stop"]);
    // And the resulting PDF is valid.
    expectValidXref(generateTripPdf(tour, bookings, undefined, all));
  });

  it("proxy allowlist accepts only catalog URLs and their PDF variants", () => {
    const plan = planTripPdfPhotos(tour);
    for (const item of plan) {
      expect(isAllowedTripPhotoUrl(item.image.src)).toBe(true);
      expect(isAllowedTripPhotoUrl(pdfPhotoUrl(item.image.src))).toBe(true);
    }
    expect(isAllowedTripPhotoUrl("https://example.com/photo.jpg")).toBe(false);
    expect(isAllowedTripPhotoUrl("https://images.unsplash.com/photo-other?w=1200&fm=jpg")).toBe(false);
    expect(isAllowedTripPhotoUrl("http://169.254.169.254/latest/meta-data/")).toBe(false);
    expect(isAllowedTripPhotoUrl("")).toBe(false);
  });

  it("parses JPEG dimensions and rejects other formats", () => {
    expect(parseJpegInfo(JPEG_16X12)).toEqual({ width: 16, height: 12, components: 3 });
    expect(parseJpegInfo(new Uint8Array([0x89, 0x50, 0x4e, 0x47]))).toBeNull();
    expect(parseJpegInfo(new Uint8Array([]))).toBeNull();
  });
});


describe("editorial PDF v2", () => {
  const bookings = [{ label: "Hotel Verona", status: "booked", priceEur: 140, url: "https://example.com/hotel", cancellationDeadline: "2027-07-10" }];

  it("has cover, contents, preparation, logistics, itinerary and day-by-day sections", () => {
    const bytes = generateTripPdf(tour, bookings, undefined, [coverPhoto, stopPhoto]);
    const text = new TextDecoder("latin1").decode(bytes);
    for (const needle of [
      "In this guide", "Preparation", "Logistics", "Itinerary", "Day by day",
      "Cancellation deadlines", "Before you leave", "Route map", "WHAT TO SEE",
      "Photo credits", "page 2 of",
    ]) expect(text).toContain(needle);
    expect(countPdfPages(bytes)).toBeGreaterThanOrEqual(7);
    expectValidXref(bytes);
  });

  it("easy trips are shorter than tours", () => {
    const easyPages = countPdfPages(generateTripPdf({ ...tour, kind: "easy" }, bookings));
    const tourPages = countPdfPages(generateTripPdf(tour, bookings));
    expect(easyPages).toBeLessThan(tourPages);
    const lines = buildTripPdfLines({ ...tour, kind: "easy" }).join("\n");
    expect(lines).toContain("THE PLAN");
    expect(lines).not.toContain("DAY BY DAY");
  });

  it("marks missing local highlights as to confirm instead of inventing them", () => {
    const guides = buildStopGuides(tour);
    // Verona/Genoa are not in the destination catalog and Genoa has the
    // only activity, so Verona must stay honest.
    expect(guides[0].summary).toBeUndefined();
    expect(guides[0].activities).toEqual([]);
    const lines = buildTripPdfLines(tour, bookings).join("\n");
    expect(lines).toContain("Local highlights not recorded yet");
    expect(lines).toContain("Address / phone: to confirm");
  });

  it("uses catalog summary and ratings when the stop is in the catalog", () => {
    const vienna: TripPlan = {
      ...tour,
      stops: [{ id: "s1", name: "Vienna", countryCode: "AT", latitude: 48.2, longitude: 16.37, arrivalDate: "2027-07-18", departureDate: "2027-07-20" }],
    };
    const guides = buildStopGuides(vienna);
    expect(guides[0].summary).toContain("Museums");
    expect(guides[0].ratings).toContain("Family score 8/10");
    expect(buildTripPdfLines(vienna).join("\n")).toContain("destination catalog");
  });

  it("renders Italian labels and accents", () => {
    const bytes = generateTripPdf(tour, bookings, undefined, [], { language: "it" });
    const text = new TextDecoder("latin1").decode(bytes);
    expect(text).toContain("Preparazione");
    expect(text).toContain("Scadenze di cancellazione");
    expect(text).toContain("Giorno per giorno");
    expect(buildTripPdfLines(tour, bookings, undefined, "it").join("\n")).toContain("da confermare");
  });
});
