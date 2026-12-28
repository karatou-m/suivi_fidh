import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { expect, test } from "vitest";
import empreintes from "@/data/empreintes.json";
import { SOURATES, texteSourate, TOTAL_VERSETS } from "@/lib/sourates";

test("114 sourates et 6 236 versets, dans l'ordre", async () => {
  expect(SOURATES.map((s) => s.id)).toEqual(Array.from({ length: 114 }, (_, i) => i + 1));
  expect(TOTAL_VERSETS).toBe(6236);
  for (const s of SOURATES) {
    const versets = await texteSourate(s.id);
    expect(versets).toHaveLength(s.versets);
    expect(versets.every((v) => v.trim().length > 0)).toBe(true);
  }
});

test("le texte coranique n'a pas été modifié depuis sa vérification", () => {
  for (const s of SOURATES) {
    const contenu = readFileSync(`src/data/quran/${s.id}.json`);
    const attendu = (empreintes.sha256 as Record<string, string>)[s.id];
    expect(createHash("sha256").update(contenu).digest("hex"), `sourate ${s.id}`).toBe(attendu);
  }
});

test("52:37 : le petit sin est sous le sad, comme dans le Mushaf imprimé", async () => {
  const verset = (await texteSourate(52))[36];
  expect(verset).toContain("\u0635\u06E3");
  expect(verset).not.toContain("\u06DC");
});
