# Suivi Hifdh

Carnet personnel de mémorisation (Hifdh) et de révision (Muraja'a) du Coran. Application web installable sur iPhone et ordinateur : Next.js, TypeScript, Tailwind CSS et Supabase.

## Installation

Il faut [Node.js](https://nodejs.org) 22 ou plus récent et un projet [Supabase](https://supabase.com/dashboard).

### 1. Préparer la base

Dans Supabase, ouvrez **SQL Editor** et exécutez, dans cet ordre, le contenu de :

1. `supabase/migrations/20261225000100_schema.sql`
2. `supabase/migrations/20261225000200_sourates.sql`

Faites-le **avant** de créer votre compte dans l'application : c'est ce script qui prépare le profil et le programme.

### 2. Relier l'application

Copiez `.env.example` sous le nom `.env.local`, puis remplissez les deux valeurs avec l'adresse du projet et la clé **publishable** (Supabase, bouton **Connect** ou **Settings > API Keys**). La clé secrète n'est jamais utilisée.

### 3. Lancer sur le PC

```bash
npm install
npm run dev
```

Ouvrez <http://localhost:3000>, créez votre compte, puis confirmez vos sourates déjà mémorisées dans **Profil**.

L'e-mail de confirmation renvoie vers l'adresse réglée dans Supabase, **Authentication > URL Configuration** : `http://localhost:3000` pour les essais.

## Mise en ligne

1. Déposez le projet dans un dépôt GitHub.
2. Dans [Vercel](https://vercel.com/new), importez ce dépôt et ajoutez les deux variables de `.env.local`.
3. Dans Supabase, **Authentication > URL Configuration**, mettez l'adresse Vercel dans **Site URL** et ajoutez `https://VOTRE-ADRESSE/auth/callback**` aux **Redirect URLs**.
4. Votre compte créé, désactivez les nouvelles inscriptions dans les réglages **Authentication** de Supabase.
5. Sur iPhone, ouvrez l'adresse dans Safari : **Partager > Sur l'écran d'accueil**.

## Règles de l'application

| Situation | Effet |
| --- | --- |
| Nouveau Hifdh enregistré | Révisions à J+1, J+2, J+4, J+7, J+15 et J+30 |
| Révision « bon » ou « moyen » | L'échéance est close, les suivantes restent |
| Évaluation « à retravailler » | Les révisions restantes sont annulées, un cycle repart à J+1, et aucun nouveau verset n'est proposé tant que le passage n'est pas repris |
| Étape du programme | Validée à partir de « moyen », ou de « bon » selon le profil |
| Sourates déjà acquises | Révisées à tour de rôle, la plus ancienne d'abord |
| Séance supprimée | Ses effets sur les versets, les révisions et le programme sont annulés |

« Mémorisé » et « maîtrise validée » sont deux informations séparées. La seconde est toujours déclarée à la main. L'application n'évalue pas le Tajwid.

Une connexion Internet est nécessaire : hors ligne, l'application affiche une page d'attente.

## Nouveaux comptes

À la première connexion, l'écran « Votre point de départ » demande les sourates déjà mémorisées, le sens, la première sourate à apprendre et le rythme. Il remplace le programme créé avec le compte. Un compte déjà confirmé ne le voit jamais. Si les inscriptions sont fermées, créez le compte dans Supabase : Authentication > Users > Add user, avec « Auto Confirm User ».

## Texte coranique

Les fichiers de `src/data/quran/` ne doivent jamais être modifiés à la main. `npm run coran:construire` les recrée :

- texte Hafs de [QuranEnc](https://quranenc.com), par le paquet `quran-json` 3.1.2 ;
- comparaison, lettres et signes compris, avec une copie publiée du texte Hafs v13 du Complexe du Roi Fahd ([fawazahmed0/quran-api](https://github.com/fawazahmed0/quran-api)) ;
- comparaison des lettres avec le texte QUL de Tarteel (paquet `quran-validator`) ;
- arrêt à la moindre différence, en dehors des espaces et des signes d'allongement graphique.

Une correction : en 52:37, le petit sin est placé sous le sad, comme dans la version 3.0 du Complexe du Roi Fahd (2026), chez Tanzil et dans le Mushaf imprimé.

Autre transformation : trois signes de tanwin passent d'un codage propre à une police à leur équivalent Unicode officiel. Les tests vérifient l'empreinte SHA-256 des 114 fichiers.

Les versets s'affichent avec la police Hafs du Complexe du Roi Fahd (`src/fonts`, version 3.0, fichier d'origine), dont la licence permet l'usage et la distribution gratuits, sans modification ni vente. L'écriture Amiri reste disponible dans la page d'une sourate.

## Couleurs de Tajwid

`src/data/tajwid/` contient des positions dans le texte vérifié, jamais de lettres. `npx tsx scripts/construire-tajwid.ts` les recrée à partir de deux publications sous licence CC BY 4.0, et ne garde une couleur que si les deux s'accordent :

- [Quranpedia, `@quran.ws/tajweed-schemes` 0.3.0](https://github.com/quran-ws/quran-tajweed), légende du Mushaf de Tajwid de Dar al-Maarifa (Damas), que ses auteurs ont comparée à 13 pages de l'édition imprimée ;
- [`cpfair/quran-tajweed`](https://github.com/cpfair/quran-tajweed), positions dans le texte Tanzil.

Modifications : teintes foncées pour l'écran, une seule couleur par lettre avec ses signes, tafkhim du ra et idgham sans ghunnah du tanwin non repris. Le navigateur peint les couleurs avec l'API CSS Custom Highlight (iOS 17.2 et plus) ; sans elle, le texte reste noir.

## Récitations

Les enregistrements sont lus en ligne depuis [EveryAyah](https://everyayah.com), un fichier par verset, et [MP3Quran](https://mp3quran.net/ar/api), un fichier par sourate avec l'heure de chaque verset. La liste des récitateurs est dans `src/lib/recitation.ts`. Aucun fichier audio n'est copié dans le projet.

## Tests

```bash
npm test             # règles et texte coranique
npm run typecheck
npm run lint
```

Les tests de la base (`tests/integration`) et du parcours (`tests/e2e`) demandent Docker et `npx supabase start`. Renseignez `SUPABASE_TEST_URL`, `SUPABASE_TEST_PUBLISHABLE_KEY` et `SUPABASE_TEST_SECRET_KEY` avec les valeurs **locales** affichées, jamais celles du projet en ligne. Pour le parcours, reliez aussi `.env.local` à la base locale, puis lancez `npm run build` et `npm run test:e2e`.

## Organisation

```
src/app          pages, actions serveur, export CSV
src/components   éléments d'interface
src/lib          planning, statistiques, accès aux données
src/data         sourates, texte coranique vérifié, repères de Tajwid
supabase         schéma, sécurité et règles de révision
```
