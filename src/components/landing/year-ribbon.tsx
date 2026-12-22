import { diffDays, eachDay, isWeekend, type ISODate } from "@/domain/calendar/dates";
import { holidaySet, publicHolidays } from "@/domain/calendar/holidays";
import { schoolClosures } from "@/domain/calendar/school";

const REGION = "DE-BY";
const YEAR = 2027;
const DAYS = 365;

type Trip = { key: "easter" | "whitsun" | "summer" | "xmas"; from: ISODate; to: ISODate };

/** Sample family: every trip sits inside the real Bavarian school holidays of 2027. */
const TRIPS: Trip[] = [
  { key: "easter", from: "2027-03-27", to: "2027-04-03" },
  { key: "whitsun", from: "2027-05-22", to: "2027-05-29" },
  { key: "summer", from: "2027-08-21", to: "2027-09-04" },
  { key: "xmas", from: "2027-12-27", to: "2027-12-30" },
];

const pos = (d: ISODate) => (diffDays(`${YEAR}-01-01`, d) / DAYS) * 100;
const width = (from: ISODate, to: ISODate) => ((diffDays(from, to) + 1) / DAYS) * 100;

/** Centre the label on its trip, but keep it inside the strip near the year's edges. */
function labelStyle(t: Trip) {
  const mid = pos(t.from) + width(t.from, t.to) / 2;
  if (mid > 92) return { right: 0 };
  if (mid < 8) return { left: 0 };
  return { left: `${mid}%`, transform: "translateX(-50%)" };
}

export function ribbonStats() {
  const off = holidaySet(REGION, [YEAR]);
  const days = TRIPS.flatMap((t) => eachDay(t.from, t.to));
  const leave = days.filter((d) => !isWeekend(d) && !off.has(d)).length;
  return { trips: TRIPS.length, away: days.length, leave };
}

export function YearRibbon(props: {
  months: string[];
  labels: Record<Trip["key"], string>;
  legend: { school: string; holiday: string; trip: string };
}) {
  const school = schoolClosures(REGION, YEAR).blocks;
  const holidays = publicHolidays(REGION, YEAR);
  return (
    <div className="overflow-x-auto pb-1">
      <div className="min-w-[760px]">
        {/* trip labels */}
        <div className="relative h-7">
          {TRIPS.map((t) => (
            <span
              key={t.key}
              className="absolute bottom-1 whitespace-nowrap font-display text-[13px] font-bold text-deep"
              style={labelStyle(t)}
            >
              {props.labels[t.key]}
            </span>
          ))}
        </div>
        {/* the year */}
        <div className="relative h-12 overflow-hidden rounded-[3px] bg-[#e9f6f6]" aria-hidden="true">
          {school.map((b) => (
            <div key={b.from} className="absolute inset-y-0 bg-lagoon/35" style={{ left: `${pos(b.from)}%`, width: `${width(b.from, b.to)}%` }} />
          ))}
          {holidays.map((h) => (
            <div key={h.date} className="absolute bottom-0 h-2.5 w-[3px] bg-sun" style={{ left: `${pos(h.date)}%` }} />
          ))}
          {TRIPS.map((t) => (
            <div key={t.key} className="absolute inset-y-2 rounded-[2px] bg-coral shadow-[0_2px_0_#c94a14]" style={{ left: `${pos(t.from)}%`, width: `${width(t.from, t.to)}%` }} />
          ))}
          {props.months.map((_, i) => (
            <div key={i} className="absolute inset-y-0 w-px bg-white/80" style={{ left: `${(i / 12) * 100}%` }} />
          ))}
        </div>
        <div className="grid grid-cols-12 pt-1.5 text-[11px] font-semibold text-deep/60">
          {props.months.map((m) => <span key={m} className="pl-1">{m}</span>)}
        </div>
        <div className="mt-3 flex flex-wrap gap-x-5 gap-y-1 text-[12px] text-deep/75">
          <span className="inline-flex items-center gap-1.5"><i className="inline-block h-3 w-4 rounded-[2px] bg-lagoon/35" />{props.legend.school}</span>
          <span className="inline-flex items-center gap-1.5"><i className="inline-block h-3 w-[3px] bg-sun" />{props.legend.holiday}</span>
          <span className="inline-flex items-center gap-1.5"><i className="inline-block h-3 w-4 rounded-[2px] bg-coral" />{props.legend.trip}</span>
        </div>
      </div>
    </div>
  );
}
