import { lireRecitateur, verifierMinutage } from "@/lib/recitation";
import { SOURATES } from "@/lib/sourates";

/** Heures de début et de fin des versets, publiées par MP3Quran et gardées 30 jours. */
export async function GET(_: Request, { params }: { params: Promise<{ recitateur: string; sourate: string }> }) {
  const demande = await params;
  const source = lireRecitateur(demande.recitateur)?.mp3quran;
  const sourate = /^\d{1,3}$/.test(demande.sourate) ? SOURATES[Number(demande.sourate) - 1] : undefined;
  if (!source || !sourate) return Response.json(null, { status: 404 });
  try {
    const reponse = await fetch(
      `https://www.mp3quran.net/api/v3/ayat_timing?surah=${sourate.id}&read=${source.lecture}`,
      { next: { revalidate: 60 * 60 * 24 * 30 }, signal: AbortSignal.timeout(8000) },
    );
    if (!reponse.ok) throw new Error(`MP3Quran : ${reponse.status}`);
    const minutage = verifierMinutage(await reponse.json(), sourate.versets);
    if (!minutage) throw new Error(`Minutage inattendu, sourate ${sourate.id}`);
    return Response.json(minutage, { headers: { "Cache-Control": "private, max-age=86400" } });
  } catch (erreur) {
    console.error(erreur);
    return Response.json(null, { status: 502 });
  }
}
