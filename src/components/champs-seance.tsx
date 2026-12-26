"use client";

import { useState } from "react";
import { MAITRISE, TYPE } from "@/lib/libelles";
import { SOURATES, sourate as lireSourate } from "@/lib/sourates";
import type { TypeSeance } from "@/lib/types";

export function ChampsPassage({ initial, jour }: {
  jour: string;
  initial: { sourate: number; debut: number; fin: number; type: TypeSeance };
}) {
  const [sourate, setSourate] = useState(initial.sourate);
  const [debut, setDebut] = useState(initial.debut);
  const [fin, setFin] = useState(initial.fin);
  const versets = Array.from({ length: lireSourate(sourate).versets }, (_, i) => i + 1);

  return (
    <>
      <fieldset>
        <legend className="mb-1 text-sm font-medium">Type de séance</legend>
        <div className="grid grid-cols-2 gap-2">
          {(Object.keys(TYPE) as TypeSeance[]).map((t) => (
            <label key={t} className="choix">
              <input className="sr-only" type="radio" name="type" value={t} defaultChecked={t === initial.type} />{TYPE[t]}
            </label>
          ))}
        </div>
      </fieldset>
      <label className="grid gap-1 text-sm font-medium">
        Date
        <input className="champ" type="date" name="date" defaultValue={jour} max={jour} required />
      </label>
      <label className="grid gap-1 text-sm font-medium">
        Sourate
        <select
          className="champ" name="sourate" value={sourate}
          onChange={(e) => {
            const id = Number(e.target.value);
            setSourate(id);
            setDebut(1);
            setFin(lireSourate(id).versets);
          }}
        >
          {SOURATES.map((s) => <option key={s.id} value={s.id}>{s.id}. {s.nom}</option>)}
        </select>
      </label>
      <div className="grid grid-cols-2 gap-3">
        <label className="grid gap-1 text-sm font-medium">
          Du verset
          <select
            className="champ" name="debut" value={debut}
            onChange={(e) => { const n = Number(e.target.value); setDebut(n); if (fin < n) setFin(n); }}
          >
            {versets.map((n) => <option key={n}>{n}</option>)}
          </select>
        </label>
        <label className="grid gap-1 text-sm font-medium">
          Au verset
          <select className="champ" name="fin" value={fin} onChange={(e) => setFin(Number(e.target.value))}>
            {versets.filter((n) => n >= debut).map((n) => <option key={n}>{n}</option>)}
          </select>
        </label>
      </div>
      <fieldset>
        <legend className="mb-1 text-sm font-medium">Niveau de maîtrise</legend>
        <div className="grid grid-cols-3 gap-2">
          {Object.entries(MAITRISE).map(([cle, nom]) => (
            <label key={cle} className="choix">
              <input className="sr-only" type="radio" name="maitrise" value={cle} required />{nom}
            </label>
          ))}
        </div>
        <p className="mt-1 text-sm text-doux">« À retravailler » relance les révisions dès demain.</p>
      </fieldset>
    </>
  );
}

export function ChampsDetails({ initial }: {
  initial: { duree: number; erreurs: number; commentaires: string; tajwid: boolean; enseignant: boolean };
}) {
  const [tajwid, setTajwid] = useState(initial.tajwid);
  return (
    <>
      <div className="grid grid-cols-2 gap-3">
        <label className="grid gap-1 text-sm font-medium">
          Durée (minutes)
          <input className="champ" type="number" inputMode="numeric" name="duree" min={1} max={600} defaultValue={initial.duree} required />
        </label>
        <label className="grid gap-1 text-sm font-medium">
          Erreurs
          <input className="champ" type="number" inputMode="numeric" name="erreurs" min={0} max={999} defaultValue={initial.erreurs} required />
        </label>
      </div>
      <label className="grid gap-1 text-sm font-medium">
        Commentaires et difficultés
        <textarea className="champ" name="commentaires" rows={3} maxLength={2000} defaultValue={initial.commentaires} />
      </label>
      <fieldset className="grid gap-1">
        <legend className="mb-1 text-sm font-medium">Contrôle du Tajwid</legend>
        <label className="flex min-h-11 items-center gap-3">
          <input className="size-5 accent-sapin" type="checkbox" name="tajwid" checked={tajwid} onChange={(e) => setTajwid(e.target.checked)} />
          Contrôle effectué
        </label>
        {tajwid && (
          <label className="flex min-h-11 items-center gap-3">
            <input className="size-5 accent-sapin" type="checkbox" name="enseignant" defaultChecked={initial.enseignant} />
            Validé par mon enseignant
          </label>
        )}
      </fieldset>
    </>
  );
}
