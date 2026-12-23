import { fmtRange } from "@/lib/format";
import type { ISODate } from "../calendar/dates";
import type { Party } from "./lodging";
import { countryCode } from "./transport";

export type MailLang = "it" | "de" | "en";

/** The hotel's language, from its country: Italian, German, or English for everyone else. */
export function hotelLang(country?: string): MailLang {
  const c = countryCode(country);
  if (c === "IT" || c === "SM") return "it";
  if (c === "DE" || c === "AT" || c === "CH" || c === "LI") return "de";
  return "en";
}

/** Saving for the stay when booking direct, only when both prices were actually seen. */
export function directSaving(portalPerNight: number | undefined, directPerNight: number | undefined, nights: number): number | null {
  if (!portalPerNight || !directPerNight || directPerNight >= portalPerNight) return null;
  return Math.round((portalPerNight - directPerNight) * nights);
}

const fmtDay = (d: ISODate, lang: MailLang) =>
  new Date(`${d}T12:00:00Z`).toLocaleDateString({ it: "it-IT", de: "de-DE", en: "en-GB" }[lang], { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });

/** A polite request for the best direct price, in the hotel's language. The family sends it themselves. */
export function directOfferMail(q: {
  lang: MailLang; hotel: string; from: ISODate; to: ISODate; nights: number; party: Party; room?: string; portal?: { name: string; perNight: number };
}): { subject: string; body: string } {
  const { lang, party } = q;
  const kids = party.childAges.length;
  const ages = party.childAges.join(", ");
  const n = party.adults;
  const adults = { it: n === 1 ? "1 adulto" : `${n} adulti`, de: n === 1 ? "1 Erwachsener" : `${n} Erwachsene`, en: n === 1 ? "1 adult" : `${n} adults` }[lang];
  const from = fmtDay(q.from, lang);
  const to = fmtDay(q.to, lang);
  if (lang === "it") {
    return {
      subject: `Richiesta disponibilità ${fmtRange(q.from, q.to, "it")}: ${adults}${kids ? ` e ${kids} bambini` : ""}`,
      body: [
        `Buongiorno,`,
        ``,
        `vorremmo soggiornare da voi dal ${from} al ${to} (${q.nights} notti): ${adults}${kids ? ` e ${kids} bambini di ${ages} anni` : ""}.`,
        q.room ? `Cerchiamo: ${q.room}.` : `Cerchiamo una sistemazione in cui dormire tutti insieme (camera familiare o due camere vicine).`,
        q.portal ? `Su ${q.portal.name} abbiamo visto circa ${q.portal.perNight} € a notte.` : ``,
        `Prenotando direttamente con voi, potete farci un'offerta migliore (prezzo, colazione inclusa o cancellazione gratuita)?`,
        ``,
        `Grazie e cordiali saluti`,
      ].filter((l, i, a) => l !== `` || a[i - 1] !== ``).join("\n"),
    };
  }
  if (lang === "de") {
    return {
      subject: `Anfrage ${fmtRange(q.from, q.to, "de")}: ${adults}${kids ? `, ${kids} Kinder` : ""}`,
      body: [
        `Guten Tag,`,
        ``,
        `wir möchten vom ${from} bis zum ${to} (${q.nights} Nächte) bei Ihnen übernachten: ${adults}${kids ? ` und ${kids} Kinder (${ages} Jahre)` : ""}.`,
        q.room ? `Wir suchen: ${q.room}.` : `Wir suchen eine Unterkunft, in der wir alle zusammen schlafen können (Familienzimmer oder zwei benachbarte Zimmer).`,
        q.portal ? `Auf ${q.portal.name} haben wir etwa ${q.portal.perNight} € pro Nacht gesehen.` : ``,
        `Können Sie uns bei direkter Buchung ein besseres Angebot machen (Preis, Frühstück inklusive oder kostenlose Stornierung)?`,
        ``,
        `Vielen Dank und freundliche Grüße`,
      ].filter((l, i, a) => l !== `` || a[i - 1] !== ``).join("\n"),
    };
  }
  return {
    subject: `Availability ${fmtRange(q.from, q.to)}: ${adults}${kids ? `, ${kids} children` : ""}`,
    body: [
      `Hello,`,
      ``,
      `we would like to stay with you from ${from} to ${to} (${q.nights} nights): ${adults}${kids ? ` and ${kids} children aged ${ages}` : ""}.`,
      q.room ? `We are looking for: ${q.room}.` : `We are looking for a room where we can all sleep together (family room or two adjoining rooms).`,
      q.portal ? `On ${q.portal.name} we saw about ${q.portal.perNight} € per night.` : ``,
      `If we book directly with you, could you make us a better offer (price, breakfast included or free cancellation)?`,
      ``,
      `Thank you and kind regards`,
    ].filter((l, i, a) => l !== `` || a[i - 1] !== ``).join("\n"),
  };
}

export function mailtoUrl(to: string, m: { subject: string; body: string }): string {
  return `mailto:${encodeURIComponent(to)}?subject=${encodeURIComponent(m.subject)}&body=${encodeURIComponent(m.body)}`;
}
