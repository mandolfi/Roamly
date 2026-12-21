import { maxDate, minDate, type ISODate } from "../dates";
import { AT_SCHOOL } from "./at";
import { DE_SCHOOL } from "./de";
import { IT_SCHOOL } from "./it";
import type { SchoolBlock, SchoolDataset } from "./types";

export type { SchoolBlock, SchoolDataset } from "./types";

const ALL: SchoolDataset[] = [...DE_SCHOOL, ...AT_SCHOOL, ...IT_SCHOOL];

export type SchoolInfo = {
  blocks: SchoolBlock[];
  /** True when the year has no data or data stops before 31 December. */
  missing: boolean;
  /** Last day covered by data (inclusive); null when nothing is known. */
  coveredUntil: ISODate | null;
  unverified: boolean;
  sources: string[];
};

export function schoolClosures(regionCode: string, year: number): SchoolInfo {
  const ds = ALL.find((d) => d.region === regionCode && d.year === year);
  if (!ds) return { blocks: [], missing: true, coveredUntil: null, unverified: false, sources: [] };
  const coveredUntil = ds.coveredUntil ?? `${year}-12-31`;
  return {
    blocks: ds.blocks.map((b) => ({ ...b, from: maxDate(b.from, `${year}-01-01`), to: minDate(b.to, `${year}-12-31`) })),
    missing: coveredUntil < `${year}-12-31`,
    coveredUntil,
    unverified: ds.status === "unverified",
    sources: [ds.source],
  };
}

export function availableYears(regionCode: string): number[] {
  return ALL.filter((d) => d.region === regionCode).map((d) => d.year).sort();
}
