"use client";

import { useState } from "react";
import { SOURATES } from "@/lib/sourates";

const suite = (de: number, a: number) =>
  Array.from({ length: Math.abs(a - de) + 1 }, (_, i) => Math.min(de, a) + i);

const RACCOURCIS = [
  { nom: "Juz 30 (78 à 114)", ids: suite(78, 114) },
  { nom: "Juz 29 (67 à 77)", ids: suite(67, 77) },
  { nom: "Juz 28 (58 à 66)", ids: suite(58, 66) },
];
const INVERSEES = [...SOURATES].reverse();

/** Cases à cocher des sourates, envoyées sous le nom « connues ». */
export function ChoixSourates({ choisies, changer }: { choisies: ReadonlySet<number>; changer: (s: Set<number>) => void }) {
  const [de, setDe] = useState(114);
  const [a, setA] = useState(114);
  const ajouter = (ids: number[]) => changer(new Set([...choisies, ...ids]));
  const options = INVERSEES.map((s) => <option key={s.id} value={s.id}>{s.id}. {s.nom}</option>);
  return (
    <div className="grid gap-3">
      <div className="flex flex-wrap gap-2">
        {RACCOURCIS.map((r) => (
          <button key={r.nom} type="button" className="bouton-clair text-sm" onClick={() => ajouter(r.ids)}>{r.nom}</button>
        ))}
        <button type="button" className="bouton-clair text-sm" disabled={!choisies.size} onClick={() => changer(new Set())}>Tout décocher</button>
      </div>
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-[1fr_1fr_auto]">
        <select className="champ" aria-label="De la sourate" value={de} onChange={(e) => setDe(Number(e.target.value))}>{options}</select>
        <select className="champ" aria-label="À la sourate" value={a} onChange={(e) => setA(Number(e.target.value))}>{options}</select>
        <button type="button" className="bouton-clair col-span-2 text-sm sm:col-span-1" onClick={() => ajouter(suite(de, a))}>Cocher cet intervalle</button>
      </div>
      <p className="text-sm font-medium" aria-live="polite">
        {choisies.size === 0 ? "Aucune sourate cochée" : `${choisies.size} sourate${choisies.size > 1 ? "s cochées" : " cochée"}`}
      </p>
      <ul className="grid max-h-80 overflow-y-auto rounded-lg border border-ligne px-3 sm:grid-cols-2" tabIndex={0} aria-label="Sourates">
        {INVERSEES.map((s) => (
          <li key={s.id}>
            <label className="flex min-h-11 items-center gap-3">
              <input
                type="checkbox" name="connues" value={s.id} className="size-5 shrink-0 accent-sapin" checked={choisies.has(s.id)}
                onChange={(e) => {
                  const suivantes = new Set(choisies);
                  if (e.target.checked) suivantes.add(s.id);
                  else suivantes.delete(s.id);
                  changer(suivantes);
                }}
              />
              <span><span className="text-doux tabular-nums">{s.id}.</span> {s.nom}</span>
            </label>
          </li>
        ))}
      </ul>
    </div>
  );
}

/** Correction des acquis, dans le profil. */
export function AcquisDuProfil({ initiales }: { initiales: number[] }) {
  const [choisies, setChoisies] = useState<ReadonlySet<number>>(() => new Set(initiales));
  return <ChoixSourates choisies={choisies} changer={setChoisies} />;
}
