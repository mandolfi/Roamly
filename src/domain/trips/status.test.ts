import { expect, test } from "vitest";
import { newTrip } from "./factory";
import { deriveStatus, missingChoices, withStatus } from "./status";
import type { Trip } from "./types";

const base = (): Trip => ({
  ...newTrip({ id: "t", householdId: "h", year: 2027, periodId: "p", from: "2027-05-15", to: "2027-05-23", title: "Madrid", type: "citta", now: "2026-12-01T00:00:00Z" }),
  destination: { name: "Madrid", lat: 40.4, lng: -3.7 },
});
const bed = { id: "b", place: { name: "Madrid", lat: 40.4, lng: -3.7 }, from: "2027-05-15", to: "2027-05-23", lodgings: [{ id: "l", name: "H", kind: "hotel" as const, url: "", chosen: true }] };
const row = (status: "prenotato" | "da_prenotare") => ({ id: "1", kind: "volo" as const, title: "Flights", status });
const today = "2027-01-01";

test("the status follows the choices and the bookings", () => {
  expect(deriveStatus(base(), today)).toBe("scelto");
  expect(deriveStatus({ ...base(), transportMode: "aereo" }, today)).toBe("in_pianificazione");
  const planned: Trip = { ...base(), transportMode: "aereo", bases: [bed], bookings: [row("da_prenotare")] };
  expect(deriveStatus(planned, today)).toBe("pianificato");
  expect(deriveStatus({ ...planned, bookings: [row("prenotato")] }, today)).toBe("prenotato");
  expect(deriveStatus(planned, "2027-06-01")).toBe("fatto");
  expect(deriveStatus({ ...base(), destination: undefined }, today)).toBe("idea");
});

test("one booked flight is not a booked trip, and a day trip needs no bed", () => {
  expect(missingChoices({ ...base(), bookings: [row("prenotato")] })).toEqual(["lodging"]);
  expect(missingChoices({ ...base(), to: "2027-05-15", transportMode: "auto" })).toEqual([]);
});

test("a status set by hand stays", () => {
  expect(withStatus({ ...base(), status: "pianificato", statusManual: true }, today).status).toBe("pianificato");
  expect(withStatus({ ...base(), status: "pianificato" }, today).status).toBe("scelto");
});
