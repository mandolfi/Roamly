import type { ReactNode } from "react";

export function PhotoHero({ photo, children, height = "h-36", credit }: { photo: string; children: ReactNode; height?: string; credit?: string }) {
  return (
    <div
      className={`relative ${height} overflow-hidden bg-cover bg-center text-white`}
      style={{ backgroundImage: `linear-gradient(90deg, rgba(11,79,108,.88), rgba(46,139,110,.5)), url("${photo}")` }}
    >
      <div className="mx-auto flex h-full max-w-7xl items-end justify-between gap-4 px-4 pb-4">{children}</div>
      {credit && <span className="absolute bottom-0.5 right-2 text-[10px] text-white/80">Photo: {credit}</span>}
    </div>
  );
}
