import type { Variant } from "./variants";

export type YearSlot = { periodId: string; variants: Variant[] };

const sum = (r: Record<string, number>) => Object.values(r).reduce((s, x) => s + x, 0);

/**
 * One length per period within each adult's remaining leave: every period first gets its cheapest option,
 * then the leave left over lengthens the trips, the biggest gain first. Totals may still exceed the leave
 * when even the cheapest options do; the page then shows it.
 */
export function pickVariants(slots: YearSlot[], left: Record<string, number>): Record<string, string> {
  const rest = { ...left };
  const take = (leave: Record<string, number>, sign: 1 | -1) => {
    for (const [a, n] of Object.entries(leave)) rest[a] = (rest[a] ?? 0) - sign * n;
  };
  const picked = new Map<string, Variant>();
  for (const s of slots) {
    const cheapest = [...s.variants].sort((a, b) => sum(a.leave) - sum(b.leave) || b.days - a.days)[0];
    if (!cheapest) continue;
    picked.set(s.periodId, cheapest);
    take(cheapest.leave, 1);
  }
  const gain = (s: YearSlot) => Math.max(0, ...s.variants.map((v) => v.days - (picked.get(s.periodId)?.days ?? 0)));
  for (const s of [...slots].sort((a, b) => gain(b) - gain(a))) {
    const current = picked.get(s.periodId);
    if (!current) continue;
    const fits = s.variants.filter((v) => v.days > current.days && Object.entries(v.leave).every(([a, n]) => n - (current.leave[a] ?? 0) <= Math.max(0, rest[a] ?? 0)));
    const longer = fits.sort((a, b) => b.days - a.days)[0];
    if (!longer) continue;
    take(current.leave, -1);
    take(longer.leave, 1);
    picked.set(s.periodId, longer);
  }
  return Object.fromEntries([...picked].map(([k, v]) => [k, v.id]));
}
