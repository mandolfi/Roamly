import type { Locale } from "@/i18n";

type Copy = {
  title: string;
  lead: string;
  cta: string;
  ctaNote: string;
  how: string;
  ribbonTitle: string;
  ribbonSummary: (trips: number, away: number, leave: number) => string;
  legend: { school: string; holiday: string; trip: string };
  months: string[];
  trips: { easter: string; whitsun: string; summer: string; xmas: string };
  kindsTitle: string;
  kinds: { title: string; text: string }[];
  agentTitle: string;
  agentText: string;
  agentContext: string;
  tweaks: string[];
  ideas: { name: string; why: string; travel: string }[];
  stepsTitle: string;
  steps: { title: string; text: string }[];
  priceTitle: string;
  prices: { name: string; price: string; text: string }[];
  priceLink: string;
  finalTitle: string;
};

const it: Copy = {
  title: "Più vacanze, meno giorni di ferie.",
  lead: "Roamly mette in fila scuola, ponti e ferie di tutta la famiglia, trova i periodi migliori dell'anno e vi aiuta a decidere dove andare.",
  cta: "Pianifica il tuo anno",
  ctaNote: "Gratis, senza carta di credito",
  how: "Come funziona",
  ribbonTitle: "Un anno d'esempio: famiglia di Monaco di Baviera, 2027",
  ribbonSummary: (t, a, l) => `${t} viaggi, ${a} giorni via, ${l} giorni di ferie a testa`,
  legend: { school: "Scuola chiusa", holiday: "Festivo", trip: "Viaggio" },
  months: ["Gen", "Feb", "Mar", "Apr", "Mag", "Giu", "Lug", "Ago", "Set", "Ott", "Nov", "Dic"],
  trips: { easter: "Venezia", whitsun: "Lago di Garda", summer: "Liguria", xmas: "Vienna" },
  kindsTitle: "Che vacanza vi va quest'anno?",
  kinds: [
    { title: "Mare", text: "Acqua bassa per i piccoli e la spiaggia a due passi dall'alloggio." },
    { title: "Montagna", text: "Laghi, malghe e sentieri che i bambini finiscono volentieri." },
    { title: "Città", text: "Torri, musei e gelaterie, con giornate a misura di famiglia." },
    { title: "On the road", text: "Tappe brevi e posti belli dove fermarsi lungo la strada." },
  ],
  agentTitle: "Tre mete, non trecento.",
  agentText: "Per ogni periodo l'agente propone tre mete concrete, con il motivo e il tempo di viaggio da casa vostra. Non vi convincono? Un clic e cambiano.",
  agentContext: "Ponte di Pentecoste, da Monaco, 6 notti",
  tweaks: ["Più vicino", "Meno caro", "Più natura", "Senza aereo"],
  ideas: [
    { name: "Venezia e il Lido", why: "Spiaggia al mattino, vaporetto e calli al pomeriggio.", travel: "5 h in auto" },
    { name: "Val di Funes", why: "Prati, malghe e passeggiate facili, fresco anche a fine maggio.", travel: "3 h 30 in auto" },
    { name: "Vienna", why: "Prater, Schönbrunn e il museo di storia naturale.", travel: "4 h in treno" },
  ],
  stepsTitle: "Come funziona",
  steps: [
    { title: "Raccontateci la famiglia", text: "Regione, scuola dei bambini e giorni di ferie di ciascun adulto." },
    { title: "Scegliete i periodi", text: "Per ogni vacanza fino a tre varianti, con le ferie che ciascuna costa." },
    { title: "Decidete e prenotate", text: "Mete, tappe, alloggi e la lista delle prenotazioni, tutto in un posto." },
  ],
  priceTitle: "Il planner dell'anno è gratis.",
  prices: [
    { name: "Gratis", price: "0 €", text: "Calendario, varianti, budget e 3 ricerche di mete all'anno." },
    { name: "Viaggio singolo", price: "12 €", text: "Tappe, cose da vedere, alloggi, PDF e Missione per i bambini." },
    { name: "Pass Anno", price: "39 €", text: "Tutto, per tutti i viaggi dell'anno e tutta la famiglia." },
  ],
  priceLink: "Vedi i dettagli",
  finalTitle: "Dove sarete l'estate prossima?",
};

const de: Copy = {
  title: "Mehr Urlaub, weniger Urlaubstage.",
  lead: "Roamly legt Schulferien, Brückentage und Urlaub der ganzen Familie übereinander, findet die besten Zeiträume des Jahres und hilft bei der Wahl des Ziels.",
  cta: "Jahr planen",
  ctaNote: "Kostenlos, ohne Kreditkarte",
  how: "So funktioniert's",
  ribbonTitle: "Ein Beispieljahr: Familie aus München, 2027",
  ribbonSummary: (t, a, l) => `${t} Reisen, ${a} Tage unterwegs, ${l} Urlaubstage pro Person`,
  legend: { school: "Schulfrei", holiday: "Feiertag", trip: "Reise" },
  months: ["Jan", "Feb", "Mär", "Apr", "Mai", "Jun", "Jul", "Aug", "Sep", "Okt", "Nov", "Dez"],
  trips: { easter: "Venedig", whitsun: "Gardasee", summer: "Ligurien", xmas: "Wien" },
  kindsTitle: "Worauf habt ihr dieses Jahr Lust?",
  kinds: [
    { title: "Meer", text: "Flaches Wasser für die Kleinen, der Strand gleich bei der Unterkunft." },
    { title: "Berge", text: "Seen, Almen und Wege, die Kinder gern zu Ende gehen." },
    { title: "Stadt", text: "Türme, Museen und Eisdielen, in familientauglichem Tempo." },
    { title: "Roadtrip", text: "Kurze Etappen und schöne Orte für einen Halt unterwegs." },
  ],
  agentTitle: "Drei Ziele, nicht dreihundert.",
  agentText: "Für jeden Zeitraum schlägt der Assistent drei konkrete Ziele vor, mit Begründung und Reisezeit ab eurer Haustür. Nicht überzeugt? Ein Klick, und es gibt neue.",
  agentContext: "Pfingstferien, ab München, 6 Nächte",
  tweaks: ["Näher", "Günstiger", "Mehr Natur", "Ohne Flug"],
  ideas: [
    { name: "Venedig und Lido", why: "Vormittags Strand, nachmittags Vaporetto und Gassen.", travel: "5 Std. mit dem Auto" },
    { name: "Villnößtal", why: "Wiesen, Almen und leichte Wanderungen, auch Ende Mai angenehm kühl.", travel: "3,5 Std. mit dem Auto" },
    { name: "Wien", why: "Prater, Schönbrunn und das Naturhistorische Museum.", travel: "4 Std. mit dem Zug" },
  ],
  stepsTitle: "So funktioniert's",
  steps: [
    { title: "Erzählt uns von eurer Familie", text: "Bundesland, Schule der Kinder und Urlaubstage jedes Erwachsenen." },
    { title: "Zeiträume wählen", text: "Bis zu drei Varianten pro Urlaub, mit den Urlaubstagen, die jede kostet." },
    { title: "Entscheiden und buchen", text: "Ziele, Etappen, Unterkünfte und die Buchungsliste an einem Ort." },
  ],
  priceTitle: "Die Jahresplanung ist kostenlos.",
  prices: [
    { name: "Kostenlos", price: "0 €", text: "Kalender, Varianten, Budget und 3 Zielsuchen pro Jahr." },
    { name: "Einzelne Reise", price: "12 €", text: "Etappen, Sehenswertes, Unterkünfte, PDF und Kinder-Mission." },
    { name: "Jahrespass", price: "39 €", text: "Alles, für alle Reisen des Jahres und die ganze Familie." },
  ],
  priceLink: "Details ansehen",
  finalTitle: "Wo seid ihr nächsten Sommer?",
};

const en: Copy = {
  title: "More holidays, fewer days of leave.",
  lead: "Roamly lines up school breaks, long weekends and everyone's leave, finds the best periods of the year and helps you decide where to go.",
  cta: "Plan your year",
  ctaNote: "Free, no credit card",
  how: "How it works",
  ribbonTitle: "A sample year: a family from Munich, 2027",
  ribbonSummary: (t, a, l) => `${t} trips, ${a} days away, ${l} days of leave each`,
  legend: { school: "School closed", holiday: "Public holiday", trip: "Trip" },
  months: ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"],
  trips: { easter: "Venice", whitsun: "Lake Garda", summer: "Liguria", xmas: "Vienna" },
  kindsTitle: "What kind of holiday this year?",
  kinds: [
    { title: "Sea", text: "Shallow water for the little ones and the beach right by your stay." },
    { title: "Mountains", text: "Lakes, alpine huts and trails kids are happy to finish." },
    { title: "City", text: "Towers, museums and ice cream, at a family pace." },
    { title: "On the road", text: "Short legs and lovely places to stop along the way." },
  ],
  agentTitle: "Three places, not three hundred.",
  agentText: "For each period the agent suggests three concrete places, with the reason and the travel time from your home. Not convinced? One click and you get new ones.",
  agentContext: "Whitsun break, from Munich, 6 nights",
  tweaks: ["Closer", "Cheaper", "More nature", "No flights"],
  ideas: [
    { name: "Venice and the Lido", why: "Beach in the morning, vaporetto and alleys in the afternoon.", travel: "5 h by car" },
    { name: "Val di Funes", why: "Meadows, alpine huts and easy walks, still cool in late May.", travel: "3 h 30 by car" },
    { name: "Vienna", why: "The Prater, Schönbrunn and the natural history museum.", travel: "4 h by train" },
  ],
  stepsTitle: "How it works",
  steps: [
    { title: "Tell us about your family", text: "Region, the children's school and each adult's days of leave." },
    { title: "Pick your periods", text: "Up to three options per holiday, with the leave each one costs." },
    { title: "Decide and book", text: "Places, stops, stays and your booking list, all in one place." },
  ],
  priceTitle: "Planning your year is free.",
  prices: [
    { name: "Free", price: "0 €", text: "Calendar, options, budget and 3 destination searches a year." },
    { name: "Single trip", price: "12 €", text: "Stops, things to see, stays, PDF and the kids' mission." },
    { name: "Year Pass", price: "39 €", text: "Everything, for every trip of the year and the whole family." },
  ],
  priceLink: "See the details",
  finalTitle: "Where will you be next summer?",
};

export const LANDING_COPY: Record<Locale, Copy> = { it, de, en };
