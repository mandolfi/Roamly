import { msg, type T } from "./core";

/**
 * Calendar data (school holidays, public holidays, generated periods and options) is stored with Italian names.
 * This maps each one to its English source string, so it can be shown in the family's language.
 */
const EN: Record<string, string> = {
  Natale: msg("Christmas"), Pasqua: msg("Easter"), Estate: msg("Summer"), Autunno: msg("Autumn"), Pentecoste: msg("Whitsun"),
  "Vacanze invernali": msg("Winter holidays"), Semesterferien: msg("Semester break"), Carnevale: msg("Carnival"),
  "Ascensione/Pentecoste": msg("Ascension/Whitsun"), "Ponte di maggio": msg("May long weekend"),
  "Santo Stefano": msg("St Stephen's Day"), Ognissanti: msg("All Saints' Day"), "Lunedì di Pentecoste": msg("Whit Monday"),
  "Festa del lavoro": msg("Labour Day"), Epifania: msg("Epiphany"), Capodanno: msg("New Year's Day"), Ascensione: msg("Ascension Day"),
  "Lunedì di Pasqua": msg("Easter Monday"), "Lunedì dell'Angelo": msg("Easter Monday"), Immacolata: msg("Immaculate Conception"),
  "Corpus Domini": msg("Corpus Christi"), "Buß- und Bettag": msg("Day of Repentance"), "Giorno di penitenza": msg("Day of Repentance"),
  Assunzione: msg("Assumption Day"), Ferragosto: msg("Assumption Day"), "Venerdì Santo": msg("Good Friday"),
  "San Francesco d'Assisi": msg("St Francis of Assisi"), "Giorno dell'unità tedesca": msg("German Unity Day"),
  "Giornata dei bambini": msg("Children's Day"), "Festa nazionale": msg("National Day"), "Festa della donna": msg("Women's Day"),
  "Festa della Riforma": msg("Reformation Day"), "Festa della Repubblica": msg("Republic Day"), "Festa della Liberazione": msg("Liberation Day"),
  Chiusura: msg("School closed"), Ponte: msg("Long weekend"),
  "Weekend lungo": msg("Long weekend"), "Tutto il periodo": msg("Whole period"), "1ª settimana": msg("1st week"), "2ª settimana": msg("2nd week"),
  "1 settimana": msg("1 week"), "2 settimane": msg("2 weeks"), "3 settimane": msg("3 weeks"),
};

/** A calendar name in the family's language; names the family typed stay as they are. */
export function calName(name: string, t: T): string {
  const en = EN[name];
  return en ? t(en) : name;
}
