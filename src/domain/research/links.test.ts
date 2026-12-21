import { describe, expect, it } from "vitest";
import { RESEARCH_LINK_CATEGORIES, buildDestinationResearchLinks, buildResearchLinks } from "./links";

describe("buildDestinationResearchLinks", () => {
  it("creates date- and party-specific research links", () => {
    const links = buildDestinationResearchLinks({
      originCity: "Munich", destination: "South Tyrol", startDate: "2027-08-01", endDate: "2027-08-08",
      adults: 2, children: 2, preferredTransportModes: ["train", "car"],
    });
    const transport = decodeURIComponent(new URL(links.transport).searchParams.get("q") ?? "");
    const stays = decodeURIComponent(new URL(links.stays).searchParams.get("q") ?? "");
    expect(transport).toContain("Munich");
    expect(transport).toContain("2027-08-01 to 2027-08-08");
    expect(transport).toContain("2 adults, 2 children");
    expect(transport).toContain("train or car");
    expect(stays).toContain("family accommodation in South Tyrol");
  });

  it("falls back to Munich when the origin is blank", () => {
    const links = buildDestinationResearchLinks({originCity:" ",destination:"Vienna",startDate:"2027-05-01",endDate:"2027-05-04",adults:1,children:0});
    expect(decodeURIComponent(new URL(links.transport).searchParams.get("q") ?? "")).toContain("from Munich");
  });

  it("collapses repeated whitespace in place names", () => {
    const links = buildDestinationResearchLinks({
      originCity: "Munich", destination: "South   Tyrol", startDate: "2027-08-01", endDate: "2027-08-08",
      adults: 2, children: 0,
    });
    const stays = decodeURIComponent(new URL(links.stays).searchParams.get("q") ?? "");
    expect(stays).toContain("South Tyrol");
    expect(stays).not.toContain("South   Tyrol");
  });
});

describe("buildResearchLinks", () => {
  const query = {
    destination: "Vienna",
    originCity: "Munich",
    startDate: "2027-05-01",
    endDate: "2027-05-04",
    adults: 2,
    children: 2,
  };

  it("covers every PRD research category with labelled https links", () => {
    const links = buildResearchLinks(query);
    expect(links.map((link) => link.category)).toEqual([...RESEARCH_LINK_CATEGORIES]);
    expect(RESEARCH_LINK_CATEGORIES).toHaveLength(14);
    for (const link of links) {
      expect(link.url.startsWith("https://")).toBe(true);
      expect(link.provider.length).toBeGreaterThan(0);
      expect(link.note).toContain("External search");
      expect(decodeURIComponent(link.url)).toContain("Vienna");
    }
  });

  it("pre-fills dates and party where the provider supports it", () => {
    const links = buildResearchLinks(query);
    const hotels = links.find((link) => link.category === "hotels");
    expect(hotels?.url).toContain("checkin=2027-05-01");
    expect(hotels?.url).toContain("group_adults=2");
    expect(hotels?.url).toContain("group_children=2");
    const flights = links.find((link) => link.category === "flights");
    expect(decodeURIComponent(flights?.url ?? "")).toContain("Munich");
  });

  it("filters to requested categories", () => {
    const links = buildResearchLinks({ ...query, categories: ["museums", "zoos"] });
    expect(links.map((link) => link.category)).toEqual(["museums", "zoos"]);
  });
});
