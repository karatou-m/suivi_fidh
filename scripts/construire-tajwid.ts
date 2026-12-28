/**
 * Construit les repères de couleur du Tajwid (`src/data/tajwid/`).
 *
 * Aucune règle n'est déduite ici : les positions viennent de deux publications,
 * et une couleur n'est gardée que si les deux s'accordent.
 *
 * 1. @quran.ws/tajweed-schemes 0.3.0 (Quranpedia, CC BY 4.0) : légende du Mushaf
 *    de Tajwid de Dar al-Maarifa, positions dans le texte KFGQPC v3.0.
 * 2. cpfair/quran-tajweed (CC BY 4.0) : positions dans le texte Tanzil.
 *
 * Le texte de l'application n'est que lu : le script s'arrête s'il ne correspond
 * pas à celui des sources. Il écrit des positions, jamais de lettres.
 */
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { mkdirSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { DatabaseSync } from "node:sqlite";
import { SOURATES } from "../src/lib/sourates";
import { TAJWID } from "../src/lib/tajwid";

const dossier = mkdtempSync(join(tmpdir(), "tajwid-"));

function verifier(contenu: Buffer, sha256: string, nom: string): Buffer {
  const obtenu = createHash("sha256").update(contenu).digest("hex");
  if (obtenu !== sha256) throw new Error(`${nom} a changé depuis sa vérification : ${obtenu}`);
  return contenu;
}
async function telecharger(url: string, sha256: string): Promise<Buffer> {
  const reponse = await fetch(url);
  if (!reponse.ok) throw new Error(`${url} : ${reponse.status}`);
  return verifier(Buffer.from(await reponse.arrayBuffer()), sha256, url);
}
async function paquet(url: string, sha256: string, fichier: string): Promise<string> {
  const archive = join(dossier, "paquet.tgz");
  writeFileSync(archive, await telecharger(url, sha256));
  execFileSync("tar", ["-xzf", archive, "-C", dossier, `package/${fichier}`]);
  return join(dossier, "package", fichier);
}

type Famille = (typeof TAJWID)[number]["id"];

/** Classe de la première source : famille affichée et règles équivalentes de la seconde. */
const GHUNNAH = ["ghunnah", "ikhfa", "ikhfa_shafawi", "iqlab", "idghaam_ghunnah", "idghaam_shafawi"];
const IDGHAM = ["idghaam_ghunnah", "idghaam_no_ghunnah", "idghaam_mutajanisayn", "idghaam_mutaqaribayn"];
const CLASSES: Record<string, { famille: Famille; regles: string[] } | null> = {
  "ghunnah": { famille: "ghunnah", regles: GHUNNAH },
  "ghunnah-iqlab": { famille: "ghunnah", regles: GHUNNAH },
  "ghunnah-idgham": { famille: "ghunnah", regles: GHUNNAH },
  "ghunnah-tanween": { famille: "ghunnah", regles: GHUNNAH },
  "ghunnah-iqlab-tanween": { famille: "ghunnah", regles: GHUNNAH },
  "qalqalah": { famille: "qalqalah", regles: ["qalqalah"] },
  "madd-2": { famille: "madd-2", regles: ["madd_2"] },
  "madd-2-ya": { famille: "madd-2", regles: ["madd_2"] },
  "madd-2-waw": { famille: "madd-2", regles: ["madd_2"] },
  "madd-jaiz": { famille: "madd-permis", regles: ["madd_246"] },
  "madd-wajib": { famille: "madd-obligatoire", regles: ["madd_muttasil", "madd_munfasil"] },
  "madd-lazim": { famille: "madd-necessaire", regles: ["madd_6"] },
  "silent-al": { famille: "muette", regles: ["lam_shamsiyyah"] },
  "silent": { famille: "muette", regles: ["silent", "hamzat_wasl"] },
  "idgham": { famille: "muette", regles: IDGHAM },
  "idgham-mutajanisain": { famille: "muette", regles: IDGHAM },
  "idgham-mutaqaribain": { famille: "muette", regles: IDGHAM },
  // Le noun de l'iqlab porte le petit mim : la lettre entière est en vert.
  "iqlab": null,
  // Le ya qui porte un petit alif : la lettre entière prend la couleur du madd.
  "silent-ya": null,
  // Griserait une lettre prononcée, car on ne peut pas colorer le seul tanwin.
  "idgham-tanween": null,
  // Incomplet dans la source (ra avec tanwin absent).
  "raa-tafkheem": null,
};

type Trait = { debut: number; fin: number; classe: string; signe: boolean };

/** Lit le format « QTD1 », décrit dans quran-ws/quran-tajweed, packages/core/src/draws.ts. */
function lireTraits(b: Buffer, edition: Record<string, string>): Map<string, Trait[]> {
  if (b.toString("latin1", 0, 4) !== "QTD1" || b[4] !== 1) throw new Error("Format inattendu");
  const nbSourates = b.readUInt16LE(6);
  const tailleJson = b.readUInt32LE(12);
  const classes: string[] = JSON.parse(b.toString("utf8", 16, 16 + tailleJson)).classes.map((c: { id: string }) => c.id);
  let ici = 16 + tailleJson + b[5] * 4;
  const versets = Array.from({ length: nbSourates }, (_, i) => b.readUInt16LE(ici + i * 2));
  ici += Math.ceil((nbSourates * 2) / 4) * 4;
  const total = versets.reduce((a, n) => a + n, 0);
  const traits = ici + (total + 1) * 4;
  const resultat = new Map<string, Trait[]>();
  let rang = 0;
  versets.forEach((nombre, s) => {
    for (let v = 1; v <= nombre; v++, rang++) {
      const ref = `${s + 1}:${v}`;
      const mots: number[] = [];
      let position = 0;
      for (const mot of edition[ref].split(" ")) {
        if (mot !== "۞" && mot !== "۩") mots.push(position);
        position += mot.length + 1;
      }
      const liste: Trait[] = [];
      for (let r = b.readUInt32LE(ici + rang * 4); r < b.readUInt32LE(ici + rang * 4 + 4); r++) {
        const [mot, premier, dernier, c] = b.subarray(traits + r * 4, traits + r * 4 + 4);
        liste.push({ debut: mots[mot - 1] + premier, fin: mots[mot - 1] + dernier + 1, classe: classes[c & 0x7f], signe: c > 0x7f });
      }
      resultat.set(ref, liste);
    }
  });
  return resultat;
}

type Repere = { c: string; i: number };

/** Caractères sans les espaces ni les traits d'allongement, avec leur position. */
const sansEspaces = (t: string): Repere[] =>
  [...t].map((c, i) => ({ c, i })).filter(({ c }) => !/[\s\u2009\u0640]/.test(c));

/**
 * Position dans notre texte de chaque caractère de l'édition. Trois versets codent
 * un mot autrement : ce mot n'a pas de position, donc pas de couleur.
 */
function rapprocher(edition: string, texte: string): { positions: Map<number, number>; exact: boolean } {
  const a = sansEspaces(edition);
  const b = sansEspaces(texte);
  const positions = new Map<number, number>();
  let debut = 0;
  while (debut < a.length && debut < b.length && a[debut].c === b[debut].c) debut++;
  let fin = 0;
  while (fin < Math.min(a.length, b.length) - debut && a.at(-1 - fin)!.c === b.at(-1 - fin)!.c) fin++;
  for (let k = 0; k < debut; k++) positions.set(a[k].i, b[k].i);
  for (let k = 1; k <= fin; k++) positions.set(a.at(-k)!.i, b.at(-k)!.i);
  return { positions, exact: debut === a.length && debut === b.length };
}

/** Lettres seules, pour comparer deux conventions d'écriture. */
function lettres(t: string): Repere[] {
  return [...t].flatMap((c, i) =>
    [...c.normalize("NFD")]
      .filter((x) => /[\p{Lo}\u0670\u06E5-\u06E8]/u.test(x) && x !== "\u0621")
      .map((x) => ({ c: x.replace(/[\u0649\u066E]/, "\u064A").replace("\u06E7", "\u06E6"), i })),
  );
}
/** Rang de la lettre qui porte la position donnée. */
const rangLettre = (liste: Repere[], position: number) => liste.findLastIndex((l) => l.i <= position);

/** Pour chaque lettre de `a`, son rang dans `b`, en partant de la fin (Tanzil met la basmala en tête). */
function rangs(a: Repere[], b: Repere[], ref: string): number[] {
  const resultat: number[] = [];
  let j = b.length;
  for (let i = a.length - 1; i >= 0; i--) {
    do j--; while (j >= 0 && b[j].c !== a[i].c);
    if (j < 0) throw new Error(`Lettres différentes de Tanzil : ${ref}`);
    resultat[i] = j;
  }
  return resultat;
}

const SIGNE = /\p{Mn}/u;
const PAUSE = /[\u06D6-\u06DB]/;

async function main() {
  const schema = readFileSync(await paquet(
    "https://registry.npmjs.org/@quran.ws/tajweed-schemes/-/tajweed-schemes-0.3.0.tgz",
    "1a138b7de0c9b2eca46494b17f23dc492c4b7c849b7cd1d4816ab24f051f7b8e",
    "draws/dar-al-maarifa.qtd",
  ));
  const edition: Record<string, string> = JSON.parse((await telecharger(
    "https://raw.githubusercontent.com/quran-ws/quran-tajweed/main/editions/hafs-quran-text.json",
    "3ebf9109af9716ca0ab56dd1177f75cb3c744ef1b5ba4684c1889fe9e1cf69ac",
  )).toString()).ayahs;
  const seconde: { surah: number; ayah: number; annotations: { start: number; end: number; rule: string }[] }[] =
    JSON.parse((await telecharger(
      "https://raw.githubusercontent.com/cpfair/quran-tajweed/master/output/tajweed.hafs.uthmani-pause-sajdah.json",
      "151d616ad37a4cc21a80f20d5e1104c5b408375107ddd4d71247dea4c05ebf67",
    )).toString());
  const base = new DatabaseSync(await paquet(
    "https://registry.npmjs.org/quran/-/quran-0.0.9.tgz", "5af3d2d8c3c03cc9e426ea6b7755dfde3798814b231dd38bda8756a253f5a6eb", "data/qurandb",
  ), { readOnly: true });
  const tanzil = new Map(
    (base.prepare("select chapter, verse, ar from ar").all() as { chapter: number; verse: number; ar: string }[])
      .map((v) => [`${v.chapter}:${v.verse}`, v.ar]),
  );
  const annotations = new Map(seconde.map((v) => [`${v.surah}:${v.ayah}`, v.annotations]));
  const traits = lireTraits(schema, edition);

  mkdirSync("src/data/tajwid", { recursive: true });
  const ecrits: string[] = [];
  const compte = { gardes: 0, desaccords: 0, sansPosition: 0 };
  const parFamille = new Map<string, number>();
  for (const s of SOURATES) {
    const textes: string[] = JSON.parse(readFileSync(`src/data/quran/${s.id}.json`, "utf8"));
    const reperes = textes.map((texte, i) => {
      const ref = `${s.id}:${i + 1}`;
      const { positions, exact } = rapprocher(edition[ref], texte);
      if (!exact) ecrits.push(ref);
      const ici = lettres(edition[ref]);
      const la = lettres(tanzil.get(ref)!);
      const versTanzil = rangs(ici, la, ref);
      const confirme = (t: Trait, regles: string[]) => {
        const rang = versTanzil[rangLettre(ici, t.debut)];
        return annotations.get(ref)!.some((a) =>
          regles.includes(a.rule) && rang >= rangLettre(la, a.start) - 1 && rang <= rangLettre(la, a.end - 1) + 1);
      };

      // Une lettre et ses signes forment un seul dessin : une couleur par lettre.
      const parLettre = new Map<number, { fin: number; code: number; poids: number }>();
      for (const t of traits.get(ref)!) {
        const classe = CLASSES[t.classe];
        if (classe === undefined) throw new Error(`Classe inconnue : ${t.classe}`);
        if (!classe) continue;
        if (!confirme(t, classe.regles)) { compte.desaccords++; continue; }
        const poids = classe.famille === "muette" ? 0 : t.signe ? 1 : 2;
        const code = TAJWID.findIndex((f) => f.id === classe.famille);
        const vus = new Set<number>();
        for (let p = t.debut; p < t.fin; p++) {
          let debut = positions.get(p);
          if (debut === undefined) { compte.sansPosition++; continue; }
          while (debut > 0 && SIGNE.test(texte[debut])) debut--;
          if (vus.has(debut)) continue;
          vus.add(debut);
          let fin = debut + 1;
          while (fin < texte.length && SIGNE.test(texte[fin]) && !PAUSE.test(texte[fin])) fin++;
          if ((parLettre.get(debut)?.poids ?? -1) < poids) parLettre.set(debut, { fin, code, poids });
        }
        compte.gardes++;
      }
      return [...parLettre].sort(([a], [b]) => a - b).flatMap(([debut, { fin, code }]) => {
        parFamille.set(TAJWID[code].id, (parFamille.get(TAJWID[code].id) ?? 0) + 1);
        return [debut, fin, code];
      });
    });
    writeFileSync(`src/data/tajwid/${s.id}.json`, JSON.stringify(reperes) + "\n");
  }
  console.log("Versets codés autrement dans l'édition source :", ecrits.join(", "));
  console.log("Traits gardés, écartés faute d'accord, sans position :", compte);
  console.log("Lettres colorées :", Object.fromEntries(parFamille));
}

main();
