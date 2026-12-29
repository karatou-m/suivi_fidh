import { readFileSync } from "node:fs";
import { expect, test, type Page } from "@playwright/test";
import { ajouterJours, aujourdhui } from "../../src/lib/dates";

/** Demande une base Supabase locale (npx supabase start) et l'application construite. */
const J = aujourdhui("Europe/Paris");
const capture = async (page: Page, nom: string) => {
  if (process.env.CAPTURES) await page.screenshot({ path: `${process.env.CAPTURES}/${nom}.png` });
};
const sansDebordement = async (page: Page) =>
  expect(await page.evaluate(() => document.documentElement.scrollWidth - screen.width)).toBeLessThanOrEqual(0);

async function evaluer(page: Page, niveau: string) {
  await page.locator("label.choix", { hasText: niveau }).last().click();
}

test("du premier jour à la révision ratée, puis correction et export", async ({ page }) => {
  await page.goto("/");
  await expect(page).toHaveURL(/connexion/);
  await capture(page, "01-connexion");
  await page.getByRole("button", { name: "Créer un compte" }).click();
  await page.getByLabel("Adresse e-mail").fill(`parcours-${Date.now()}@example.com`);
  await page.getByLabel("Mot de passe").fill("motdepasse-test");
  await page.getByRole("button", { name: "Créer mon compte" }).click();

  // Point de départ : sourates 114 à 83 acquises, Al-Infitar proposée ensuite.
  await expect(page.getByRole("heading", { name: "Votre point de départ" })).toBeVisible();
  await page.getByLabel("À la sourate").selectOption("83");
  await page.getByRole("button", { name: "Cocher cet intervalle" }).click();
  await expect(page.getByText("32 sourates cochées")).toBeVisible();
  await expect(page.locator('select[name="depart"]')).toHaveValue("82");
  await capture(page, "02-depart");
  await sansDebordement(page);
  await page.getByRole("button", { name: "Commencer" }).click();
  await expect(page.getByText("32 / 114")).toBeVisible();

  // Jour 1 : Al-Infitar, versets 1 à 3, saisi la veille pour voir la révision J+1.
  await page.getByRole("link", { name: "Planning", exact: true }).click();
  await page.getByRole("link", { name: /Saisir la séance : Al-Infitar, versets 1 à 3/ }).click();
  await expect(page.getByLabel("Sourate")).toHaveValue("82");
  await page.getByLabel("Date").fill(ajouterJours(J, -1));
  await evaluer(page, "Bon");
  await page.getByLabel("Commentaires et difficultés").fill("Liaison du verset 2 ; à surveiller");
  await page.getByLabel("Contrôle effectué").check();
  await capture(page, "03-seance");
  await sansDebordement(page);
  await page.getByRole("button", { name: "Enregistrer la séance" }).click();
  await expect(page.getByText("Séance enregistrée.")).toBeVisible();

  // Aujourd'hui : la révision J+1 est due et l'étape suivante est proposée.
  await expect(page.getByRole("listitem").filter({ hasText: "J+1" }).first()).toContainText("versets 1 à 3");
  await expect(page.getByRole("link", { name: /Al-Infitar, versets 4 à 6/ }).first()).toBeVisible();
  await capture(page, "04-planning");
  await sansDebordement(page);

  // Révision ratée : plus de nouveaux versets, cycle relancé.
  await page.getByRole("link", { name: /Saisir la séance : Al-Infitar, versets 1 à 3/ }).first().click();
  await evaluer(page, "À retravailler");
  await page.getByRole("button", { name: "Enregistrer la séance" }).click();
  await expect(page.getByText("Pas de nouveaux versets aujourd’hui.")).toBeVisible();

  // Texte coranique : de droite à gauche, identique au fichier vérifié.
  await page.goto("/sourates/82");
  const textes = JSON.parse(readFileSync("src/data/quran/82.json", "utf8"));
  const versets = page.locator("li .coran");
  await expect(versets).toHaveCount(19);
  expect(await versets.allTextContents()).toEqual(textes);
  expect(await versets.first().evaluate((e) => getComputedStyle(e).direction)).toBe("rtl");
  await capture(page, "05-sourate");
  await sansDebordement(page);

  // Marquage manuel, puis validation de la maîtrise, bien distincts.
  await page.getByLabel("Verset 4", { exact: true }).check();
  await page.getByLabel("Changer le statut").selectOption("memorise");
  const quatre = page.locator("#v4");
  await expect(quatre.getByText("Mémorisé")).toBeVisible();
  await expect(quatre.getByText(/Maîtrise validée/)).toHaveCount(0);
  await page.getByLabel("Verset 4", { exact: true }).check();
  await page.getByLabel("Valider la maîtrise").selectOption("enseignant");
  await expect(quatre.getByText("Maîtrise validée par l’enseignant")).toBeVisible();
  await capture(page, "06-versets");

  // Suppression de la révision ratée : les nouveaux versets reviennent.
  await page.goto("/seances");
  await page.getByRole("link", { name: /À retravailler/ }).click();
  await page.getByRole("button", { name: "Supprimer la séance" }).click();
  await page.getByRole("button", { name: "Supprimer définitivement" }).click();
  await expect(page.getByText("Séance supprimée.")).toBeVisible();
  await page.goto("/planning");
  await expect(page.getByText("Pas de nouveaux versets aujourd’hui.")).toHaveCount(0);

  // Statistiques et export.
  await page.goto("/statistiques");
  await expect(page.getByText("Temps par semaine")).toBeVisible();
  await capture(page, "07-statistiques");
  await sansDebordement(page);
  const [fichier] = await Promise.all([
    page.waitForEvent("download"),
    page.getByRole("link", { name: "Séances" }).last().click().catch(() => {}),
  ]);
  const csv = readFileSync(await fichier.path(), "utf8");
  expect(csv).toContain("Al-Infitar;1;3;Nouveau Hifdh;15;0;Bon;\"Liaison du verset 2 ; à surveiller\";oui;non");

  await page.goto("/");
  await capture(page, "08-accueil");
  await sansDebordement(page);

  await page.goto("/profil");
  await page.getByRole("button", { name: "Se déconnecter" }).click();
  await expect(page).toHaveURL(/connexion/);
  expect((await page.request.get("/export/seances", { maxRedirects: 0 })).status()).toBe(307);
});

test("installable et utilisable hors ligne jusqu'à la page d'attente", async ({ page, context }) => {
  const manifeste = await (await page.request.get("/manifest.webmanifest")).json();
  expect(manifeste).toMatchObject({ display: "standalone", lang: "fr" });
  for (const i of manifeste.icons) expect((await page.request.get(i.src)).ok()).toBe(true);
  await page.goto("/connexion");
  await page.evaluate(() => navigator.serviceWorker.ready);
  await context.setOffline(true);
  await page.goto("/planning").catch(() => {});
  await expect(page.getByRole("heading", { name: "Pas de connexion" })).toBeVisible();
});

test("écoute d'un passage : ordre, pause, récitateur retenu et panne", async ({ page }) => {
  // Son de test généré localement : aucun appel au service audio réel.
  const demandes: string[] = [];
  let panne = false;
  await page.route("https://everyayah.com/**", (route) => {
    demandes.push(new URL(route.request().url()).pathname.replace("/data/", ""));
    return panne ? route.abort() : route.fulfill({ contentType: "audio/wav", body: silence(0.6) });
  });
  await page.goto("/connexion");
  await page.getByRole("button", { name: "Créer un compte" }).click();
  await page.getByLabel("Adresse e-mail").fill(`ecoute-${Date.now()}@example.com`);
  await page.getByLabel("Mot de passe").fill("motdepasse-test");
  await page.getByRole("button", { name: "Créer mon compte" }).click();

  await page.locator('select[name="depart"]').selectOption("82");
  await page.getByRole("button", { name: "Commencer" }).click();
  await page.getByRole("link", { name: "Al-Infitar (82), versets 1 à 3" }).first().click();
  await page.getByRole("button", { name: "Écouter les versets 1 à 3" }).click();
  await expect(page.getByText("Basmala")).toBeVisible();
  await expect(page.getByRole("group", { name: "Lecture en cours" })).toContainText("Verset 2");
  await capture(page, "09-ecoute");
  await sansDebordement(page);
  await page.getByRole("button", { name: "Pause" }).click();
  await expect(page.getByRole("button", { name: "Reprendre" })).toBeVisible();
  await page.getByRole("button", { name: "Reprendre" }).click();
  await expect(page.getByRole("group", { name: "Lecture en cours" })).toHaveCount(0);
  expect([...new Set(demandes)]).toEqual(["001001", "082001", "082002", "082003"].map((f) => `Husary_128kbps/${f}.mp3`));

  // Écriture du Mushaf de Médine par défaut, réellement chargée ; Amiri au choix.
  const verset = page.locator("li .coran").first();
  const policeCss = () => verset.evaluate((e) => getComputedStyle(e).fontFamily);
  expect(await policeCss()).toContain("KFGQPC Hafs");
  expect(await page.evaluate(() => [...document.fonts].find((f) => f.family.includes("KFGQPC"))?.status)).toBe("loaded");
  await page.getByRole("region", { name: "Affichage des versets" }).locator("select").selectOption("amiri");
  expect(await policeCss()).not.toContain("KFGQPC Hafs");
  await page.getByRole("region", { name: "Affichage des versets" }).locator("select").selectOption("medine");

  // Couleurs de Tajwid : peintes sur le texte, retirables, choix retenu.
  const colorees = () => page.evaluate(() => {
    const passages = [...CSS.highlights].flatMap(([nom, h]) => [...h].map((p) => [nom, p.toString()]));
    return { total: passages.length, qalqalah: passages.filter(([nom]) => nom === "tajwid-qalqalah").map(([, t]) => t[0]) };
  });
  const attendues = [...JSON.parse(readFileSync("src/data/tajwid/82.json", "utf8")), JSON.parse(readFileSync("src/data/tajwid/1.json", "utf8"))[0]].flat().length / 3;
  const avant = await colorees();
  expect(avant.total).toBe(attendues);
  expect(avant.qalqalah.every((l) => "بجدطق".includes(l))).toBe(true);
  await page.getByText("Que veulent dire les couleurs ?").click();
  await expect(page.getByText("Ghunnah", { exact: true })).toBeVisible();
  await capture(page, "11-tajwid");
  await sansDebordement(page);
  await page.getByRole("checkbox", { name: "Couleurs de Tajwid" }).uncheck();
  expect((await colorees()).total).toBe(0);

  await page.locator("select").first().selectOption("Minshawy_Murattal_128kbps");
  await page.reload();
  await expect(page.getByRole("checkbox", { name: "Couleurs de Tajwid" })).not.toBeChecked();
  expect((await colorees()).total).toBe(0);
  await page.getByRole("checkbox", { name: "Couleurs de Tajwid" }).check();
  await expect(page.locator("select").first()).toHaveValue("Minshawy_Murattal_128kbps");
  await capture(page, "10-reglages");
  demandes.length = 0;
  await page.getByRole("button", { name: "Écouter le verset 5", exact: true }).click();
  await expect.poll(() => demandes[0]).toBe("Minshawy_Murattal_128kbps/082005.mp3");
  await expect(page.getByLabel("Verset 5", { exact: true })).not.toBeChecked();

  // Un fichier par sourate : lecture limitée aux versets demandés, puis répétée.
  let minutagePret = false;
  await page.route("**/minutage/badr-turki/82", (route) =>
    minutagePret
      ? route.fulfill({ json: Array.from({ length: 20 }, (_, i) => ({ debut: i * 0.6, fin: i * 0.6 + 0.5 })) })
      : route.fulfill({ status: 502, json: null }));
  await page.route("https://cdn.mp3quran.net/**", (route) => {
    demandes.push(new URL(route.request().url()).pathname);
    const son = silence(12);
    const plage = /bytes=(\d+)-(\d*)/.exec(route.request().headers().range ?? "");
    if (!plage) return route.fulfill({ contentType: "audio/wav", body: son });
    const [de, a] = [Number(plage[1]), plage[2] ? Number(plage[2]) : son.length - 1];
    return route.fulfill({
      status: 206, contentType: "audio/wav", body: son.subarray(de, a + 1),
      headers: { "Accept-Ranges": "bytes", "Content-Range": `bytes ${de}-${a}/${son.length}` },
    });
  });
  await page.locator("select").first().selectOption("badr-turki");
  await page.getByRole("button", { name: "Écouter le verset 5", exact: true }).click();
  await expect(page.getByText("L’enregistrement n’a pas pu être lu.")).toBeInViewport();
  minutagePret = true;
  await page.reload();
  demandes.length = 0;
  await page.evaluate(() => {
    const w = window as unknown as { vus: string[]; temps: number[] };
    w.vus = []; w.temps = [];
    new MutationObserver(() => {
      const t = document.querySelector('[aria-label="Lecture en cours"] strong')?.textContent;
      if (t && w.vus.at(-1) !== t) w.vus.push(t);
    }).observe(document.body, { subtree: true, childList: true, characterData: true });
    const lire = HTMLMediaElement.prototype.play;
    HTMLMediaElement.prototype.play = function () {
      this.addEventListener("timeupdate", () => w.temps.push(this.currentTime));
      return lire.call(this);
    };
  });
  await page.getByLabel("Du verset").selectOption("4");
  await page.getByLabel("Au verset").selectOption("5");
  await page.getByLabel("Répétition").selectOption("passage3");
  await page.getByRole("button", { name: "Écouter les versets 4 à 5" }).click();
  await expect(page.getByRole("group", { name: "Lecture en cours" })).toBeVisible();
  await expect(page.getByRole("group", { name: "Lecture en cours" })).toHaveCount(0, { timeout: 10_000 });
  const { vus, temps } = await page.evaluate(() => {
    const w = window as unknown as { vus: string[]; temps: number[] };
    return { vus: w.vus, temps: w.temps };
  });
  expect(vus).toEqual(["Verset 4", "Verset 5", "Verset 4", "Verset 5", "Verset 4", "Verset 5"]);
  expect(Math.min(...temps)).toBeGreaterThanOrEqual(2.3);
  expect(Math.max(...temps)).toBeLessThan(3.8);
  expect(new Set(demandes)).toEqual(new Set(["/audio/badr-turki/r1/082.mp3"]));

  await page.locator("select").first().selectOption("Hudhaify_128kbps");
  panne = true;
  await page.getByRole("button", { name: "Écouter le verset 6", exact: true }).click();
  await expect(page.getByText("L’enregistrement n’a pas pu être lu.")).toBeInViewport();
});

test("nouveaux comptes : débutant sans acquis, puis acquis séparés et départ en cours de sourate", async ({ page }) => {
  const inscrire = async () => {
    await page.goto("/connexion");
    await page.getByRole("button", { name: "Créer un compte" }).click();
    await page.getByLabel("Adresse e-mail").fill(`depart-${crypto.randomUUID()}@example.com`);
    await page.getByLabel("Mot de passe").fill("motdepasse-test");
    await page.getByRole("button", { name: "Créer mon compte" }).click();
    await expect(page.getByRole("heading", { name: "Votre point de départ" })).toBeVisible();
  };

  // Débutant : rien de coché, départ à An-Nas ; aucune trace d'Al-Infitar.
  await inscrire();
  await page.goto("/planning");
  await expect(page).toHaveURL(/demarrage/);
  await page.getByRole("button", { name: "Commencer" }).click();
  await expect(page.getByText("0 / 114")).toBeVisible();
  await expect(page.getByRole("link", { name: "An-Nas (114), versets 1 à 3" }).first()).toBeVisible();
  await expect(page.getByText("Al-Infitar")).toHaveCount(0);
  await page.goto("/demarrage");
  await expect(page).toHaveURL(/localhost:3000\/$/);
  await page.getByRole("link", { name: "Profil" }).click();
  await page.getByRole("button", { name: "Se déconnecter" }).click();
  await expect(page).toHaveURL(/connexion/);

  // Acquis non contigus, sens croissant, sourate commencée jusqu'au verset 10.
  await inscrire();
  await page.getByRole("checkbox", { name: "1. Al-Fatihah", exact: true }).check();
  await page.getByRole("checkbox", { name: "36. Ya-Sin", exact: true }).check();
  await page.getByRole("button", { name: "Juz 30 (78 à 114)" }).click();
  await expect(page.getByText("39 sourates cochées")).toBeVisible();
  await page.locator('select[name="sens"]').selectOption("asc");
  await expect(page.locator('select[name="depart"]')).toHaveValue("2");
  await page.locator('select[name="depart"]').selectOption("18");
  await page.locator('select[name="verset"]').selectOption("11");
  await expect(page.getByText("Les versets 1 à 10 seront comptés")).toBeVisible();
  await page.locator('input[name="nouveaux"]').fill("5");
  await page.getByRole("button", { name: "Commencer" }).click();
  await expect(page.getByText("39 / 114")).toBeVisible();
  await expect(page.getByRole("link", { name: "Al-Kahf (18), versets 11 à 15" }).first()).toBeVisible();

  // Correction dans le profil : seule la sourate décochée part, le début d'Al-Kahf reste.
  await page.getByRole("link", { name: "Profil" }).click();
  await expect(page.getByText("39 sourates cochées")).toBeVisible();
  await page.getByRole("checkbox", { name: "36. Ya-Sin", exact: true }).uncheck();
  await page.getByRole("checkbox", { name: "67. Al-Mulk", exact: true }).check();
  await page.getByRole("button", { name: "Enregistrer les sourates" }).click();
  await expect(page.getByText("Sourates mises à jour.")).toBeVisible();
  await capture(page, "12-profil");
  await sansDebordement(page);
  await page.goto("/sourates/18");
  await expect(page.getByText("10 mémorisés")).toBeVisible();
  await page.goto("/sourates/36");
  await expect(page.getByText("0 mémorisé,")).toBeVisible();
  await page.goto("/sourates/67");
  await expect(page.getByText("30 mémorisés")).toBeVisible();
});

test("sourates déclarées après coup : le programme passe à la première non acquise", async ({ page }) => {
  await page.goto("/connexion");
  await page.getByRole("button", { name: "Créer un compte" }).click();
  await page.getByLabel("Adresse e-mail").fill(`apres-${crypto.randomUUID()}@example.com`);
  await page.getByLabel("Mot de passe").fill("motdepasse-test");
  await page.getByRole("button", { name: "Créer mon compte" }).click();
  // Écran de départ validé sans rien cocher : An-Nas est au programme.
  await page.getByRole("button", { name: "Commencer" }).click();
  await expect(page.getByText("0 / 114")).toBeVisible();
  const hifdh = page.locator("section", { has: page.getByRole("heading", { name: "Nouveau Hifdh" }) });
  await page.goto("/planning");
  await expect(hifdh).toContainText("An-Nas");

  await page.goto("/profil");
  await page.getByRole("button", { name: "Juz 30 (78 à 114)" }).click();
  await page.getByRole("button", { name: "Enregistrer les sourates" }).click();
  await expect(page.getByText("À apprendre maintenant : Al-Mursalat (77).")).toBeVisible();
  await page.goto("/planning");
  await expect(hifdh).toContainText("Al-Mursalat (77), versets 1 à 3");
  await expect(hifdh).not.toContainText("An-Nas");

  // Même chose en marquant la sourate entière dans sa page.
  await page.goto("/sourates/77");
  await page.getByRole("button", { name: "Tout sélectionner" }).click();
  await page.getByLabel("Changer le statut").selectOption("memorise");
  await expect(page.getByText("Versets mis à jour.")).toBeVisible();
  await page.goto("/planning");
  await expect(hifdh).toContainText("Al-Insan (76), versets 1 à 3");
});

function silence(secondes: number): Buffer {
  const n = Math.round(8000 * secondes);
  const b = Buffer.alloc(44 + n, 128);
  b.write("RIFF", 0); b.writeUInt32LE(36 + n, 4); b.write("WAVEfmt ", 8); b.writeUInt32LE(16, 16);
  b.writeUInt16LE(1, 20); b.writeUInt16LE(1, 22); b.writeUInt32LE(8000, 24); b.writeUInt32LE(8000, 28);
  b.writeUInt16LE(1, 32); b.writeUInt16LE(8, 34); b.write("data", 36); b.writeUInt32LE(n, 40);
  return b;
}
