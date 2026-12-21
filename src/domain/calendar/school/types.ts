import type { ISODate } from "../dates";

export type SchoolBlock = { name: string; from: ISODate; to: ISODate };

/** School closures of one region within one calendar year (blocks clipped to that year). */
export type SchoolDataset = {
  region: string;
  year: number;
  blocks: SchoolBlock[];
  source: string;
  verifiedAt: ISODate;
  /** "unverified" = not yet confirmed by an official source: the UI must say so. */
  status: "verified" | "unverified";
  /** Optional: data only covers days up to this date (e.g. next school year not yet published). */
  coveredUntil?: ISODate;
};
