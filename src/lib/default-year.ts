/** The year the planner opens on: from October, families plan the next one. */
export const defaultYear = (now: Date) => (now.getMonth() >= 9 ? now.getFullYear() + 1 : now.getFullYear());
