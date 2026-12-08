# SELEX GÉNÉRAL TRADING — Application de gestion

Application web de gestion complète pour **SELEX GÉNÉRAL TRADING** (commerce général, import-export et automobile — Kinshasa, RDC).

Stack : **Hono + Cloudflare Pages + Cloudflare D1**, authentification **Firebase Authentication** (e-mail / mot de passe).

---

## Connexion

L'application est entièrement protégée : aucune donnée n'est lisible sans compte.

| Élément | Valeur |
|---|---|
| URL de connexion | `/index.html` — l'écran de connexion s'affiche automatiquement |
| Fournisseur | Firebase Authentication, projet `sgt-app-5bc86` |
| Compte administrateur | `sgt@gmail.com` (mot de passe communiqué séparément) |

- Le mot de passe est vérifié **par Firebase** : il ne transite jamais par nos serveurs et n'est jamais stocké dans le code.
- « Mot de passe oublié ? » envoie un e-mail de réinitialisation Firebase.
- La session persiste après fermeture du navigateur (`localStorage` Firebase) ; elle expire au bout d'une heure côté jeton, avec renouvellement automatique tant que l'utilisateur est actif.
- Le bouton de déconnexion se trouve en bas de la barre latérale (bloc utilisateur, icône de sortie).

### Rôles

| Rôle | Droits |
|---|---|
| `admin` | Tout : lecture, écriture, gestion des utilisateurs |
| `gestionnaire` | Lecture et écriture des données, pas d'administration des comptes |
| `lecteur` | Lecture seule (les écritures sont refusées par l'API) |

Le **premier compte à se connecter** devient automatiquement administrateur. Les comptes suivants doivent figurer dans la variable `ADMIN_EMAILS` (ou être ajoutés en base) pour être acceptés.

---

## Architecture

```
public/                 Application (pages HTML + JS, servies statiquement)
  index.html …          Tableau de bord, factures, clients, commandes…
  js/auth.js            Écran de connexion, garde de session, jeton d'API
  js/core.js            Noyau : utilitaires, accès aux données, shell, navigation
  js/docs.js            Calculs métier, rendu des documents, export PDF
  js/*.js               Un module par domaine (clients, factures, véhicules…)
  css/style.css         Design system navy / or + écran de connexion
src/
  index.tsx             API Hono : session, utilisateurs, tables
  auth.ts               Vérification des ID tokens Firebase (JWKS Google)
  donnees.ts            Couche données D1 (lecture, écriture, tri, recherche)
  schema.ts             Création idempotente du schéma au démarrage
migrations/0001_initial.sql
```

### Flux d'authentification

1. Le navigateur se connecte à Firebase Auth et obtient un **ID token** (JWT signé par Google).
2. Chaque appel d'API envoie ce jeton : `Authorization: Bearer <idToken>`.
3. Le Worker vérifie la **signature RS256** avec les clés publiques de Google (`securetoken@system.gserviceaccount.com`), puis contrôle `aud`, `iss`, `exp`.
4. Le compte est rechargé en base : un compte désactivé perd l'accès **immédiatement**, même si son jeton Firebase est encore valide.

Le compte de service Firebase **n'est pas nécessaire** et ne doit jamais être déployé : le Worker n'a besoin que des clés publiques.

---

## API

| Méthode | Route | Rôle |
|---|---|---|
| `GET` | `/api/sante` | État du service (public) |
| `POST` | `/api/session` | Ouvre la session applicative, crée le 1er admin |
| `GET` | `/api/session` | Profil courant |
| `POST` | `/api/deconnexion` | Journalise la déconnexion |
| `GET` | `/api/utilisateurs` | Liste des comptes (admin) |
| `PATCH` | `/api/utilisateurs/:uid` | Rôle / activation / nom (admin) |
| `GET` | `/api/tables/:table` | Liste paginée (`page`, `limit`, `search`, `sort`) |
| `GET` | `/api/tables/:table/:id` | Un enregistrement |
| `POST` | `/api/tables/:table` | Création (gestionnaire, admin) |
| `PUT` | `/api/tables/:table/:id` | Mise à jour (gestionnaire, admin) |
| `DELETE` | `/api/tables/:table/:id` | Suppression (gestionnaire, admin) |

Tables autorisées : `clients`, `factures`, `paiements`, `commandes`, `livraisons`, `vehicules`, `conteneurs`, `transactions`, `parametres`.

Les anciens appels `tables/...` sont redirigés en 307 vers `/api/tables/...`.

---

## Données (Cloudflare D1)

| Table | Contenu |
|---|---|
| `records` | Tous les documents métier (`table_name`, `id`, `data` JSON) |
| `utilisateurs` | Comptes autorisés : `uid` Firebase, e-mail, nom, rôle, actif |
| `journal_connexions` | Connexions et refus, pour la traçabilité |

```bash
npm run db:migrate:local     # applique les migrations en local
npm run dev:local            # build + serveur local avec D1
npm run db:console:local     # console SQL locale
```

---

## Fonctionnalités métier (inchangées)

- **Factures** : proforma → acompte → finale, lignes en JSON, montant en lettres, export PDF et impression
- **Facturation automatique** : chaque paiement encaissé sur un dossier véhicule produit sa facture, présentée immédiatement comme le bon de commande. Dossier encore dû → facture d'acompte (`AC-AAAA-NNN`) ; dossier soldé → facture finale (`FF-AAAA-NNN`, une seule par dossier). Les paiements encaissés avant cette fonctionnalité reçoivent leur facture manquante à la première ouverture du dossier, datée du jour du versement, sans jamais créer de doublon.
- **Clients** : répertoire, historique des documents, encaissements
- **Commandes / Livraisons** : bons de commande et de livraison
- **Automobile** : dossiers d'importation (67 marques, 41 modèles Toyota…, cascade marque → modèle), cotations, bons de commande véhicule
- **Gestion des visas** (`visas.html`) : dossiers de demande de visa par destination — **Dubaï, Chine, Turquie, RSA, Europe, Canada, Autres** — avec fiche demandeur complète (identité, passeport, coordonnées téléphone/WhatsApp/e-mail/adresse), voyage, pièces du dossier et **comptabilité du dossier** (frais consulaires + frais de service SELEX + frais annexes, encaissements, reste à payer). Statuts : **Nouvelle demande → En attente → Obtenu / Refusé**. Un **rapport de demande** (`VIS-AAAA-NNN`) et une **facture des frais** (`VIS-F-AAAA-NNN`) s'impriment, s'enregistrent en PDF et partagent par WhatsApp/e-mail. Onglets de filtrage par destination, export CSV.
- **Actes de vente** (`actes.html`) : génération des actes de cession des véhicules **vendus par SELEX GÉNÉRAL TRADING** (`AV-AAAA-NNN`). Le dossier automobile livré fournit l'acheteur, le véhicule et le prix ; l'acte reprend châssis, immatriculation, kilométrage, carte grise, pièce d'identité de l'acheteur et les montants (prix, réglé, reste). Un véhicule livré sans acte est signalé dans la liste pour régularisation.
- **Conteneurs** : suivi des expéditions
- **Comptabilité** : journal de caisse, moyens de règlement (banques et microfinances RDC)
- **Finances SGT** (`finances.html`) : comptes internes et bancaires — **Compte Épargne SGT** par défaut, ou compte courant/caisse rattaché à **une banque ou microfinance de la liste** (EQUITY, RAWBANK, TMB…, avec champ libre si l'établissement est absent), n° de compte, titulaire et **solde initial**. **Dépôts** et **retraits** saisis dans l'application, avec **motif** (versement, virement, encaissement client, vente marchandises, vente véhicule, vente journalière, commission Dubaï, commission Chine, autres commissions, remboursement, apport ; côté retrait : espèces, virement émis, paiement fournisseur, frais bancaires, salaires…), libellé, mode, référence et bénéficiaire/provenance. Le tableau affiche **débit, crédit et solde cumulé ligne par ligne**, avec le solde actuel du compte et le solde total SGT. Le **relevé de compte** s'imprime, s'enregistre en PDF, se partage (WhatsApp / e-mail) et s'exporte en **CSV** : solde de départ, totaux débit/crédit, solde actuel en lettres, mention et signatures.
- **Logos des banques** : chaque banque et microfinance du référentiel possède son **logo** (fichier SVG vectoriel dans `public/images/banques/`, aux couleurs et à la marque graphique de l'établissement). Il s'affiche dans le **journal de caisse** (colonne Mode), dans le formulaire d'opération, sur la page **Finances SGT** (filtre de compte, carte du compte, pied du KPI) et sur le **relevé de compte** imprimé. La fiche d'un compte utilise une **grille d'écussons cliquables** au lieu d'une liste déroulante.
- **Création d'une banque avec logo automatique** : dans la grille de choix, le bouton « **Nouvelle banque** » ouvre un mini-formulaire (nom, sigle, type, couleur, mention). Le logo est dessiné **en direct** pendant la frappe, puis la banque est enregistrée dans la table `banques` avec son logo et apparaît **immédiatement partout**, sans redéploiement (elle survit au rechargement). Les 31 fichiers livrés sont générés par `node scripts/generer-logos-banques.mjs` ; pour utiliser un logo officiel fourni par la direction, il suffit d'écraser le SVG correspondant dans `public/images/banques/` ou de renseigner son chemin dans le champ `logo` de la banque (`public/js/core.js`, tableau `BANQUES`).
- **Ressources humaines** (`ressources-humaines.html`) : **fiches collaborateurs enregistrées dans l'application** (identité, matricule, fonction, service, date d'embauche, contrat, rémunération, congés, solde). Les trois documents se **pré-remplissent depuis la fiche** : **contrat de travail** (`CT-AAAA-NNN`, 9 articles), **attestation de service** (`AS-AAAA-NNN`) et **attestation de congé** (`AC-AAAA-NNN`, durée et date de reprise calculées) — il ne reste à saisir que ce qui est propre au document (fin de service, dates du congé). Chaque document émis est **archivé** dans l'onglet « Documents générés » et **réimprimable à l'identique**. Un champ non renseigné s'imprime en pointillés.
- **Paramètres** : identité de l'entreprise, adresses imprimées par type de document, et **zone dangereuse** pour vider toutes les données métier d'un seul clic (admin uniquement, confirmation à recopier, paramètres de l'entreprise et comptes utilisateurs conservés)
- **Saisie assistée** : indicatifs téléphoniques (113 pays, RDC en tête), catalogues de marques et couleurs
- **Mode démonstration** : `?demo=1` ajoute un jeu de données fictif en mémoire (aucun enregistrement)

---

## Commandes

```bash
npm install
npm run build            # build Cloudflare Pages → dist/
npm run dev:local        # serveur local (D1 simulée)
npm run typecheck        # vérification TypeScript
```

Le serveur local doit être lancé via PM2 (`ecosystem.config.cjs`) sur le port 3000.

---

## Sécurité — points traités lors de la revue

| Point | État |
|---|---|
| Aucune authentification | ❌ → ✅ Écran de connexion Firebase, toutes les pages gardées |
| Données lisibles/modifiables par n'importe qui | ❌ → ✅ API protégée par jeton vérifié + rôles |
| Clé privée Firebase Admin dans le dépôt | ⚠️ → ✅ Supprimée du dépôt, `.gitignore` renforcé, **à révoquer côté Google** |
| Identifiants en clair dans le code | ⚠️ → ✅ Aucun mot de passe dans le code ; fournis via Firebase |
| Stockage absent du dépôt (`tables/*` sans backend) | ❌ → ✅ Backend Hono + D1 fourni |
| `innerHTML` avec données utilisateur | ⚠️ Partiellement échappé (`U.esc`) — à auditer au cas par cas |

**À faire côté Firebase / Google (hors code) :**
1. Révoquer la clé du compte de service `b975b7e808…` (elle a circulé dans le chat) : Google Cloud Console → IAM → Comptes de service → clés.
2. Vérifier que la connexion « E-mail/Mot de passe » est activée (elle l'est).
3. Optionnel : restreindre la clé API web aux domaines autorisés.

---

## Reste à faire

1. Écran d'administration des utilisateurs dans l'interface (l'API `PATCH /api/utilisateurs/:uid` existe déjà).
2. Envoi automatique du PDF par e-mail (service tiers requis).
3. Sauvegarde/export complet des tables en JSON pour l'archivage comptable.
4. Audit systématique des `innerHTML` restants.

---

## Déploiement

| Élément | Valeur |
|---|---|
| **URL publique** | https://sgt-app.pages.dev |
| **Projet Pages** | `sgt-app` (branche `main`) |
| **Base D1** | `sgt` — `1bc44a4e-a68c-40a0-a6d0-89f03aa2577b` |
| **Compte Cloudflare** | Alexissesebe70@gmail.com's Account |
| **Statut** | ✅ En ligne et vérifié |

### Ce qui a été vérifié en production

- `/` → 200, écran de connexion affiché
- `/api/sante` → 200
- `/api/tables/clients` sans jeton → **401** (correctement protégé)
- Connexion Firebase `sgt@gmail.com` → `/api/session` → compte **admin** créé dans la base `sgt`
- Écriture puis suppression d'un client de test via l'API → confirmées en base
- Aucune clé privée servie par le site (`BEGIN PRIVATE KEY` absent des fichiers publics)
- Domaine `sgt-app.pages.dev` ajouté aux **domaines autorisés Firebase**

### Redéployer

```bash
npm run build
npx wrangler pages deploy dist --project-name sgt-app --branch main
npx wrangler d1 migrations apply sgt --remote     # si nouvelles migrations
```

### Domaine personnalisé (optionnel)

```bash
npx wrangler pages domain add sgt-votre-domaine.com --project-name sgt-app
```

Puis ajouter ce domaine dans Firebase → Authentication → Settings → Authorized domains,
sinon la connexion échouera avec `auth/unauthorized-domain`.

**Dernière mise à jour** : 5 décembre 2026
