import { addDays, type ISODate } from "../calendar/dates";

/** An all-day appointment; `to` is its last day. */
export type Appointment = { uid: string; title: string; from: ISODate; to: ISODate; location?: string; url?: string; alertDaysBefore?: number };

const day = (d: ISODate) => d.replaceAll("-", "");
const escape = (s: string) => s.replace(/([\\;,])/g, "\\$1").replace(/\r?\n/g, "\\n");

/** A one-event .ics file. */
export function ics(a: Appointment, now = new Date()): string {
  const alert = a.alertDaysBefore
    ? // All-day events start at midnight: this fires at 09:00, that many days earlier.
      ["BEGIN:VALARM", "ACTION:DISPLAY", `DESCRIPTION:${escape(a.title)}`, `TRIGGER:-P${a.alertDaysBefore - 1}DT15H`, "END:VALARM"]
    : [];
  return [
    "BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//Roamly//EN", "BEGIN:VEVENT",
    `UID:${a.uid}@roamly`,
    `DTSTAMP:${now.toISOString().replace(/[-:]|\.\d{3}/g, "")}`,
    `DTSTART;VALUE=DATE:${day(a.from)}`,
    `DTEND;VALUE=DATE:${day(addDays(a.to, 1))}`,
    `SUMMARY:${escape(a.title)}`,
    ...(a.location ? [`LOCATION:${escape(a.location)}`] : []),
    ...(a.url ? [`URL:${a.url}`] : []),
    ...alert,
    "END:VEVENT", "END:VCALENDAR", "",
  ].join("\r\n");
}

/** Google Calendar's prefilled "new event" page. It cannot carry an alert. */
export function googleCalendarUrl(a: Appointment): string {
  const q = new URLSearchParams({ action: "TEMPLATE", text: a.title, dates: `${day(a.from)}/${day(addDays(a.to, 1))}` });
  if (a.location) q.set("location", a.location);
  if (a.url) q.set("details", a.url);
  return `https://calendar.google.com/calendar/render?${q}`;
}
