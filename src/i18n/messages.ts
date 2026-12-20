export type AppLanguage = "en" | "it" | "de";
export const messages = {
  en: {
    appName:"Roamly", annualPlanner:"Annual planner", tripPlanner:"Trip planner",
    travelProfile:"Travel profile", optimizeYear:"Optimize my year",
    maximumTimeOff:"Maximum time off", budgetConscious:"Budget conscious", balanced:"Balanced",
    householdBudget:"Annual household travel budget", leaveAllowance:"Annual leave allowance",
    candidateWindows:"Candidate windows", daysAway:"Days away", estimatedCost:"Estimated cost",
    budgetRemaining:"Budget remaining", savePlan:"Save this plan", loadPlan:"Load saved plan",
    indicativeEstimate:"Indicative estimate, not a live quote.",
  },
  it: {
    appName:"Roamly", annualPlanner:"Pianificatore annuale", tripPlanner:"Pianificatore di viaggio",
    travelProfile:"Profilo di viaggio", optimizeYear:"Ottimizza il mio anno",
    maximumTimeOff:"Massimizzare i giorni liberi", budgetConscious:"Attenzione al budget", balanced:"Equilibrato",
    householdBudget:"Budget annuale viaggi famiglia", leaveAllowance:"Giorni di ferie annuali",
    candidateWindows:"Finestre di viaggio", daysAway:"Giorni fuori casa", estimatedCost:"Costo stimato",
    budgetRemaining:"Budget residuo", savePlan:"Salva il piano", loadPlan:"Carica il piano",
    indicativeEstimate:"Stima indicativa, non un prezzo in tempo reale.",
  },
  de: {
    appName:"Roamly", annualPlanner:"Jahresplanung", tripPlanner:"Reiseplaner",
    travelProfile:"Reiseprofil", optimizeYear:"Mein Jahr optimieren",
    maximumTimeOff:"Maximale freie Tage", budgetConscious:"Budgetorientiert", balanced:"Ausgewogen",
    householdBudget:"Jährliches Reisebudget der Familie", leaveAllowance:"Jährlicher Urlaubsanspruch",
    candidateWindows:"Reisemöglichkeiten", daysAway:"Reisetage", estimatedCost:"Geschätzte Kosten",
    budgetRemaining:"Verbleibendes Budget", savePlan:"Plan speichern", loadPlan:"Gespeicherten Plan laden",
    indicativeEstimate:"Ungefähre Schätzung, kein Live-Angebot.",
  },
} as const;
export type MessageKey = keyof typeof messages.en;
export function translate(language: AppLanguage, key: MessageKey): string {
  return messages[language][key] ?? messages.en[key];
}
