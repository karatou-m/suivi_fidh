import { readFileSync } from "node:fs";
import { expect, test } from "vitest";
import { SOURATES, texteSourate } from "@/lib/sourates";
import { reperesTajwid, TAJWID } from "@/lib/tajwid";

test("chaque couleur désigne des lettres entières du texte vérifié, sans chevauchement", async () => {
  const lettres = TAJWID.map(() => new Set<string>());
  let total = 0;
  for (const s of SOURATES) {
    const [textes, reperes] = await Promise.all([texteSourate(s.id), reperesTajwid(s.id)]);
    expect(reperes).toHaveLength(textes.length);
    reperes.forEach((suite, v) => {
      let precedent = 0;
      for (let i = 0; i < suite.length; i += 3) {
        const [debut, fin, code] = suite.slice(i, i + 3);
        const ref = `${s.id}:${v + 1}`;
        expect(debut, ref).toBeGreaterThanOrEqual(precedent);
        expect(fin, ref).toBeGreaterThan(debut);
        expect(fin, ref).toBeLessThanOrEqual(textes[v].length);
        // Un repère commence sur une lettre, jamais sur un signe isolé ni un espace.
        expect(textes[v][debut], ref).toMatch(/[\p{Lo}\p{Lm}]/u);
        expect(TAJWID[code], ref).toBeDefined();
        lettres[code].add(textes[v][debut]);
        precedent = fin;
        total++;
      }
    });
  }
  expect(total).toBeGreaterThan(49_000);
  const de = (id: string) => lettres[TAJWID.findIndex((f) => f.id === id)];
  // Les cinq lettres de la qalqalah, et elles seules.
  expect([...de("qalqalah")].sort()).toEqual([..."بجدطق"].sort());
});

test("Al-Ikhlas : qalqalah sur le dal final de chaque verset", async () => {
  const qalqalah = TAJWID.findIndex((f) => f.id === "qalqalah");
  const [textes, reperes] = await Promise.all([texteSourate(112), reperesTajwid(112)]);
  textes.forEach((t, v) => {
    const [debut, , code] = reperes[v].slice(-3);
    expect(code).toBe(qalqalah);
    expect(t[debut]).toBe("د");
  });
});

test("la légende et la feuille de style ont les mêmes couleurs", () => {
  const css = readFileSync("src/app/globals.css", "utf8");
  for (const f of TAJWID) expect(css).toContain(`::highlight(tajwid-${f.id}) { color: ${f.couleur}; }`);
});
