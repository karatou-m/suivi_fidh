"use client";

export default function Erreur({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <main className="mx-auto grid min-h-dvh max-w-md place-content-center gap-4 p-6 text-center">
      <h1 className="text-2xl font-semibold text-sapin">La page n’a pas pu s’afficher</h1>
      <p className="text-doux">Vérifiez votre connexion, puis réessayez.</p>
      {error.digest && <p className="text-xs text-doux">Référence : {error.digest}</p>}
      <button className="bouton" onClick={reset}>Réessayer</button>
    </main>
  );
}
