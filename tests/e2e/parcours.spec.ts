import { readFileSync } from "node:fs";
import { expect, test, type Page } from "@playwright/test";
import { ajouterJours, aujourdhui } from "../../src/lib/dates";

/** Demande une base Supabase locale (npx supabase start) et l'application construite. */
const J = aujourdhui("Europe/Paris");
const capture = async (page: Page, nom: string) => {
  if (process.env.CAPTURES) await page.screenshot({ path: `${process.env.CAPTURES}/${nom}.png` });
};
const sansDebordement = async (page: Page) =>
  expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);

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

  // Confirmation des sourates 114 à 83.
  await page.getByRole("link", { name: "Vérifier et confirmer" }).click();
  await expect(page.locator('select[name="a"]')).toHaveValue("114");
  await expect(page.getByLabel("Jusqu’à")).toHaveValue("83");
  await page.getByRole("button", { name: "Confirmer" }).click();
  await expect(page.getByText("Sourates mémorisées confirmées.")).toBeVisible();
  await capture(page, "02-profil");
  await sansDebordement(page);

  await page.getByRole("link", { name: "Accueil" }).click();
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
