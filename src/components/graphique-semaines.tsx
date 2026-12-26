"use client";

import { useState } from "react";
import { formatDate, formatDuree } from "@/lib/dates";
import type { Semaine } from "@/lib/stats";

const court = (d: string) => formatDate(d, { day: "numeric", month: "short" });

/** Minutes par semaine, Muraja'a et nouveau Hifdh empilés. */
export function GraphiqueSemaines({ semaines }: { semaines: Semaine[] }) {
  const [active, setActive] = useState<number | null>(null);
  const plafond = Math.max(...semaines.map((s) => s.hifdh + s.murajaa), 60);
  const pas = plafond <= 120 ? 30 : plafond <= 360 ? 60 : 120;
  const haut = Math.ceil(plafond / pas) * pas;
  const reperes = Array.from({ length: haut / pas + 1 }, (_, i) => i * pas).reverse();
  const choisie = active === null ? null : semaines[active];

  return (
    <figure>
      <figcaption className="mb-3 flex flex-wrap items-center justify-between gap-x-4 gap-y-1 text-sm text-doux">
        <span className="flex gap-4">
          <span className="flex items-center gap-1.5"><i className="size-2.5 rounded-xs bg-hifdh" />Nouveau Hifdh</span>
          <span className="flex items-center gap-1.5"><i className="size-2.5 rounded-xs bg-murajaa" />Muraja’a</span>
        </span>
        <span aria-live="polite" className="min-h-5 text-encre tabular-nums">
          {choisie && `Semaine du ${court(choisie.debut)} : ${formatDuree(choisie.hifdh)} + ${formatDuree(choisie.murajaa)}`}
        </span>
      </figcaption>
      <div className="flex gap-2">
        <div className="flex h-40 flex-col justify-between text-right text-xs text-doux tabular-nums" aria-hidden="true">
          {reperes.map((r) => <span key={r} className="h-0 leading-none">{r}</span>)}
        </div>
        <div className="relative h-40 flex-1">
          <div className="absolute inset-0 flex flex-col justify-between" aria-hidden="true">
            {reperes.map((r) => <span key={r} className="h-0 border-t border-ligne" />)}
          </div>
          <div className="absolute inset-0 flex" onMouseLeave={() => setActive(null)}>
            {semaines.map((s, i) => (
              <button
                key={s.debut} type="button"
                onMouseEnter={() => setActive(i)} onFocus={() => setActive(i)} onClick={() => setActive(i)} onBlur={() => setActive(null)}
                aria-label={`Semaine du ${court(s.debut)} : nouveau Hifdh ${formatDuree(s.hifdh)}, Muraja’a ${formatDuree(s.murajaa)}`}
                className={`flex h-full flex-1 flex-col items-center justify-end gap-0.5 rounded-t ${active === i ? "bg-mousse/60" : ""}`}
              >
                {s.murajaa > 0 && <span className="w-full max-w-6 rounded-t bg-murajaa" style={{ height: `${(s.murajaa / haut) * 100}%` }} />}
                {s.hifdh > 0 && <span className={`w-full max-w-6 bg-hifdh ${s.murajaa ? "" : "rounded-t"}`} style={{ height: `${(s.hifdh / haut) * 100}%` }} />}
              </button>
            ))}
          </div>
        </div>
      </div>
      <div className="mt-2 flex pl-8 text-center text-[0.6875rem] text-doux" aria-hidden="true">
        {semaines.map((s, i) => (
          <span key={s.debut} className="flex-1">{(semaines.length - 1 - i) % 2 === 0 ? court(s.debut) : ""}</span>
        ))}
      </div>
      <p className="mt-1 text-xs text-doux">Minutes par semaine, du lundi au dimanche.</p>
    </figure>
  );
}
