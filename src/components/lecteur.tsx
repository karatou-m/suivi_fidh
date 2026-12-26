"use client";

import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import {
  extrait, lireRecitateur, pistes, RECITATEURS, REPETITIONS,
  type IdRecitateur, type Minutage, type Piste, type Repetition,
} from "@/lib/recitation";
import { Avis } from "./ui";

const CLE = "recitateur";
const EVENEMENT = "recitateur-choisi";

function abonner(prevenir: () => void) {
  addEventListener(EVENEMENT, prevenir);
  return () => removeEventListener(EVENEMENT, prevenir);
}
function recitateurChoisi(): IdRecitateur {
  try {
    const choisi = localStorage.getItem(CLE);
    return RECITATEURS.find((r) => r.id === choisi)?.id ?? RECITATEURS[0].id;
  } catch {
    return RECITATEURS[0].id;
  }
}
function choisirRecitateur(id: string) {
  try {
    localStorage.setItem(CLE, id);
  } catch {
    // Navigation privée : le choix ne sera pas retenu.
  }
  dispatchEvent(new Event(EVENEMENT));
}

export function useLecteur(sourate: number) {
  const recitateur = useSyncExternalStore(abonner, recitateurChoisi, () => RECITATEURS[0].id);
  const [repetition, setRepetition] = useState<Repetition>("aucune");
  const [vitesse, setVitesse] = useState(1);
  const [piste, setPiste] = useState<Piste | null>(null);
  const [enPause, setEnPause] = useState(false);
  const [erreur, setErreur] = useState(false);
  // Un seul élément audio, relancé à chaque verset : Safari n'autorise la suite
  // automatique que sur l'élément démarré par un appui.
  const audio = useRef<HTMLAudioElement | null>(null);
  const arret = useRef<() => void>(() => {});

  useEffect(() => () => arret.current(), []);

  // Heures des versets, chargées d'avance pour que la lecture démarre dès l'appui.
  const cle = lireRecitateur(recitateur)?.mp3quran ? `${recitateur}/${sourate}` : null;
  const [recu, setRecu] = useState<{ cle: string; minutage: Minutage | null } | null>(null);
  const [essai, setEssai] = useState(0);
  useEffect(() => {
    if (!cle) return;
    const annulation = new AbortController();
    fetch(`/minutage/${cle}`, { signal: annulation.signal })
      .then((r) => (r.ok ? r.json() : null))
      .catch(() => null)
      .then((minutage: Minutage | null) => {
        if (!annulation.signal.aborted) setRecu({ cle, minutage });
      });
    return () => annulation.abort();
  }, [cle, essai]);
  const pret = !cle || recu?.cle === cle;
  const minutage = recu?.cle === cle ? recu.minutage : null;

  function arreter() {
    arret.current();
    setPiste(null);
    setEnPause(false);
  }

  function lire(debut: number, fin: number, mode: Repetition = repetition) {
    arret.current();
    setErreur(false);
    setEnPause(false);
    if (cle && !minutage) {
      setErreur(true);
      setRecu(null);
      setEssai((n) => n + 1);
      return;
    }
    const element = (audio.current ??= new Audio());
    let fichier = "";
    let finVerset = Infinity;
    const liste = pistes(sourate, debut, fin, mode);
    let position = 0;

    const jouer = () => {
      const actuelle = liste[position];
      setPiste(actuelle);
      const choisi = extrait(recitateur, actuelle, minutage);
      if (!choisi) return suivante(); // sourate enregistrée sans basmala séparée
      const { url, bornes } = choisi;
      finVerset = bornes?.fin ?? Infinity;
      const ecart = bornes ? bornes.debut - element.currentTime : 0;
      if (!bornes || fichier !== url) {
        element.src = bornes ? `${url}#t=${bornes.debut}` : url;
        element.onloadedmetadata = () => {
          if (bornes && element.currentTime < bornes.debut - 0.3) element.currentTime = bornes.debut;
        };
      } else if (ecart < -0.1 || ecart > 5) {
        element.currentTime = bornes.debut;
      } // sinon le verset suit dans le même fichier : on laisse la récitation continuer
      fichier = url;
      element.playbackRate = vitesse;
      element.defaultPlaybackRate = vitesse;
      element.play().catch((e: DOMException) => {
        // AbortError : l'utilisateur a changé de verset ou arrêté.
        if (e.name === "NotAllowedError") setEnPause(true);
      });
    };
    const suivante = () => {
      position++;
      if (position === liste.length && mode === "boucle") position = 0;
      if (position < liste.length) jouer();
      else arreter();
    };
    element.onended = () => { if (element.ended) suivante(); };
    // Dans un fichier de sourate, on passe à la suite à la fin du verset.
    const surveiller = () => { if (!element.seeking && element.currentTime >= finVerset) suivante(); };
    element.ontimeupdate = surveiller;
    const horloge = setInterval(surveiller, 40);
    element.onerror = () => {
      arreter();
      setErreur(true);
    };
    // Garde l'affichage juste si l'iPhone interrompt la lecture (appel, autre application).
    element.onpause = () => { if (!element.ended) setEnPause(true); };
    element.onplay = () => setEnPause(false);
    arret.current = () => {
      clearInterval(horloge);
      element.onended = element.onerror = element.onpause = element.onplay = null;
      element.ontimeupdate = element.onloadedmetadata = null;
      element.pause();
    };
    jouer();
  }

  return {
    recitateur, repetition, setRepetition, vitesse, piste, enPause, erreur, pret, lire, arreter,
    setVitesse(v: number) {
      setVitesse(v);
      if (audio.current) audio.current.playbackRate = audio.current.defaultPlaybackRate = v;
    },
    changerRecitateur(id: string) {
      arreter();
      setErreur(false);
      choisirRecitateur(id);
    },
    basculerPause() {
      if (!audio.current) return;
      if (audio.current.paused) audio.current.play().catch(() => setErreur(true));
      else audio.current.pause();
    },
  };
}

type Lecteur = ReturnType<typeof useLecteur>;

export function ReglagesLecteur({ lecteur, total, initial }: {
  lecteur: Lecteur;
  total: number;
  initial: { debut: number; fin: number };
}) {
  const [debut, setDebut] = useState(initial.debut);
  const [fin, setFin] = useState(initial.fin);
  const versets = Array.from({ length: total }, (_, i) => i + 1);
  return (
    <section className="page-carnet mb-4 grid gap-3" aria-labelledby="ecoute">
      <div>
        <h2 id="ecoute" className="text-lg font-semibold">Écouter un récitateur</h2>
        <p className="text-sm text-doux">Écoutez, récitez à votre tour, puis comparez. L’application ne juge pas votre récitation.</p>
      </div>
      <label className="grid gap-1 text-sm font-medium">
        Récitateur
        <select className="champ" value={lecteur.recitateur} onChange={(e) => lecteur.changerRecitateur(e.target.value)}>
          {RECITATEURS.map((r) => <option key={r.id} value={r.id}>{r.nom}</option>)}
        </select>
      </label>
      <div className="grid grid-cols-2 gap-3">
        <label className="grid gap-1 text-sm font-medium">
          Du verset
          <select className="champ" value={debut} onChange={(e) => { const n = Number(e.target.value); setDebut(n); if (fin < n) setFin(n); }}>
            {versets.map((n) => <option key={n}>{n}</option>)}
          </select>
        </label>
        <label className="grid gap-1 text-sm font-medium">
          Au verset
          <select className="champ" value={fin} onChange={(e) => setFin(Number(e.target.value))}>
            {versets.filter((n) => n >= debut).map((n) => <option key={n}>{n}</option>)}
          </select>
        </label>
        <label className="grid gap-1 text-sm font-medium">
          Répétition
          <select
            className="champ" value={lecteur.repetition}
            onChange={(e) => { lecteur.arreter(); lecteur.setRepetition(e.target.value as Repetition); }}
          >
            {Object.entries(REPETITIONS).map(([cle, nom]) => <option key={cle} value={cle}>{nom}</option>)}
          </select>
        </label>
        <label className="grid gap-1 text-sm font-medium">
          Vitesse
          <select className="champ" value={lecteur.vitesse} onChange={(e) => lecteur.setVitesse(Number(e.target.value))}>
            <option value={1}>Normale</option>
            <option value={0.85}>Un peu plus lente</option>
            <option value={0.7}>Lente</option>
          </select>
        </label>
      </div>
      <button className="bouton sm:justify-self-start" disabled={!lecteur.pret} onClick={() => lecteur.lire(debut, fin)}>
        <Icone nom="lecture" />
        {lecteur.pret ? `Écouter ${debut === fin ? `le verset ${debut}` : `les versets ${debut} à ${fin}`}` : "Préparation…"}
      </button>
    </section>
  );
}

export function BarreLecture({ lecteur }: { lecteur: Lecteur }) {
  const { piste, enPause } = lecteur;
  if (lecteur.erreur)
    return <Avis ton="brique">L’enregistrement n’a pas pu être lu. Vérifiez votre connexion ou choisissez un autre récitateur.</Avis>;
  if (!piste) return null;
  return (
    <div role="group" aria-label="Lecture en cours" className="flex items-center justify-between gap-3 rounded-xl border border-ligne bg-page p-3 shadow-lg">
      <p className="min-w-0 text-sm">
        <strong className="block">{piste.basmala ? "Basmala" : `Verset ${piste.verset}`}</strong>
        <span className="block truncate text-doux">{RECITATEURS.find((r) => r.id === lecteur.recitateur)?.nom}</span>
      </p>
      <div className="flex shrink-0 gap-2">
        <button className="bouton" onClick={lecteur.basculerPause}>
          <Icone nom={enPause ? "lecture" : "pause"} />{enPause ? "Reprendre" : "Pause"}
        </button>
        <button className="bouton-clair" onClick={lecteur.arreter}>Arrêter</button>
      </div>
    </div>
  );
}

export function Icone({ nom }: { nom: "lecture" | "pause" }) {
  return (
    <svg viewBox="0 0 24 24" className="size-5 shrink-0" fill="currentColor" aria-hidden="true">
      <path d={nom === "lecture" ? "M7 4.5v15l12-7.5z" : "M6 5h4v14H6zM14 5h4v14h-4z"} />
    </svg>
  );
}
