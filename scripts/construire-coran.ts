/**
 * Construit les fichiers du texte coranique livrés avec l'application.
 *
 * Aucun verset n'est écrit, corrigé ou complété ici : le texte est copié depuis
 * QuranEnc (paquet npm quran-json, version épinglée), puis comparé à deux autres
 * publications. Le script s'arrête à la moindre différence non expliquée.
 *
 * Une correction, en 52:37 : QuranEnc et la version 13 placent le petit sin
 * au-dessus du sad. La version 3.0 du Complexe du Roi Fahd (2026) et Tanzil le
 * placent en dessous, comme le Mushaf imprimé. Le signe suit la version 3.0, et le
 * verset corrigé doit lui être identique.
 *
 * Autre transformation : trois signes de tanwin, que QuranEnc code avec des
 * caractères propres aux polices du Complexe du Roi Fahd, sont remplacés par
 * leurs équivalents officiels Unicode (U+08F0, U+08F1, U+08F2).
 */
import { createHash } from "node:crypto";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";

type SourateSource = {
  id: number;
  name: string;
  transliteration: string;
  translation: string;
  type: "meccan" | "medinan";
  total_verses: number;
  verses: { id: number; text: string }[];
};

const URL_KFGQPC =
  "https://raw.githubusercontent.com/fawazahmed0/quran-api/1/editions/ara-quranuthmanihaf.json";

const URL_KFGQPC_3 =
  "https://raw.githubusercontent.com/quran-ws/quran-tajweed/main/editions/hafs-quran-text.json";
const SHA256_KFGQPC_3 = "3ebf9109af9716ca0ab56dd1177f75cb3c744ef1b5ba4684c1889fe9e1cf69ac";
const CORRIGE = "52:37";
const SIN_AU_DESSUS = "\u06DC";
const SIN_EN_DESSOUS = "\u06E3";

const lireJson = (chemin: string) =>
  JSON.parse(readFileSync(`node_modules/${chemin}`, "utf8"));

const versUnicode = (t: string) =>
  t.replaceAll("\u0657", "\u08F0").replaceAll("\u065E", "\u08F1").replaceAll("\u0656", "\u08F2");

/** Ignore uniquement espaces, tatweel et marque de direction (aucune valeur de lecture). */
const sansEspaces = (t: string) =>
  t.normalize("NFC").replace(/[\u0020\u2009\u0640\u200F]/g, "");

/** Squelette consonantique : lettres seules, quelle que soit la convention de codage. */
const lettres = (t: string) =>
  t
    .normalize("NFD")
    .replaceAll("\u0649", "\u064A")
    .replace(/[^\u0622-\u063A\u0641-\u064A\u0671]/g, "");

async function main() {
  const source: SourateSource[] = lireJson("quran-json/dist/quran_fr.json");
  const qul: { surah: number; ayah: number; text: string }[] = lireJson(
    "quran-validator/data/quran-verses.json",
  );
  const noms: { number: number; name: string; versesCount: number }[] = lireJson(
    "quran-validator/data/quran-surahs.json",
  );

  const reponse = await fetch(URL_KFGQPC);
  if (!reponse.ok) throw new Error(`Référence KFGQPC inaccessible : ${reponse.status}`);
  const kfgqpc: { quran: { chapter: number; verse: number; text: string }[] } =
    await reponse.json();

  const reponse3 = await fetch(URL_KFGQPC_3);
  if (!reponse3.ok) throw new Error(`Référence KFGQPC 3.0 inaccessible : ${reponse3.status}`);
  const brut3 = Buffer.from(await reponse3.arrayBuffer());
  if (createHash("sha256").update(brut3).digest("hex") !== SHA256_KFGQPC_3)
    throw new Error("La référence KFGQPC 3.0 a changé depuis sa vérification.");
  const corrige: string = JSON.parse(brut3.toString()).ayahs[CORRIGE];

  const refK = new Map(kfgqpc.quran.map((v) => [`${v.chapter}:${v.verse}`, v.text]));
  const refQ = new Map(qul.map((v) => [`${v.surah}:${v.ayah}`, v.text]));

  if (source.length !== 114) throw new Error("La source ne contient pas 114 sourates.");
  mkdirSync("src/data/quran", { recursive: true });

  let total = 0;
  const empreintes: Record<string, string> = {};
  const sourates = source.map((s, i) => {
    const nom = noms[i];
    if (s.id !== i + 1 || nom.number !== s.id) throw new Error(`Ordre inattendu : ${s.id}`);
    if (s.verses.length !== s.total_verses || nom.versesCount !== s.total_verses)
      throw new Error(`Nombre de versets incohérent : sourate ${s.id}`);

    const versets = s.verses.map((v, j) => {
      const ref = `${s.id}:${v.id}`;
      if (v.id !== j + 1) throw new Error(`Numérotation inattendue : ${ref}`);
      const texte = versUnicode(v.text);
      if (sansEspaces(texte) !== sansEspaces(refK.get(ref) ?? ""))
        throw new Error(`Différence avec le texte KFGQPC v13 : ${ref}`);
      if (lettres(texte) !== lettres(refQ.get(ref) ?? ""))
        throw new Error(`Différence de lettres avec le texte QUL : ${ref}`);
      total++;
      if (ref !== CORRIGE) return texte;
      const rectifie = texte.replace(SIN_AU_DESSUS, SIN_EN_DESSOUS);
      if (rectifie === texte || sansEspaces(rectifie) !== sansEspaces(corrige))
        throw new Error(`Différence avec le texte KFGQPC 3.0 : ${ref}`);
      return rectifie;
    });

    const contenu = JSON.stringify(versets, null, 1) + "\n";
    writeFileSync(`src/data/quran/${s.id}.json`, contenu);
    empreintes[s.id] = createHash("sha256").update(contenu).digest("hex");

    return {
      id: s.id,
      nomArabe: nom.name,
      nom: s.transliteration,
      sens: s.translation,
      versets: s.total_verses,
      revelation: s.type === "meccan" ? "mecquoise" : "médinoise",
    };
  });

  if (total !== 6236) throw new Error(`Total inattendu : ${total} versets.`);

  writeFileSync("src/data/sourates.json", JSON.stringify(sourates, null, 1) + "\n");
  writeFileSync(
    "src/data/empreintes.json",
    JSON.stringify({ source: "quran-json 3.1.2 (QuranEnc)", versets: total, sha256: empreintes }, null, 1) + "\n",
  );

  const sql = (t: string) => `'${t.replaceAll("'", "''")}'`;
  writeFileSync(
    "supabase/migrations/20261225000200_sourates.sql",
    `-- Généré par scripts/construire-coran.ts : référence des 114 sourates.\n` +
      `insert into public.surahs (id, name_ar, name_fr, meaning_fr, verse_count, revelation) values\n` +
      sourates
        .map((s) => `  (${s.id}, ${sql(s.nomArabe)}, ${sql(s.nom)}, ${sql(s.sens)}, ${s.versets}, ${sql(s.revelation)})`)
        .join(",\n") +
      `\non conflict (id) do nothing;\n`,
  );
  console.log(`114 sourates, ${total} versets : identiques aux textes de référence.`);
}

main();
