import type { TripPlan } from "./types";
import {
  drawRouteMap, eurSymbol, fetchTripPdfPhotos, nightsBetween, parseJpegInfo,
  pdfSectionHeader, pdfSubhead, wrapPdfText,
  PdfDoc, PDF_COLORS, PDF_CONTENT_W, PDF_MARGIN, PDF_PAGE_H, PDF_PAGE_W,
  type PdfChild, type PdfLanguage, type TripPdfOptions, type TripPdfPhoto,
} from "./pdf";

/**
 * Kids "Mission" PDF: explorer cover, route map with a space to mark
 * the favourite stop with an X, age-adapted observation missions per
 * stop, a quiz built only from the trip data, first words in the local
 * language (curated basic vocabulary for the countries below; a
 * generic "ask a local" page otherwise — never invented words), a
 * trolley drawing page and a stamps/certificate page.
 */

const KIDS_LABELS = {
  en: {
    mission: "MISSION", explorers: "Explorers", route: "Our route",
    favourite: "Draw a big X on your favourite stop — or colour its star!",
    missions: "Your missions", quiz: "Explorer quiz",
    quizIntro: "Answer using the route map and your trip. Grown-ups: answers at the bottom.",
    answers: "Answers for grown-ups",
    firstWords: "First words", sayIt: "Say it like this", meaning: "Meaning",
    wordsIntro: "Try these words with the people you meet. Smile — it works in every language!",
    wordsGeneric: "We do not have a word list for this destination yet. Your mission: ask a local person how to say hello and thank you, and write the words here!",
    drawTrolley: "Draw your trolley",
    drawTrolleyIntro: "Colour the trolley and draw what you will pack inside. Do not forget your favourite toy!",
    iWillPack: "I will pack:",
    stamps: "Stamps & stickers",
    stampsIntro: "Collect a stamp, sticker or drawing in every circle when you complete a stop.",
    certificate: "Explorer certificate",
    certificateText: "This explorer completed the mission!",
    name: "Name", date: "Date", signature: "Grown-up signature",
    drawFound: "Draw the best thing you found here:",
    page: "page", of: "of", yearsOld: "years old",
  },
  it: {
    mission: "MISSIONE", explorers: "Esploratori", route: "La nostra rotta",
    favourite: "Disegna una grande X sulla tua tappa preferita — o colora la sua stella!",
    missions: "Le tue missioni", quiz: "Quiz dell'esploratore",
    quizIntro: "Rispondi usando la mappa della rotta e il tuo viaggio. Adulti: risposte in fondo.",
    answers: "Risposte per gli adulti",
    firstWords: "Prime parole", sayIt: "Si dice così", meaning: "Significa",
    wordsIntro: "Prova queste parole con le persone che incontri. Sorridi — funziona in ogni lingua!",
    wordsGeneric: "Non abbiamo ancora un elenco di parole per questa destinazione. La tua missione: chiedi a una persona del posto come si dice ciao e grazie, e scrivi qui le parole!",
    drawTrolley: "Disegna il tuo trolley",
    drawTrolleyIntro: "Colora il trolley e disegna cosa metterai dentro. Non dimenticare il tuo gioco preferito!",
    iWillPack: "Metterò in valigia:",
    stamps: "Timbri e sticker",
    stampsIntro: "Raccogli un timbro, uno sticker o un disegno in ogni cerchio quando completi una tappa.",
    certificate: "Diploma dell'esploratore",
    certificateText: "Questo esploratore ha completato la missione!",
    name: "Nome", date: "Data", signature: "Firma di un adulto",
    drawFound: "Disegna la cosa più bella che hai trovato qui:",
    page: "pagina", of: "di", yearsOld: "anni",
  },
  de: {
    mission: "MISSION", explorers: "Entdecker", route: "Unsere Route",
    favourite: "Male ein großes X auf deinen Lieblingsstopp — oder färbe seinen Stern!",
    missions: "Deine Missionen", quiz: "Entdecker-Quiz",
    quizIntro: "Antworte mit der Routenkarte und deiner Reise. Erwachsene: Antworten unten.",
    answers: "Antworten für Erwachsene",
    firstWords: "Erste Wörter", sayIt: "So spricht man es", meaning: "Bedeutung",
    wordsIntro: "Probiere diese Wörter bei den Menschen, die du triffst. Lächle — das geht in jeder Sprache!",
    wordsGeneric: "Für dieses Ziel haben wir noch keine Wortliste. Deine Mission: Frage jemanden vor Ort, wie man Hallo und Danke sagt, und schreibe die Wörter hier auf!",
    drawTrolley: "Male deinen Trolley",
    drawTrolleyIntro: "Male den Trolley aus und zeichne, was du einpackst. Vergiss dein Lieblingsspielzeug nicht!",
    iWillPack: "Ich packe ein:",
    stamps: "Stempel & Sticker",
    stampsIntro: "Sammle einen Stempel, Sticker oder eine Zeichnung in jedem Kreis, wenn du einen Stopp geschafft hast.",
    certificate: "Entdecker-Urkunde",
    certificateText: "Dieser Entdecker hat die Mission geschafft!",
    name: "Name", date: "Datum", signature: "Unterschrift eines Erwachsenen",
    drawFound: "Male das Schönste, das du hier gefunden hast:",
    page: "Seite", of: "von", yearsOld: "Jahre alt",
  },
} as const;

type KidsLabels = (typeof KIDS_LABELS)["en"];
const kidsLabels = (language: PdfLanguage = "en"): KidsLabels =>
  KIDS_LABELS[language] as KidsLabels;

export function childrenFromTrip(trip: TripPlan): PdfChild[] {
  return trip.travellers
    .filter((t) => t.ageBand === "child")
    .map((t) => ({ name: t.displayName }));
}

export type MissionTier = "young" | "mid" | "older";

export function missionTier(children: PdfChild[]): MissionTier {
  const ages = children.map((c) => c.age).filter((a): a is number => a != null);
  const youngest = ages.length ? Math.min(...ages) : 8;
  return youngest < 6 ? "young" : youngest <= 9 ? "mid" : "older";
}

const MISSION_TEMPLATES: Record<PdfLanguage, Record<MissionTier, Array<(stop: string) => string>>> = {
  en: {
    young: [
      (s) => `Colour hunt in ${s}: find something red, something blue and something yellow. Point and shout the colour!`,
      (s) => `Count 5 round things in ${s} on your fingers.`,
      (s) => `Find the first letter of ${s} on a sign. Trace it in the air with your finger.`,
      () => "Listen: what is the loudest sound here? What is the quietest?",
    ],
    mid: [
      (s) => `Scavenger hunt in ${s}: find something older than you, something taller than a grown-up, and something that smells good.`,
      (s) => `Copy one word from a sign in ${s} here and ask a grown-up what it means.`,
      (s) => `Count the steps, windows or boats you can see in ${s}. Write the number and try to beat it at the next stop.`,
      () => "Spot 3 different animals or birds. Draw your favourite in the box below.",
    ],
    older: [
      (s) => `Detective in ${s}: find a date or a number on a building or sign. What do you think it means? Ask a grown-up to check.`,
      (s) => `Navigator: before leaving ${s}, guess the kilometres to the next stop, then compare with the plan. Closest guess wins.`,
      (s) => `Interview mission: ask a grown-up one question about ${s} that you really want answered. Write the answer in your own words.`,
      () => "Photo journalist: choose the one view that best tells the story of this stop and explain why to your family.",
    ],
  },
  it: {
    young: [
      (s) => `Caccia ai colori a ${s}: trova qualcosa di rosso, qualcosa di blu e qualcosa di giallo. Indica e grida il colore!`,
      (s) => `Conta 5 cose rotonde a ${s} sulle dita.`,
      (s) => `Trova la prima lettera di ${s} su un cartello. Disegnala in aria con il dito.`,
      () => "Ascolta: qual è il suono più forte qui? E il più piano?",
    ],
    mid: [
      (s) => `Caccia al tesoro a ${s}: trova qualcosa di più vecchio di te, qualcosa di più alto di un adulto e qualcosa che profuma.`,
      (s) => `Copia qui una parola da un cartello di ${s} e chiedi a un adulto cosa significa.`,
      (s) => `Conta i gradini, le finestre o le barche che vedi a ${s}. Scrivi il numero e prova a batterlo alla prossima tappa.`,
      () => "Avvista 3 animali o uccelli diversi. Disegna il tuo preferito nel riquadro qui sotto.",
    ],
    older: [
      (s) => `Detective a ${s}: trova una data o un numero su un edificio o un cartello. Secondo te cosa significa? Chiedi a un adulto di verificarlo.`,
      (s) => `Navigatore: prima di lasciare ${s}, indovina i chilometri fino alla prossima tappa, poi confronta con il piano. Vince chi si avvicina di più.`,
      (s) => `Missione intervista: fai a un adulto una domanda su ${s} a cui vuoi davvero una risposta. Scrivi la risposta con parole tue.`,
      () => "Fotoreporter: scegli la vista che racconta meglio questa tappa e spiega alla famiglia perché.",
    ],
  },
  de: {
    young: [
      (s) => `Farbenjagd in ${s}: Finde etwas Rotes, etwas Blaues und etwas Gelbes. Zeige darauf und rufe die Farbe!`,
      (s) => `Zähle 5 runde Dinge in ${s} an deinen Fingern.`,
      (s) => `Finde den ersten Buchstaben von ${s} auf einem Schild. Male ihn mit dem Finger in die Luft.`,
      () => "Höre zu: Was ist hier das lauteste Geräusch? Und das leiseste?",
    ],
    mid: [
      (s) => `Schnitzeljagd in ${s}: Finde etwas Älteres als du, etwas Größeres als ein Erwachsener und etwas, das gut riecht.`,
      (s) => `Schreibe ein Wort von einem Schild in ${s} hier ab und frage einen Erwachsenen, was es bedeutet.`,
      (s) => `Zähle die Stufen, Fenster oder Boote, die du in ${s} siehst. Schreibe die Zahl auf und versuche, sie am nächsten Stopp zu schlagen.`,
      () => "Entdecke 3 verschiedene Tiere oder Vögel. Male dein Lieblingstier in das Kästchen unten.",
    ],
    older: [
      (s) => `Detektiv in ${s}: Finde ein Datum oder eine Zahl an einem Gebäude oder Schild. Was bedeutet sie wohl? Bitte einen Erwachsenen, es zu prüfen.`,
      (s) => `Navigator: Rate vor der Abreise aus ${s} die Kilometer bis zum nächsten Stopp und vergleiche mit dem Plan. Der nächste Tipp gewinnt.`,
      (s) => `Interview-Mission: Stelle einem Erwachsenen eine Frage zu ${s}, deren Antwort dich wirklich interessiert. Schreibe die Antwort in eigenen Worten auf.`,
      () => "Fotoreporter: Wähle die eine Aussicht, die diesen Stopp am besten erzählt, und erkläre deiner Familie warum.",
    ],
  },
};

export interface KidsStopMissions {
  stopName: string;
  missions: string[];
}

/** Observation missions per stop — tasks, never invented local facts. */
export function buildKidsMissions(
  trip: TripPlan,
  children: PdfChild[],
  language: PdfLanguage = "en",
): KidsStopMissions[] {
  const tier = missionTier(children);
  const templates = MISSION_TEMPLATES[language][tier];
  return trip.stops.map((stop, i) => {
    const missions = [
      templates[i % templates.length](stop.name),
      templates[(i + 1) % templates.length](stop.name),
      templates[(i + 2) % templates.length](stop.name),
    ];
    const activity = trip.activities.find((a) => a.stopId === stop.id);
    if (activity) {
      const label = language === "it"
        ? `Missione speciale: durante "${activity.title}" trova la cosa più sorprendente e raccontala a cena.`
        : language === "de"
          ? `Spezialmission: Finde bei "${activity.title}" das Überraschendste und erzähle es beim Abendessen.`
          : `Special mission: during "${activity.title}", find the most surprising thing and tell the story at dinner.`;
      missions.push(label);
    }
    return { stopName: stop.name, missions };
  });
}

export interface KidsQuizItem { question: string; answer: string }

/** Quiz derived only from the trip data (stops, dates, legs). */
export function buildKidsQuiz(trip: TripPlan, language: PdfLanguage = "en"): KidsQuizItem[] {
  const stops = trip.stops;
  const totalNights = nightsBetween(trip.startDate, trip.endDate);
  const longest = [...trip.transportLegs].sort((a, b) => b.distanceKm - a.distanceKm)[0];
  const t = {
    en: {
      howMany: "How many stops does our route have?",
      first: "What is the first stop of the trip?",
      last: "What is the last stop of the trip?",
      nights: "How many nights do we sleep away from home?",
      longest: "Which is the longest journey between two stops, and how many kilometres is it?",
      budget: "What is the trip budget in euros? (Ask a grown-up if you need a hint!)",
    },
    it: {
      howMany: "Quante tappe ha la nostra rotta?",
      first: "Qual è la prima tappa del viaggio?",
      last: "Qual è l'ultima tappa del viaggio?",
      nights: "Quante notti dormiamo fuori casa?",
      longest: "Qual è il viaggio più lungo tra due tappe, e quanti chilometri è?",
      budget: "Qual è il budget del viaggio in euro? (Chiedi un aiuto a un adulto!)",
    },
    de: {
      howMany: "Wie viele Stopps hat unsere Route?",
      first: "Was ist der erste Stopp der Reise?",
      last: "Was ist der letzte Stopp der Reise?",
      nights: "Wie viele Nächte schlafen wir nicht zu Hause?",
      longest: "Welche ist die längste Strecke zwischen zwei Stopps, und wie viele Kilometer sind es?",
      budget: "Wie hoch ist das Reisebudget in Euro? (Frage einen Erwachsenen um einen Tipp!)",
    },
  }[language];
  const items: KidsQuizItem[] = [
    { question: t.howMany, answer: String(stops.length) },
    { question: t.first, answer: stops[0]?.name ?? "-" },
    { question: t.last, answer: stops[stops.length - 1]?.name ?? "-" },
    { question: t.nights, answer: String(totalNights) },
  ];
  if (longest) {
    const from = stops.find((s) => s.id === longest.fromStopId)?.name ?? "?";
    const to = stops.find((s) => s.id === longest.toStopId)?.name ?? "?";
    items.push({ question: t.longest, answer: `${from} -> ${to}, ${longest.distanceKm} km` });
  }
  items.push({ question: t.budget, answer: eurSymbol(trip.budgetEur) });
  return items;
}

/* First words: curated basic vocabulary. Countries not listed here get
 * the generic "ask a local" page instead of invented words. */
type WordKey = "hello" | "thanks" | "please" | "yes" | "no" | "water" | "iceCream";
const WORD_GLOSS: Record<PdfLanguage, Record<WordKey, string>> = {
  en: { hello: "Hello", thanks: "Thank you", please: "Please", yes: "Yes", no: "No", water: "Water", iceCream: "Ice cream" },
  it: { hello: "Ciao", thanks: "Grazie", please: "Per favore", yes: "Sì", no: "No", water: "Acqua", iceCream: "Gelato" },
  de: { hello: "Hallo", thanks: "Danke", please: "Bitte", yes: "Ja", no: "Nein", water: "Wasser", iceCream: "Eis" },
};

export interface FirstWords {
  countryCode: string;
  languageName: string;
  words: Array<{ key: WordKey; word: string; pronunciation: string }>;
}

const FIRST_WORDS: Record<string, Omit<FirstWords, "countryCode">> = {
  IT: { languageName: "Italiano", words: [
    { key: "hello", word: "Ciao", pronunciation: "chow" },
    { key: "thanks", word: "Grazie", pronunciation: "GRAHT-see-eh" },
    { key: "please", word: "Per favore", pronunciation: "pehr fah-VOH-reh" },
    { key: "yes", word: "Sì", pronunciation: "see" },
    { key: "no", word: "No", pronunciation: "noh" },
    { key: "water", word: "Acqua", pronunciation: "AHK-kwah" },
    { key: "iceCream", word: "Gelato", pronunciation: "jeh-LAH-toh" },
  ] },
  DE: { languageName: "Deutsch", words: [
    { key: "hello", word: "Hallo", pronunciation: "HAH-loh" },
    { key: "thanks", word: "Danke", pronunciation: "DAHN-keh" },
    { key: "please", word: "Bitte", pronunciation: "BIT-teh" },
    { key: "yes", word: "Ja", pronunciation: "yah" },
    { key: "no", word: "Nein", pronunciation: "nine" },
    { key: "water", word: "Wasser", pronunciation: "VAH-ser" },
    { key: "iceCream", word: "Eis", pronunciation: "ice" },
  ] },
  AT: { languageName: "Deutsch", words: [
    { key: "hello", word: "Hallo", pronunciation: "HAH-loh" },
    { key: "thanks", word: "Danke", pronunciation: "DAHN-keh" },
    { key: "please", word: "Bitte", pronunciation: "BIT-teh" },
    { key: "yes", word: "Ja", pronunciation: "yah" },
    { key: "no", word: "Nein", pronunciation: "nine" },
    { key: "water", word: "Wasser", pronunciation: "VAH-ser" },
    { key: "iceCream", word: "Eis", pronunciation: "ice" },
  ] },
  FR: { languageName: "Français", words: [
    { key: "hello", word: "Bonjour", pronunciation: "bon-ZHOOR" },
    { key: "thanks", word: "Merci", pronunciation: "mair-SEE" },
    { key: "please", word: "S'il vous plaît", pronunciation: "seel voo PLEH" },
    { key: "yes", word: "Oui", pronunciation: "wee" },
    { key: "no", word: "Non", pronunciation: "nohn" },
    { key: "water", word: "Eau", pronunciation: "oh" },
    { key: "iceCream", word: "Glace", pronunciation: "glahss" },
  ] },
  NL: { languageName: "Nederlands", words: [
    { key: "hello", word: "Hallo", pronunciation: "HAH-loh" },
    { key: "thanks", word: "Dank je", pronunciation: "dahnk yuh" },
    { key: "please", word: "Alsjeblieft", pronunciation: "ahl-sye-BLEEFT" },
    { key: "yes", word: "Ja", pronunciation: "yah" },
    { key: "no", word: "Nee", pronunciation: "nay" },
    { key: "water", word: "Water", pronunciation: "VAH-ter" },
    { key: "iceCream", word: "IJs", pronunciation: "ice" },
  ] },
  ES: { languageName: "Español", words: [
    { key: "hello", word: "Hola", pronunciation: "OH-lah" },
    { key: "thanks", word: "Gracias", pronunciation: "GRAH-see-ahs" },
    { key: "please", word: "Por favor", pronunciation: "por fah-VOR" },
    { key: "yes", word: "Sí", pronunciation: "see" },
    { key: "no", word: "No", pronunciation: "noh" },
    { key: "water", word: "Agua", pronunciation: "AH-gwah" },
    { key: "iceCream", word: "Helado", pronunciation: "eh-LAH-doh" },
  ] },
  SE: { languageName: "Svenska", words: [
    { key: "hello", word: "Hej", pronunciation: "hay" },
    { key: "thanks", word: "Tack", pronunciation: "tahk" },
    { key: "please", word: "Snälla", pronunciation: "SNEL-lah" },
    { key: "yes", word: "Ja", pronunciation: "yah" },
    { key: "no", word: "Nej", pronunciation: "nay" },
    { key: "water", word: "Vatten", pronunciation: "VAH-ten" },
    { key: "iceCream", word: "Glass", pronunciation: "glahss" },
  ] },
  PT: { languageName: "Português", words: [
    { key: "hello", word: "Olá", pronunciation: "oh-LAH" },
    { key: "thanks", word: "Obrigado", pronunciation: "oh-bree-GAH-doo" },
    { key: "please", word: "Por favor", pronunciation: "por fah-VOR" },
    { key: "yes", word: "Sim", pronunciation: "seem" },
    { key: "no", word: "Não", pronunciation: "now" },
    { key: "water", word: "Água", pronunciation: "AH-gwah" },
    { key: "iceCream", word: "Gelado", pronunciation: "zheh-LAH-doo" },
  ] },
  GB: { languageName: "English", words: [
    { key: "hello", word: "Hello", pronunciation: "heh-LOH" },
    { key: "thanks", word: "Thank you", pronunciation: "thank yoo" },
    { key: "please", word: "Please", pronunciation: "pleez" },
    { key: "yes", word: "Yes", pronunciation: "yes" },
    { key: "no", word: "No", pronunciation: "noh" },
    { key: "water", word: "Water", pronunciation: "WAH-ter" },
    { key: "iceCream", word: "Ice cream", pronunciation: "ice kreem" },
  ] },
};

/** Word lists for the trip countries (max 2), empty when not curated. */
export function firstWordsForTrip(trip: TripPlan): FirstWords[] {
  const seen = new Set<string>();
  const out: FirstWords[] = [];
  for (const stop of trip.stops) {
    const code = (stop.countryCode ?? "").toUpperCase();
    if (!code || seen.has(code)) continue;
    seen.add(code);
    const entry = FIRST_WORDS[code];
    if (entry && !out.some((o) => o.languageName === entry.languageName)) {
      out.push({ countryCode: code, ...entry });
    }
    if (out.length >= 2) break;
  }
  return out;
}

export function missionDestination(trip: TripPlan): string {
  const stops = trip.stops;
  if (stops.length === 0) return trip.title;
  if (stops.length === 1) return stops[0].name;
  return `${stops[0].name} -> ${stops[stops.length - 1].name}`;
}

export function buildKidsMissionLines(
  trip: TripPlan,
  children: PdfChild[],
  language: PdfLanguage = "en",
): string[] {
  const L = kidsLabels(language);
  const destination = missionDestination(trip);
  const lines: string[] = [
    `${L.mission}: ${destination}`,
    `${trip.startDate} - ${trip.endDate}`,
    `${L.explorers}: ${children.map((c) => (c.age != null ? `${c.name} (${c.age})` : c.name)).join(", ")}`,
    "",
    L.route.toUpperCase(),
    trip.stops.map((s, i) => `${i + 1}. ${s.name} (${s.arrivalDate} - ${s.departureDate})`).join("\n"),
    L.favourite,
    "",
    L.missions.toUpperCase(),
  ];
  for (const stopMissions of buildKidsMissions(trip, children, language)) {
    lines.push(stopMissions.stopName);
    for (const mission of stopMissions.missions) lines.push(`[ ] ${mission}`);
  }
  lines.push("", L.quiz.toUpperCase());
  buildKidsQuiz(trip, language).forEach((item, i) => lines.push(`${i + 1}. ${item.question}`));
  lines.push(`${L.answers}: ${buildKidsQuiz(trip, language).map((q) => q.answer).join(" · ")}`);
  lines.push("", L.firstWords.toUpperCase());
  const ownLanguage = { en: "English", it: "Italiano", de: "Deutsch" }[language];
  const wordLists = firstWordsForTrip(trip).filter((w) => w.languageName !== ownLanguage);
  if (wordLists.length === 0) lines.push(L.wordsGeneric);
  for (const list of wordLists) {
    lines.push(list.languageName);
    for (const w of list.words) {
      lines.push(`${w.word} (${w.pronunciation}) - ${WORD_GLOSS[language][w.key]}`);
    }
  }
  lines.push("", L.drawTrolley.toUpperCase(), L.drawTrolleyIntro);
  lines.push("", L.stamps.toUpperCase(), L.stampsIntro);
  lines.push(L.certificate, L.certificateText);
  return lines;
}

export function generateKidsMissionPdf(
  trip: TripPlan,
  children: PdfChild[],
  photos: TripPdfPhoto[] = [],
  options: TripPdfOptions = {},
): Uint8Array {
  const language = options.language ?? "en";
  const L = kidsLabels(language);
  const C = PDF_COLORS;
  const destination = missionDestination(trip);
  const usable = photos.filter((p) => parseJpegInfo(p.jpeg) !== null);
  const cover = usable.find((p) => p.role === "cover");
  const stopPhoto = (name: string) => usable.find((p) => p.role === "stop" && p.label === name)
    ?? (trip.stops[0]?.name === name ? cover : undefined);

  const doc = new PdfDoc((pageIndex, total) =>
    pageIndex === 0
      ? null
      : { left: `Roamly · ${L.mission}: ${destination}`, right: `${L.page} ${pageIndex + 1} ${L.of} ${total}` },
  );

  /* Cover ---------------------------------------------------------- */
  doc.rect(0, 0, PDF_PAGE_W, PDF_PAGE_H, { fill: C.sky });
  doc.circle(505, 92, 52, { fill: C.yellow });
  doc.circle(60, 150, 34, { fill: C.white, alpha: 85 });
  doc.circle(105, 138, 26, { fill: C.white, alpha: 85 });
  doc.circle(40, 800, 120, { fill: "0.72 0.9 0.78", alpha: 70 });
  doc.circle(560, 820, 140, { fill: "0.62 0.86 0.7", alpha: 70 });
  doc.text(L.mission, PDF_MARGIN, 56, { size: 21, bold: true, color: C.orange });
  let cy = 92;
  for (const lineText of wrapPdfText(destination, 44, PDF_CONTENT_W, true).slice(0, 2)) {
    doc.text(lineText, PDF_MARGIN, cy, { size: 44, bold: true, color: C.navy });
    cy += 52;
  }
  doc.text(`${trip.startDate} - ${trip.endDate}`, PDF_MARGIN, cy + 2, {
    size: 14, bold: true, color: C.ocean,
  });
  cy += 38;
  if (cover) {
    doc.rect(PDF_MARGIN - 6, cy - 6, PDF_CONTENT_W + 12, 312, { fill: C.white, radius: 18 });
    doc.photo(cover, PDF_MARGIN, cy, PDF_CONTENT_W, 300);
    cy += 322;
  } else {
    cy += 40;
  }
  doc.text(`${L.explorers}:`, PDF_MARGIN, cy, { size: 13, bold: true, color: C.navy });
  cy += 24;
  let chipX = PDF_MARGIN;
  for (const child of children) {
    const label = child.age != null ? `${child.name} · ${child.age} ${L.yearsOld}` : child.name;
    const w = Math.min(PDF_CONTENT_W, label.length * 8.5 + 34);
    if (chipX + w > PDF_PAGE_W - PDF_MARGIN) { chipX = PDF_MARGIN; cy += 44; }
    doc.rect(chipX, cy, w, 36, { fill: C.orange, radius: 18 });
    doc.text(label, chipX, cy + 9, { size: 13.5, bold: true, color: C.white, align: "center", width: w });
    chipX += w + 10;
  }
  cy += 52;
  doc.text(trip.stops.map((s) => s.name).join("  ->  "), PDF_MARGIN, cy, {
    size: 12.5, bold: true, color: C.navy,
  });

  /* Route ---------------------------------------------------------- */
  doc.newPage();
  pdfSectionHeader(doc, "01", L.route, L.favourite);
  drawRouteMap(doc, trip.stops, PDF_MARGIN, doc.y, PDF_CONTENT_W, 255, { kid: true });
  doc.y += 255 + 16;
  trip.stops.forEach((stop, i) => {
    doc.ensure(54);
    doc.rect(PDF_MARGIN, doc.y, PDF_CONTENT_W, 46, { fill: C.cream, stroke: C.line, lineWidth: 1, radius: 12 });
    // Big empty box for the X / star.
    doc.rect(PDF_MARGIN + 12, doc.y + 8, 30, 30, { fill: C.white, stroke: C.orange, lineWidth: 2, radius: 8 });
    doc.circle(PDF_MARGIN + 66, doc.y + 23, 15, { fill: i === 0 ? C.green : i === trip.stops.length - 1 ? C.orange : C.ocean });
    doc.text(String(i + 1), PDF_MARGIN + 51, doc.y + 16, { size: 13, bold: true, color: C.white, align: "center", width: 30 });
    doc.text(stop.name, PDF_MARGIN + 92, doc.y + 7, { size: 15, bold: true, color: C.navy });
    doc.text(`${stop.arrivalDate} - ${stop.departureDate}`, PDF_MARGIN + 92, doc.y + 27, { size: 10, color: C.muted });
    doc.y += 54;
  });

  /* Missions per stop ---------------------------------------------- */
  const stopMissions = buildKidsMissions(trip, children, language);
  stopMissions.forEach((entry, i) => {
    doc.newPage();
    const stop = trip.stops[i];
    pdfSectionHeader(doc, `0${i + 2}`, `${L.missions}: ${entry.stopName}`,
      `${stop.arrivalDate} - ${stop.departureDate}`);
    const photo = stopPhoto(entry.stopName);
    if (photo) {
      doc.photo(photo, PDF_MARGIN, doc.y, PDF_CONTENT_W, 185);
      doc.y += 185 + 14;
    }
    for (const mission of entry.missions) {
      const lines = wrapPdfText(mission, 13, PDF_CONTENT_W - 66);
      const h = Math.max(52, lines.length * 18 + 22);
      doc.ensure(h + 10);
      doc.rect(PDF_MARGIN, doc.y, PDF_CONTENT_W, h, { fill: C.sand, radius: 14 });
      doc.checkbox(PDF_MARGIN + 14, doc.y + 14, 24, false, C.orange);
      lines.forEach((lineText, li) => {
        doc.text(lineText, PDF_MARGIN + 52, doc.y + 13 + li * 18, { size: 13, color: C.ink });
      });
      doc.y += h + 10;
    }
    doc.ensure(150);
    doc.text(L.drawFound, PDF_MARGIN, doc.y + 4, { size: 12, bold: true, color: C.navy });
    doc.rect(PDF_MARGIN, doc.y + 28, PDF_CONTENT_W, 118, { fill: C.white, stroke: C.skyDeep, lineWidth: 1.6, radius: 14 });
    doc.y += 158;
  });

  /* Quiz ------------------------------------------------------------ */
  doc.newPage();
  pdfSectionHeader(doc, "", L.quiz, L.quizIntro);
  const quiz = buildKidsQuiz(trip, language);
  quiz.forEach((item, i) => {
    const lines = wrapPdfText(`${i + 1}. ${item.question}`, 13.5, PDF_CONTENT_W - 20);
    doc.ensure(lines.length * 19 + 40);
    lines.forEach((lineText, li) => {
      doc.text(lineText, PDF_MARGIN, doc.y + li * 19, { size: 13.5, bold: true, color: C.navy });
    });
    doc.y += lines.length * 19 + 6;
    doc.line(PDF_MARGIN + 20, doc.y + 16, PDF_PAGE_W - PDF_MARGIN, doc.y + 16, { color: C.skyDeep, width: 1.4, dash: true });
    doc.y += 38;
  });
  doc.ensure(40);
  doc.para(`${L.answers}: ${quiz.map((q, i) => `${i + 1}) ${q.answer}`).join("  ·  ")}`, {
    size: 8.5, italic: true, color: C.muted, leading: 12,
  });

  /* First words ----------------------------------------------------- */
  doc.newPage();
  pdfSectionHeader(doc, "", L.firstWords, L.wordsIntro);
  const ownLanguage = { en: "English", it: "Italiano", de: "Deutsch" }[language];
  const wordLists = firstWordsForTrip(trip).filter((w) => w.languageName !== ownLanguage);
  if (wordLists.length === 0) {
    doc.para(L.wordsGeneric, { size: 13, leading: 19, gapAfter: 14 });
    for (let i = 0; i < 6; i++) {
      doc.ensure(48);
      doc.line(PDF_MARGIN, doc.y + 30, PDF_PAGE_W - PDF_MARGIN, doc.y + 30, { color: C.skyDeep, width: 1.4, dash: true });
      doc.y += 48;
    }
  }
  for (const list of wordLists) {
    pdfSubhead(doc, list.languageName, C.green);
    doc.table(
      [L.firstWords, L.sayIt, L.meaning],
      list.words.map((w) => [w.word, w.pronunciation, WORD_GLOSS[language][w.key]]),
      [180, 180, 147],
      { size: 12 },
    );
  }

  /* Draw your trolley ----------------------------------------------- */
  doc.newPage();
  pdfSectionHeader(doc, "", L.drawTrolley, L.drawTrolleyIntro);
  const tx = 150;
  const ty = doc.y + 30;
  // Handle
  doc.rect(tx + 95, ty - 34, 105, 16, { stroke: C.navy, lineWidth: 4, radius: 8 });
  doc.line(tx + 112, ty - 20, tx + 112, ty + 6, { color: C.navy, width: 4 });
  doc.line(tx + 183, ty - 20, tx + 183, ty + 6, { color: C.navy, width: 4 });
  // Body (white, ready to colour)
  doc.rect(tx, ty, 295, 350, { fill: C.white, stroke: C.navy, lineWidth: 4, radius: 34 });
  doc.line(tx + 74, ty + 14, tx + 74, ty + 336, { color: C.skyDeep, width: 2.4 });
  doc.line(tx + 221, ty + 14, tx + 221, ty + 336, { color: C.skyDeep, width: 2.4 });
  doc.rect(tx + 118, ty + 120, 60, 44, { stroke: C.orange, lineWidth: 3, radius: 10 });
  // Wheels
  doc.circle(tx + 58, ty + 372, 22, { fill: C.white, stroke: C.navy, lineWidth: 4 });
  doc.circle(tx + 237, ty + 372, 22, { fill: C.white, stroke: C.navy, lineWidth: 4 });
  doc.circle(tx + 58, ty + 372, 7, { fill: C.orange });
  doc.circle(tx + 237, ty + 372, 7, { fill: C.orange });
  doc.y = ty + 412;
  doc.text(L.iWillPack, PDF_MARGIN, doc.y, { size: 13, bold: true, color: C.navy });
  doc.y += 26;
  for (let i = 0; i < 3; i++) {
    doc.checkbox(PDF_MARGIN, doc.y, 16, false, C.green);
    doc.line(PDF_MARGIN + 28, doc.y + 15, PDF_MARGIN + 240, doc.y + 15, { color: C.skyDeep, width: 1.4, dash: true });
    doc.checkbox(PDF_MARGIN + 268, doc.y, 16, false, C.green);
    doc.line(PDF_MARGIN + 296, doc.y + 15, PDF_PAGE_W - PDF_MARGIN, doc.y + 15, { color: C.skyDeep, width: 1.4, dash: true });
    doc.y += 34;
  }

  /* Stamps & certificate -------------------------------------------- */
  doc.newPage();
  pdfSectionHeader(doc, "", L.stamps, L.stampsIntro);
  const perRow = Math.min(3, Math.max(1, trip.stops.length));
  const cellW = PDF_CONTENT_W / perRow;
  trip.stops.forEach((stop, i) => {
    const col = i % perRow;
    const row = Math.floor(i / perRow);
    if (col === 0 && i > 0) doc.y += 150;
    const cx = PDF_MARGIN + col * cellW + cellW / 2;
    const cyTop = doc.y + 62;
    void row;
    doc.circle(cx, cyTop, 56, { fill: C.cream, stroke: C.orange, lineWidth: 2.4 });
    doc.circle(cx, cyTop, 47, { stroke: C.skyDeep, lineWidth: 1.4 });
    doc.text(stop.name, cx - cellW / 2, cyTop + 62, {
      size: 11.5, bold: true, color: C.navy, align: "center", width: cellW,
    });
  });
  doc.y += 168;
  doc.ensure(210);
  doc.rect(PDF_MARGIN, doc.y, PDF_CONTENT_W, 196, { fill: C.sand, stroke: C.yellow, lineWidth: 3, radius: 16 });
  doc.text(L.certificate.toUpperCase(), PDF_MARGIN, doc.y + 20, {
    size: 17, bold: true, color: C.navy, align: "center", width: PDF_CONTENT_W,
  });
  doc.text(L.certificateText, PDF_MARGIN, doc.y + 52, {
    size: 13, color: C.ink, align: "center", width: PDF_CONTENT_W,
  });
  const certNames = children.map((c) => c.name).join(", ");
  doc.text(certNames, PDF_MARGIN, doc.y + 86, {
    size: 20, bold: true, color: C.orange, align: "center", width: PDF_CONTENT_W,
  });
  doc.line(PDF_MARGIN + 40, doc.y + 118, PDF_MARGIN + 220, doc.y + 118, { color: C.muted, width: 1.2 });
  doc.text(L.date, PDF_MARGIN + 40, doc.y + 124, { size: 9.5, color: C.muted });
  doc.line(PDF_PAGE_W - PDF_MARGIN - 220, doc.y + 118, PDF_PAGE_W - PDF_MARGIN - 40, doc.y + 118, { color: C.muted, width: 1.2 });
  doc.text(L.signature, PDF_PAGE_W - PDF_MARGIN - 220, doc.y + 124, { size: 9.5, color: C.muted });
  doc.text(`${L.mission}: ${destination} · ${trip.startDate} - ${trip.endDate}`, PDF_MARGIN, doc.y + 160, {
    size: 10.5, bold: true, color: C.navy, align: "center", width: PDF_CONTENT_W,
  });

  return doc.finish();
}

export async function downloadKidsMissionPdf(
  trip: TripPlan,
  children: PdfChild[],
  options: TripPdfOptions = {},
): Promise<void> {
  let photos: TripPdfPhoto[] = [];
  try {
    photos = await fetchTripPdfPhotos(trip);
  } catch {
    photos = [];
  }
  const bytes = generateKidsMissionPdf(trip, children, photos, options);
  const destination = missionDestination(trip);
  const url = URL.createObjectURL(new Blob([bytes.buffer as ArrayBuffer], { type: "application/pdf" }));
  const a = document.createElement("a");
  a.href = url;
  a.download = `missione-${destination.replace(/[^\w-]+/g, "-").toLowerCase() || "roamly"}.pdf`;
  a.click();
  URL.revokeObjectURL(url);
}
