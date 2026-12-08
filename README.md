# TWIST Card — version 2 (aperçu)

Nouvelle version de l'app client TWIST (app.twistcard.ca), refaite de zéro avec un design moderne.
Mêmes fonctionnalités que l'app actuelle, **avec des données de démonstration** (aucune connexion au système réel).

## Ce qu'il y a dedans

- Connexion (rester connecté 30 jours, aide), FR / EN, mode clair / sombre / auto
- Accueil : carte 3D, anneau de crédit disponible, actions rapides, marchands, récompenses
- Ma carte : infos, taux promo, crédit disponible (bulle 72 h), numéro masqué déverrouillable
- TWIST CODE : vérification SMS (démo), code affiché 60 s puis masqué, bouton Copier
- Récompenses : étapes d'activation, 6 avantages
- Marchands : recherche, filtres par catégorie et « paiement TWIST accepté », fiche détaillée
- Boutiques Twist Ecom (Taiga Gym, Minou Maison, Bureau Brio, Gramme, Cabriole, Galerie & Jardin) listées avec les marchands, avec lien vers chaque boutique
- Avance de fonds : explications, estimateur d'intérêts, étapes, appel
- Transfert de solde : explications, liste de préparation, appel
- Documents et relevés (lien Neocapital), Aide et contact
- Profil (lecture seule + langue), Sécurité (mot de passe, double authentification), Appareils
- Recherche globale Ctrl+K, notifications, navigation mobile en bas d'écran

## Lancer sur ton ordi (PowerShell)

```powershell
cd C:\Users\info\Documents\GitHub\twistcard-v2
npm install
npm run dev
```

L'app s'ouvre sur http://localhost:3100. N'importe quel courriel et mot de passe fonctionnent (démo).

## Ouvrir les boutiques Twist Ecom depuis l'app

Les liens des boutiques pointent vers http://<boutique>.localhost:3000. Lance d'abord le serveur des boutiques :

```powershell
cd C:\Users\info\Documents\GitHub\twist-commerce
.\start.bat
```

Quand les boutiques seront en ligne, crée un fichier `.env` dans twistcard-v2 avec `VITE_SHOPS_HOST=ton-domaine.com` et relance `npm run dev`.

## Construire la version de production

```powershell
cd C:\Users\info\Documents\GitHub\twistcard-v2
npm install
npm run build
npm run preview
```

Le site statique est dans le dossier `dist`.

## Stack

Vite 8, React 19, TypeScript, Tailwind CSS 4, Framer Motion, Lucide.
Les données démo sont dans `src/data.ts` : c'est là que l'API TWIST réelle se branchera.

## Aperçu privé sur Render (twist-secure-api)

- Build : `npm ci --include=dev && npm run build`
- Start : `npm start` (lance `server.mjs`, qui sert `dist/` derrière un mot de passe)
- Variables : `PREVIEW_PASSWORD` (obligatoire, 12 caractères min.), `PREVIEW_USER` (défaut `twist`)
- `/healthz` reste ouvert pour la vérification de Render ; tout le reste demande le mot de passe.

## Mode réel (API)

Quand `DATABASE_URL` et `STATUS_GET_KEY` sont définis, `server.mjs` active `/api/*` (fichier `api.mjs`) :

- Connexion par cellulaire + code SMS (via le serveur OTP existant), session de 30 jours en cookie.
- Fiche client et carte copiées dans Postgres depuis le twist-status-server, **en lecture seule**, rafraîchies toutes les 5 minutes.
- TWIST CODE : nouveau SMS, puis les 4 chiffres du milieu pendant 60 s.
- Variables optionnelles : `ALLOWED_PHONES` (numéros à 10 chiffres autorisés, séparés par des virgules), `STATUS_URL`, `OTP_URL`.
- Sans ces variables (ou dans l'aperçu Claude), l'app reste en mode démo.
