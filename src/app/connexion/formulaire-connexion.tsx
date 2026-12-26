"use client";

import { useState } from "react";
import { Formulaire } from "@/components/formulaire";
import { identifier } from "./actions";

const MODES = {
  connexion: "Se connecter",
  inscription: "Créer mon compte",
  oubli: "Recevoir un lien",
} as const;

export function FormulaireConnexion() {
  const [mode, setMode] = useState<keyof typeof MODES>("connexion");
  return (
    <section className="page-carnet">
      <Formulaire key={mode} action={identifier} bouton={MODES[mode]}>
        <input type="hidden" name="mode" value={mode} />
        <label className="grid gap-1 text-sm font-medium">
          Adresse e-mail
          <input className="champ" type="email" name="email" autoComplete="email" required />
        </label>
        {mode !== "oubli" && (
          <label className="grid gap-1 text-sm font-medium">
            Mot de passe
            <input
              className="champ" type="password" name="motdepasse" required
              minLength={mode === "inscription" ? 8 : undefined}
              autoComplete={mode === "inscription" ? "new-password" : "current-password"}
            />
          </label>
        )}
      </Formulaire>
      <div className="mt-4 flex flex-wrap gap-x-5 gap-y-2 text-sm">
        {mode !== "connexion" && <button className="lien py-2" onClick={() => setMode("connexion")}>J’ai déjà un compte</button>}
        {mode !== "inscription" && <button className="lien py-2" onClick={() => setMode("inscription")}>Créer un compte</button>}
        {mode !== "oubli" && <button className="lien py-2" onClick={() => setMode("oubli")}>Mot de passe oublié</button>}
      </div>
    </section>
  );
}
