# Toc en ligne

- `docs/` : le jeu, à héberger tel quel (aucune compilation)
- `supabase/` : la base et l'arbitre des parties
- `supabase/a-coller/` : les deux fichiers à coller si tu passes par le site de Supabase

Le projet Supabase « Jeu-Toc » est déjà installé (base et fonction `toc`). Les étapes ci-dessous servent à le refaire ailleurs.

## Mise en route depuis le site de Supabase

1. **Base** : ouvre *SQL Editor*, colle `supabase/a-coller/base.sql`, lance.
2. **Arbitre** : ouvre *Edge Functions*, crée une fonction nommée exactement `toc` avec l'éditeur en ligne, remplace tout par `supabase/a-coller/fonction-toc.js`, déploie. Dans ses réglages, **désactive la vérification du JWT** (« Verify JWT ») : la fonction contrôle elle-même le jeton de chaque joueur.
3. **Clés** : dans *Project Settings > API Keys*, copie l'adresse du projet et la clé `publishable` dans `docs/config.js`. Cette clé est publique par nature. La clé secrète, elle, ne va nulle part dans `docs/`.
4. **Hébergement** : dans GitHub, *Settings > Pages*, source « Deploy from a branch », branche `main`, dossier `/docs`. Chaque envoi sur `main` met le jeu à jour.

## Ou en ligne de commande

```
npx supabase login
npx supabase link --project-ref TON_PROJET
npx supabase db push
npx supabase functions deploy toc --no-verify-jwt
```

Puis les étapes 3 et 4.

## Modes

`MODES` (`docs/regles.js`) : Classique, Toc fou, Tout s'effondre (`chute` : pions perdus, trous qui tombent à chaque main, réglages dans `CHUTE`) et Tous ensemble (`ensemble` : coups préparés en secret puis joués par ordre de carte). Chaque mode a son classement.

## Réglages, robots et soirée

- Règles réglables : `OPTIONS` dans `docs/regles.js`. Le premier choix de chaque option est la règle de la maison ; l'état de la partie ne garde que ce qui change (`e.regles`), lu par `opt(e, id)` et `carte(e, rang)`.
- Robots : `NIVEAUX`, et `choisir` / `reflechir` dans `docs/moteur.js`. Ils ne regardent jamais la main des autres.
- Soirée : `docs/soiree.js`, partagé avec le serveur. Le mode « Au hasard » est tiré avant chaque partie.
- Fiche des cartes : textes dans `docs/cartes.js`, adaptés aux règles et au mode.

## Toc fou

Mode facultatif : événements, trous piégés et vengeance. Textes et réglages dans `FOU` (`docs/regles.js`), règles dans `docs/moteur.js`, dessins et noms par biome dans `docs/fou.js`.

## Tailles d'écran

Le téléphone utilise les styles de `docs/index.html`. `docs/grand.css` ajoute deux mises en page : ordi, tablette ou téléphone couché (plateau à gauche, panneau à droite) et tablette debout (tout en plus grand). Les conditions du premier cas sont répétées dans `docs/ecran.js` : change les deux ensemble.

## Vérifier

La page `verifier.html` du site joue une partie complète en équipe sur le vrai serveur et dit ce qui ne va pas. Avec `?groupe`, elle vérifie aussi les scores entre amis (elle crée un groupe « Vérification »).

Ouvre le site sur deux téléphones, choisis **En ligne**, crée une partie sur l'un et rejoins-la avec le code sur l'autre.

- *Pas de connexion* : adresse ou clé incorrecte dans `config.js`, ou fonction qui ne s'appelle pas `toc`.
- *Le serveur a eu un problème* : l'étape 1 manque ; le détail est dans les journaux de la fonction.
- Les coups des autres arrivent avec quelques secondes de retard : dans *Realtime > Settings*, autorise l'accès public aux canaux. Le jeu marche sans, car il vérifie aussi de lui-même.

## Changer les règles

Modifie `docs/regles.js`, puis :

```
npm install
npm test
npm run serveur
```

À chaque mise en ligne, augmente `EDITION` dans `docs/version.js` : c'est le numéro de l'accueil, et c'est ce qui fait apparaître le bouton « Mettre à jour » sur les téléphones en retard. Son premier chiffre est `VERSION`.

Quand les règles changent, augmente aussi `VERSION` dans `docs/regles.js` : les téléphones encore ouverts sur les anciennes règles se rechargent seuls. Puis redéploie la fonction et envoie le site : les deux doivent toujours avoir les mêmes règles. Les parties en cours peuvent être perdues si le nombre de trous change.

## Comment c'est protégé

- La table n'est accessible à aucun joueur ; seule la fonction la lit, avec la clé secrète que Supabase lui fournit.
- Chacun reçoit sa main, et seulement le nombre de cartes des autres.
- Le serveur mélange, distribue et revalide chaque coup.
- Chaque place est liée à un jeton gardé sur le téléphone. Vider les données du navigateur fait perdre sa place.
- Les parties sans activité depuis 14 jours sont effacées à la création d'une nouvelle partie.
