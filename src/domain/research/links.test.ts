import { describe, expect, it } from "vitest";
import { buildDestinationResearchLinks } from "./links";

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
});
