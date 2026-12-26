import Link from "next/link";

export default function Introuvable() {
  return (
    <main className="mx-auto grid min-h-dvh max-w-md place-content-center gap-4 p-6 text-center">
      <h1 className="text-2xl font-semibold text-sapin">Page introuvable</h1>
      <Link href="/" className="bouton">Revenir à l’accueil</Link>
    </main>
  );
}
