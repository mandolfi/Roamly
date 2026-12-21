import { setLocale } from "@/app/actions/locale";
import type { Locale } from "@/i18n/dict";

export function LocaleSwitch({ current }: { current: Locale }) {
  return (
    <form action={setLocale} className="ml-1 flex gap-0.5">
      {(["it", "de", "en"] as const).map((l) => (
        <button
          key={l}
          name="locale"
          value={l}
          className={`rounded px-1.5 py-1 text-[11px] uppercase ${l === current ? "bg-blue text-white" : "text-muted hover:bg-weekend"}`}
        >
          {l}
        </button>
      ))}
    </form>
  );
}
