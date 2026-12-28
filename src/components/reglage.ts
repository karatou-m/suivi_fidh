import { useCallback, useSyncExternalStore } from "react";

const EVENEMENT = "reglage-modifie";

function abonner(prevenir: () => void) {
  addEventListener(EVENEMENT, prevenir);
  return () => removeEventListener(EVENEMENT, prevenir);
}

/** Réglage d'affichage retenu sur l'appareil. La première valeur est celle par défaut. */
export function useReglage<T extends string>(cle: string, valeurs: readonly [T, ...T[]]) {
  const defaut = valeurs[0];
  const valeur = useSyncExternalStore(abonner, () => {
    try {
      const lue = localStorage.getItem(cle);
      return valeurs.find((v) => v === lue) ?? defaut;
    } catch {
      return defaut;
    }
  }, () => defaut);
  const choisir = useCallback((v: T) => {
    try {
      localStorage.setItem(cle, v);
    } catch {
      // Navigation privée : le choix ne sera pas retenu.
    }
    dispatchEvent(new Event(EVENEMENT));
  }, [cle]);
  return [valeur, choisir] as const;
}
