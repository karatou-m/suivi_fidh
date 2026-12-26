import { expect, test } from "vitest";
import { extrait, pistes, verifierMinutage } from "@/lib/recitation";

const lire = (...a: Parameters<typeof pistes>) => pistes(...a).map((p) => (p.basmala ? "b" : p.verset));

test("adresse d'un verset et de la basmala", () => {
  const [basmala, premier] = pistes(82, 1, 1, "aucune");
  expect(extrait("Husary_128kbps", basmala, null)?.url).toBe("https://everyayah.com/data/Husary_128kbps/001001.mp3");
  expect(extrait("Husary_128kbps", premier, null)?.url).toBe("https://everyayah.com/data/Husary_128kbps/082001.mp3");
});

test("ordre et répétitions, basmala seulement en tête de sourate", () => {
  expect(lire(82, 1, 3, "aucune")).toEqual(["b", 1, 2, 3]);
  expect(lire(82, 4, 5, "verset3")).toEqual([4, 4, 4, 5, 5, 5]);
  expect(lire(82, 4, 5, "passage3")).toEqual([4, 5, 4, 5, 4, 5]);
  expect(lire(1, 1, 2, "aucune")).toEqual([1, 2]);
  expect(lire(9, 1, 2, "aucune")).toEqual([1, 2]);
});

// Réponse réelle de MP3Quran pour Badr Al-Turki, An-Nas (114).
const nas = [[0, 0, 4110], [1, 4297, 8384], [2, 8970, 12063], [3, 12500, 15560], [4, 16060, 20840],
  [5, 21350, 26320], [6, 26820, 34370]].map(([ayah, start_time, end_time]) => ({ ayah, start_time, end_time }));

test("fichier de sourate : chaque verset garde ses bornes", () => {
  const minutage = verifierMinutage(nas, 6);
  const [basmala, premier] = pistes(114, 1, 1, "aucune");
  const url = "https://cdn.mp3quran.net/audio/badr-turki/r1/114.mp3";
  expect(extrait("badr-turki", basmala, minutage)).toEqual({ url, bornes: { debut: 0, fin: 4.11 } });
  expect(extrait("badr-turki", premier, minutage)).toEqual({ url, bornes: { debut: 4.297, fin: 8.384 } });
  expect(extrait("badr-turki", premier, null)).toBeNull();
});

test("minutage incomplet ou incohérent refusé", () => {
  expect(verifierMinutage(nas.slice(0, 6), 6)).toBeNull();
  expect(verifierMinutage([...nas.slice(0, 3), nas[4], nas[3], ...nas.slice(5)], 6)).toBeNull();
  expect(verifierMinutage(nas, 5)).toBeNull();
  expect(verifierMinutage([], 6)).toBeNull();
  // Al-Fatihah et At-Tawbah commencent directement au verset 1.
  expect(verifierMinutage(nas.slice(1), 6)?.[0]).toBeNull();
});
