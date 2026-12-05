# SELEX GÉNÉRAL TRADING — Application de gestion

Application web de gestion complète pour **SELEX GÉNÉRAL TRADING** (commerce général, import-export et automobile — Kinshasa, RDC).

## Saisie assistée (sélecteurs)

### Véhicules — sélection en cascade
Dans le dossier automobile, quatre listes déroulantes remplacent la saisie libre :

| Champ | Contenu |
|---|---|
| **Marque** | 67 marques, présentées en deux groupes : **« Marques les plus demandées »** puis **« Autres marques »** (voir ci-dessous) |
| **Modèle** | Se remplit automatiquement selon la marque choisie (ex. Toyota → 41 modèles : Corolla, RAV4, Hilux, Land Cruiser Prado…) |
| **Année** | De l'année prochaine à 1990, triée du plus récent |
| **Couleur** | 32 teintes (Blanc nacré, Gris graphite, Bleu marine, Bordeaux…) |

#### Ordre des marques — priorités en tête

Les marques que vous traitez le plus souvent apparaissent **en premier**, dans cet ordre exact :

| # | Marque |
|---|---|
| 1 | Toyota |
| 2 | Nissan |
| 3 | Mercedes-Benz |
| 4 | Hyundai |
| 5 | Kia |
| 6 | Jetour |
| 7 | Suzuki |
| 8 | Haval |
| 9 | Landwind |
| 10 | Jeep |
| 11 | Ford |
| 12 | BYD |

Elles forment le groupe **« Marques les plus demandées »**. Toutes les autres marques suivent, **classées alphabétiquement**, dans le groupe **« Autres marques »** (Alfa Romeo, Audi, BMW, Changan, Chery, Chevrolet, Chrysler, Citroën, Dacia, Daihatsu, Dodge, Dongfeng, DS, FAW, Fiat, Foton, Geely, Genesis, GMC, Great Wall, Honda, Hongqi, Isuzu, JAC, Jaguar, Land Rover, Leapmotor, Lexus, Lifan, Mahindra, Maxus, Mazda, MG, Mini, Mitsubishi, Nio, Omoda, Opel, Peugeot, Porsche, Ram, Renault, Seat, Shacman, Sinotruk Howo, Skoda, Smart, Subaru, Tata, Tesla, Volvo, Volkswagen, Xpeng…).

L'ordre est défini une seule fois, dans `PRIORITY_BRANDS` (`js/catalog.js`) : pour changer une priorité, il suffit de modifier cette liste. Une marque déjà enregistrée hors catalogue reste toujours relue et éditable (rien n'est perdu).

Changer de marque recharge la liste des modèles. L'option **« ✎ Autre modèle (saisir) »** permet de saisir un modèle absent du catalogue : les dossiers existants avec une valeur libre restent donc parfaitement éditables et rien n'est perdu.

### Téléphone — indicatif pays
Tous les champs téléphone (clients, factures, dossiers véhicules) sont un **contrôle combiné** : liste des indicatifs + numéro. **113 pays**, classés par groupes :

1. **RD Congo (+243)** en tête par défaut
2. Afrique centrale (Congo-Brazzaville, Cameroun, Gabon, RCA, Tchad, Guinée équatoriale, São Tomé)
3. Reste de l'Afrique (Rwanda, Burundi, Ouganda, Tanzanie, Zambie, Angola, Afrique du Sud, Maroc, Égypte…)
4. Amérique du Nord (États-Unis / Canada +1) et Amérique latine (Brésil, Mexique…)
5. **Europe — espace Schengen** (France, Belgique, Pays-Bas, Luxembourg, Allemagne, Suisse, Italie, Espagne, Portugal, Autriche, Grèce, Irlande, Scandinavie, Pologne, Tchéquie, Croatie, Malte, Chypre, Bulgarie, Roumanie…)
6. Europe hors Schengen (Royaume-Uni, Turquie, Russie, Ukraine, Serbie…)
7. Asie & Moyen-Orient (Dubaï +971, Chine, Japon, Corée, Inde, Arabie saoudite…)
8. Océanie

Les numéros existants sont décodés automatiquement : `+243 836 698 982` réaffiche l'indicatif `+243` et le numéro dans le bon champ. À l'enregistrement, le numéro est stocké sous la forme normalisée `+indicatif numéro` (ex. `+243 836698982`).

## Informations de l'entreprise (pré-remplies dans tous les documents)

| Champ | Valeur |
|---|---|
| Dénomination | SELEX GÉNÉRAL TRADING |
| RCCM | KNM/RCCM/ 23-A - 02183 |
| ID. NAT. | 01-G4701-N33298G |
| N° IMPÔT | A2400628K |
| Adresse 1 | 33 Bis, Av. Ubangi, Q/ Salongo — Lemba |
| Adresse 2 | Gombe / Rond-point Forescom, Av. de la Paix, Immeuble SEDEC, Shop 4 — Kinshasa |
| Téléphone | +243 836 698 982 |
| E-mail | SelexgeneralTrading@gamail.com · alexissesebe70@gmail.com |

Ces valeurs sont modifiables dans **Paramètres** ; elles alimentent l'en-tête et le pied de tous les documents générés.

### Adresses imprimées — gérées depuis l'administration

Les adresses ne sont plus deux champs fixes : **Paramètres › Adresses imprimées sur les documents** gère une liste d'adresses réelles (siège, bureau, dépôt…).

| Élément | Comportement |
|---|---|
| **Libellé** | Nom du lieu (« Siège social », « Bureau Gombe », « Dépôt Kingabwa ») |
| **Adresse** | Deux lignes (la seconde est facultative) |
| **Téléphone / e-mail** | Coordonnées propres à ce lieu ; à défaut, celles de l'entreprise |
| **Principale** | Une seule par entreprise. Elle ouvre l'en-tête et occupe le pied de page |
| **Documents visés** | Cases à cocher : Factures · Cotations · BC véhicule · Bons de livraison · BC marchandises · Journal — ou **Tous les documents** |
| **Complément d'en-tête** | Les adresses non principales visées par le document s'affichent en une ligne discrète sous l'adresse principale |
| **Ville — pays** | Champ unique imprimé à droite de l'en-tête (au lieu de « KINSHASA — RDC » codé en dur) |
| **Aperçu** | L'en-tête se met à jour en direct pendant la saisie |

Points importants :

- **Décocher « Tous les documents »** active les cases individuelles : l'adresse ne s'imprime alors que sur les types cochés. Une adresse sans aucun document coché est **refusée à l'enregistrement** (message explicite), pour éviter une adresse qui ne s'imprime nulle part.
- Si aucune adresse ne vise un type de document, **la principale est utilisée** : un document ne sort jamais sans adresse.
- Les anciens champs `adresse1` / `adresse2` restent alimentés à partir de l'adresse principale (**miroir de compatibilité**) : aucun code historique n'est cassé et les données existantes sont reprises automatiquement à la première ouverture.
- Stockage : table `parametres`, champ `adresses` (tableau) + `ville_pays`. Schéma : 19 champs.

**Vérifications effectuées** (navigateur, base simulée, aucune donnée réelle touchée) :

- 3 adresses créées dont une restreinte aux bons de livraison → enregistrement : `documents = ["livraison"]`.
- Document facture : contient le siège, **exclut** le dépôt ; document bon de livraison : **mentionne** le dépôt.
- Étape « Facture acompte » cliquable avec 2 acomptes → liste de choix → `FACTURE D'ACOMPTE AC-2026-009` avec Imprimer / PDF / WhatsApp / E-mail.
- Étape « Facture finale » → `FACTURE FINALE FF-2026-001` avec les quatre actions.
- Liste « Documents du dossier » → curseur `pointer`, ouverture correcte de la facture.
- Aucune erreur JavaScript.

## Pages et points d'entrée

| Fichier | Module | Contenu |
|---|---|---|
| `index.html` | Tableau de bord | Solde de caisse, encaissements du mois, créances, dossiers véhicules, graphiques (Chart.js), activité récente |
| `factures.html` | Factures | Proforma · Acompte · Finale, encaissements, PDF, WhatsApp, e-mail, dérivation de documents |
| `clients.html` | Clients | Répertoire, fiche client, historique documents/paiements, soldes |
| `commandes.html` | Commandes | Bons de commande marchandises, génération de facture ou de bon de livraison |
| `livraisons.html` | Bons de livraison | Remise de marchandises, PDF + partage, mise à jour du statut de commande |
| `vehicules.html` | Automobile | Bons de commande véhicules (Dubaï, Chine, Canada, Japon, Europe) : prix + fret Kinshasa + douane, TVA optionnelle, avances, soldes |
| `conteneurs.html` | Conteneurs | **Gestion & suivi des conteneurs** : provenance, numéro, armateur, type, prix, ports d'embarquement/débarquement, B/L, transitaire, douane et étapes d'acheminement |
| `comptabilite.html` | Comptabilité | Entrées / sorties, **solde général après chaque opération**, solde actuel, journal filtrable, graphiques, export CSV |
| `parametres.html` | Paramètres | Identité de l'entreprise, **adresses imprimées par type de document**, ville/pays d'en-tête, devise, TVA, conditions de règlement, coordonnées bancaires |

Paramètre d'URL utile : `factures.html?new=1` ouvre directement le formulaire de nouvelle facture ; `vehicules.html?id=<id>` ouvre un dossier ; `conteneurs.html?id=<id>` ouvre le suivi d'un conteneur ; `livraisons.html?from=<idFacture>` ou `?fromCmd=<idCommande>` pré-remplit un bon de livraison.

## Chaîne documentaire (cœur du besoin métier)

```
Cotation ──► Bon de commande ──► Facture acompte ──► Facture finale ──► Bon de livraison
   │              │                    │                  │                   │
 export PDF   export PDF          export PDF         export PDF          export PDF
 + WhatsApp   + WhatsApp          + WhatsApp         + WhatsApp          + WhatsApp
 + e-mail     + e-mail            + e-mail           + e-mail            + e-mail
```

### Export PDF — enregistrer ou partager (tous les documents)

**Tout document généré par l'application sort en PDF**, avec les mêmes actions, sans exception : factures (proforma, acompte, finale), cotations, bons de commande véhicule et marchandises, bons de livraison, fiches conteneurs et journal comptable.

Chaque aperçu affiche systématiquement :

| Bouton | Effet |
|---|---|
| **Imprimer** | Ouvre le document en A4 dans une fenêtre d'impression |
| **Enregistrer le PDF** | Télécharge le fichier PDF sur l'appareil (dossier Téléchargements) |
| **Partager le PDF** | Ouvre la feuille de partage du téléphone avec **le PDF joint** (WhatsApp, Gmail, Drive, AirDrop…) |
| **WhatsApp** | Envoie vers WhatsApp avec **le PDF joint** |
| **E-mail** | Ouvre l'e-mail avec **le PDF joint** |
| **Fermer** | Ferme l'aperçu |

**Comment le PDF est réellement joint**

Les liens `wa.me` et `mailto:` ne peuvent, par nature, transporter aucun fichier. L'application utilise donc le **Web Share API** (`navigator.share` avec `files`) : le PDF est fabriqué en mémoire, puis remis au système, qui l'attache réellement à la conversation WhatsApp ou au message.

| Environnement | Comportement |
|---|---|
| **Téléphone** (Android Chrome, Safari iOS) | Le PDF est **joint automatiquement** à WhatsApp ou à l'e-mail. Rien à faire de plus |
| **Ordinateur** (partage de fichiers non pris en charge) | Le PDF est **enregistré sur l'appareil**, puis la conversation WhatsApp (ou l'e-mail) s'ouvre avec le message pré-rempli ; un message indique qu'il reste à joindre le fichier |

La disponibilité est **testée réellement** (`navigator.canShare({files})`) avant usage : aucun échec silencieux, aucun bouton inopérant. Un partage annulé par l'utilisateur n'affiche pas d'erreur. Pendant la conversion, les boutons se verrouillent pour éviter deux PDF simultanés.

#### Fenêtres bloquées — cause et correction (boutons « sans effet »)

Symptôme signalé : sur ordinateur, **Partager le PDF · WhatsApp · E-mail semblaient ne rien faire**.

Cause réelle, mesurée au navigateur : le lien `wa.me` / `mailto:` était ouvert **après** la fabrication du PDF. Comme cette fabrication prend environ **1,5 seconde** (rendu A4 + conversion), l'ouverture avait lieu **hors du clic de l'utilisateur**. Or un navigateur n'autorise `window.open()` que *pendant* le geste : la fenêtre était donc **bloquée en silence** — aucun message, aucun effet visible.

Correction appliquée :

| Règle | Mise en œuvre |
|---|---|
| **Décider sans attendre** | `navigator.canShare()` est testé de façon **synchrone**, avec un minuscule fichier témoin, avant toute attente |
| **Réserver la fenêtre dans le clic** | `window.open('', '_blank')` est appelé **immédiatement** ; le PDF est ensuite fabriqué, puis l'adresse est injectée dans cette fenêtre déjà ouverte (`fenetre.location.href`) — plus jamais de blocage |
| **Ne jamais laisser l'utilisateur sans issue** | Si le navigateur bloque malgré tout — ou si le partage natif du téléphone est refusé — un panneau **« Envoyer le document »** propose des liens à cliquer : *Ouvrir WhatsApp*, *Ouvrir l'e-mail*, *Enregistrer le PDF* |
| **Cadre restreint** | Dans un aperçu intégré, « Enregistrer le PDF » affiche aussi ce panneau, car un téléchargement peut y être refusé |

Ce qu'il faut retenir côté utilisateur : **sur téléphone**, le PDF est joint automatiquement. **Sur ordinateur Windows/Linux**, les liens `wa.me` et `mailto:` ne peuvent transporter aucun fichier par conception : le PDF est **enregistré dans le dossier Téléchargements**, la conversation s'ouvre avec le message pré-rempli, et il reste à **joindre le fichier manuellement** (trombone de WhatsApp ou de la messagerie). Ce n'est pas un défaut de l'application mais une limite des navigateurs de bureau.

Le test de non-régression a mesuré, avant et après correction :

| Assertion | Résultat |
|---|---|
| Fenêtre réservée à **0 ms**, c'est-à-dire **avant** la fabrication du PDF | ✅ `true` |
| URL réellement injectée dans la fenêtre réservée | ✅ `https://wa.me/243836698982?text=Salut` |
| PDF téléchargé en parallèle | ✅ `DOC-WA.pdf` |
| Fenêtre bloquée (`window.open` → `null`) : le panneau de secours apparaît | ✅ 3 liens cliquables, WhatsApp en `target="_blank"`, PDF en `download` |
| Balisage WhatsApp (`*gras*`, `_italique_`) retiré du corps de l'e-mail | ✅ corps = `gras ici et italique` |
| « Enregistrer le PDF » | ✅ `DOC-SAVE.pdf` |

**Architecture** — le comportement est centralisé dans `apercu()` (`js/docs.js`) : chaque page appelle simplement `apercu(html, { title, filename, tel, email, texte })` et obtient les cinq actions PDF, sans recâblage page par page. Le moteur expose `PDF.fichier()` (fabrique un `File`), `PDF.enregistrer()` et `PDF.partager({ canal: 'partage' | 'whatsapp' | 'email' })`.

**Vérifications effectuées** (navigateur, base simulée) :

- L'aperçu expose bien les boutons `["print","save","share","wa","mail","close"]` avec les libellés « Imprimer · Enregistrer le PDF · Partager le PDF · WhatsApp · E-mail · Fermer ».
- PDF réellement généré : **295 882 octets**, type `application/pdf`, objet `File` valide (1,5 s).
- Repli WhatsApp sur ordinateur : fichier `FACTURE-WA.pdf` téléchargé **et** conversation `wa.me/243836698982` ouverte.
- Repli e-mail : fichier téléchargé, `mailto:` ouvert avec le balisage WhatsApp (`*gras*`) retiré du corps du message.
- « Enregistrer le PDF » : fichier `FACTURE-SAVE.pdf` bien déclenché.
- Page de factures et page de véhicules : aucune erreur JavaScript.
- **En-tête des documents corrigé pour le mobile** : sur écran étroit, logo, identité et titre s'empilent au lieu de se chevaucher (`.doc-co` avec `min-width:0`, `flex-wrap` et `order` sous 860 px). Rendu revérifié en desktop (trois colonnes intactes) et en mobile (aucun chevauchement).

### Rouvrir et renvoyer un document déjà émis

Un client peut perdre son document : **aucune pièce n'est jamais figée**. Le dossier reste la porte d'entrée pour tout renvoyer, même longtemps après l'émission.

| Depuis le dossier | Ce qui se passe |
|---|---|
| **Étape « Cotation »** de la chaîne | Rouvre la cotation `COT-` avec Imprimer · PDF · WhatsApp · E-mail, même après acceptation |
| **Étape « Bon de commande »** | Rouvre le `BCV-` accepté |
| **Étape « Facture acompte »** | Rouvre l'acompte ; **si le dossier en compte plusieurs, une liste permet de choisir celui à renvoyer** |
| **Étape « Facture finale »** | Rouvre la facture de solde |
| **Étape « Bon de livraison »** | Rouvre le bon émis (aucun doublon créé) |
| **Liste « Documents du dossier »** | Chaque facture de la liste est **cliquable** (curseur main, flèche d'ouverture) et s'ouvre directement |
| **Bouton « Cotation » en pied** | Raccourci permanent pour revoir la proposition initiale |

Les étapes encore non franchies restent **grisées et inertes** : on ne peut pas ouvrir une facture qui n'existe pas. Chaque facture conserve ses propres actions (Encaisser, WhatsApp, e-mail, PDF) comme sur la page Factures.

### Émission d'une facture depuis le dossier — comportement garanti

Ces règles ont été corrigées et vérifiées au navigateur après un défaut signalé (le bon de commande s'affichait à la place de la facture).

| Point | Règle appliquée |
|---|---|
| **Ouverture après enregistrement** | Dès que l'acompte ou la finale est enregistré, **la facture s'ouvre immédiatement** en aperçu (Imprimer · Télécharger PDF · WhatsApp · E-mail). Le bon de commande ne s'affiche plus à la place |
| **Numérotation par type** | `PF-` proforma · `AC-` acompte · `FF-` finale. Le préfixe, jusqu'ici toujours `PF-`, suit désormais le type choisi |
| **Changement de type dans le formulaire** | Le numéro est renuméroté automatiquement (aperçu → `AC-`, final → `FF-`). Un numéro saisi à la main n'est jamais écrasé |
| **Rattachement au dossier** | Une facture appartient au dossier par `vehicule_id`. **Deux dossiers d'un même client ne partagent plus leurs factures** (c'était la cause d'un mélange entre dossiers) |
| **Factures antérieures** | Les factures créées avant `vehicule_id` restent reconnues par le nom du client : aucun historique perdu |

**Vérifications effectuées** (navigateur, base simulée, deux dossiers du même client) :

- Acompte depuis le dossier → numéro `AC-2026-001`, document ouvert **`FACTURE D'ACOMPTE AC-2026-001`** avec les quatre actions de partage.
- Finale sur dossier soldé → numéro `FF-2026-001`, document **`FACTURE FINALE FF-2026-001`**.
- Changement de type dans le formulaire : `AC-2026-001` → `FF-2026-001` sans intervention manuelle.
- Dossier A (acompte seul) et dossier B (finale seule) : **aucun mélange** — `AC-2026-001 → veh-a`, `FF-2026-001 → veh-b`.
- Réouverture depuis les étapes de la chaîne : ouverture directe du bon document, jamais d'écran de choix parasite.
- Aucune erreur JavaScript.

### Dossier automobile (exemple de votre besoin)

Un dossier véhicule contient : client, véhicule commandé (marque, modèle, année, châssis, couleur), origine, **prix du véhicule**, **fret rendu Kinshasa**, **Douane + Taxes**, autres frais, **manutention** et **TVA** (les deux derniers étant facultatifs), statut d'importation. L'application calcule automatiquement :

- **Sous-total (hors TVA)** = prix + fret + Douane + Taxes + autres frais + manutention
- **TVA (100 % facultative)** = taux saisi × sous-total
- **Coût général TTC** = sous-total + TVA (toutes taxes comprises)
- **Montant avancé** = somme des paiements rattachés au dossier
- **Montant restant** = coût général TTC − avancé, avec barre de progression

Depuis le dossier : bouton **Paiement** à chaque versement, **Facture acompte**, **Facture proforma**, **Facture finale** (proposée dès que le solde est atteint), **Bon de livraison**, et **Bon de commande véhicule** en PDF.

### Bon de livraison du véhicule — opérationnel depuis le dossier

Le bouton **« Bon de livraison »** du dossier (juste après *Facture finale*) émet réellement le document : il ne renvoie plus vers une autre page.

| Étape | Comportement |
|---|---|
| **Dossier soldé à 100 %** | Un encart vert **« Paiement intégral reçu »** apparaît dans le dossier et le bouton passe en **doré** : un clic ouvre directement le formulaire de remise, **sans confirmation** |
| **Dossier non soldé** | Un encart ambre affiche le **reste à encaisser** ; le bouton reste disponible mais demande une confirmation (« Générer le bon de livraison malgré tout ? ») — utile pour une remise partielle autorisée |
| **Formulaire de remise** | Pré-rempli avec le véhicule du dossier : date de livraison (aujourd'hui), transporteur/livreur, adresse (celle du dossier, sinon celle de la fiche client), réceptionnaire (le nom du client), objet (« Remise du véhicule … — dossier BCV-… »), observations (clés, carte grise, accessoires) |
| **Numérotation** | Automatique : `BL-AAAA-NNN` (`NUM.next('livraisons','BL')`), sans collision avec les bons de livraison de marchandises |
| **Document généré** | **Aucun montant** n'y figure : tableau `# · Désignation · Qté` seulement, avec véhicule + châssis + couleur, mentions de réception (48 h), observations, signatures **réceptionnaire** et **livreur** |
| **Après génération** | Le dossier passe automatiquement au statut **« Livré »**, le bon est lié au dossier (`vehicule_id`) et l'aperçu s'ouvre immédiatement (Imprimer · Télécharger PDF · E-mail · WhatsApp) |
| **Dossier déjà livré** | Le bouton devient **« Voir le bon de livraison »** : il rouvre le bon existant au lieu d'en créer un second. Aucun doublon n'est possible |
| **Dossier annulé** | Le bon peut être émis, mais le statut « Annulé » est conservé (pas de bascule en « Livré ») |

Le bon apparaît aussi dans la page **Bons de livraison** (`livraisons.html`) comme tout autre bon de livraison, avec les mêmes exports. La table `livraisons` a été complétée pour cela : `vehicule_id`, `objet`, `client_telephone`, `client_email`, `commande_numero`, `facture_numero`.

### Frais administratifs appliqués manuellement (Douane + Taxes, manutention, TVA)

Tous les frais annexes sont sous votre contrôle : **rien ne s'applique automatiquement**.

| Frais | Où le saisir | Comportement |
|---|---|---|
| **Douane + Taxes** | Bloc « Montants » — champ « **Douane + Taxes** » | **Vous saisissez vous-même le montant global** des droits et taxes. Aucun calcul automatique, aucun mélange avec la TVA |
| **Autres frais** | Bloc « Montants » | Transit, immatriculation… |
| **Manutention** | Bloc « Frais administratifs » | **Ajoutée uniquement si vous saisissez un montant**. Laisser 0 (ou vide) ne crée aucune ligne et n'ajoute rien au total |
| **TVA** | Bloc « Frais administratifs » | **Cochée par défaut à « non »**. Il faut cocher « Appliquer la TVA » **et** saisir un taux > 0. Taux à 0 = aucune TVA, même case cochée |

Le résultat final du dossier est présenté sous le libellé **« Coût général TTC »** (toutes taxes comprises), dans le formulaire, dans le dossier détaillé et sur le bon de commande PDF.

La TVA est calculée sur le **sous-total**, donc **manutention et Douane + Taxes incluses** si vous les avez saisies.

**Exemples vérifiés :**

| Cas | Calcul | Total |
|---|---|---|
| Aucune manutention, aucune TVA | 24 000 + 4 200 + 6 800 + 900 | **35 900 $** |
| Manutention 500, sans TVA | 35 900 + 500 | **36 400 $** |
| Manutention 500 + TVA 16 % | 36 400 + (16 % × 36 400 = 5 824) | **42 224 $** |
| Case TVA cochée mais taux 0 | aucune TVA ajoutée | **36 400 $** |

Sur le document imprimé, la ligne **Manutention** et la ligne **TVA** n'apparaissent **que** si elles ont été réellement appliquées. Le réglage « TVA par défaut » des Paramètres n'est qu'indicatif : il ne pré-remplit ni ne déclenche jamais une TVA.

Les anciens dossiers qui stockaient une valeur combinée « douane + TVA » restent lus correctement (compatibilité assurée), sans double comptage : leur montant s'affiche désormais dans le champ **Douane + Taxes** et reste modifiable.

## Conteneurs — gestion & suivi (`conteneurs.html`)

Module dédié à l'import par conteneur : il répond au besoin de suivre une expédition depuis le pays de provenance jusqu'à la livraison à Kinshasa.

### Champs du dossier conteneur

| Champ | Type | Rôle |
|---|---|---|
| **Référence du dossier** | auto `CT-AAAA-NNN` | Référence interne du dossier, générée sans collision (modifiable) |
| **Date du dossier** | date | Date de réservation / ouverture |
| **N° du conteneur** | texte | Numéro inscrit sur la paroi (ex. `MSCU 482 913 7`), **normalisé en majuscules** |
| **Pays de provenance** | liste + saisie libre | Chine, Dubaï (EAU), Turquie, Inde, Japon, Corée, Viêtnam, Europe, Canada… |
| **Armateur** | liste + saisie libre | Maersk, MSC, CMA CGM, Hapag-Lloyd, COSCO, Evergreen, ONE, PIL, ZIM… |
| **Type / gabarit** | liste + saisie libre | `20' Dry`, `40' Dry`, `40' High Cube`, `20'/40' Reefer`, `Open Top`, `Flat Rack`, `Tank` |
| **Nombre de conteneurs** | nombre | Plusieurs conteneurs identiques sur un même dossier |
| **Prix du conteneur** | montant | Prix **unitaire** ; la valeur totale est `prix × nombre` |
| **Port d'embarquement** | liste + saisie libre | Shanghai, Ningbo, Jebel Ali, Mersin, Yokohama, Anvers, Durban, Mombasa… |
| **Port de débarquement** | liste + saisie libre | Matadi (RDC) par défaut, Pointe-Noire… |
| **N° B/L (connaissement)** | texte | Référence du bill of lading |
| **Transitaire / agent en douane** | texte | Intermédiaire chargé du dédouanement |
| **Dates** | dates | Embarquement (ETD), arrivée prévue (ETA), arrivée réelle |
| **Marchandise, poids, colis** | texte | Nature de la cargaison et quantités déclarées |
| **Client** | texte + téléphone | Destinataire (facultatif à la réservation) |
| **Frais** | montants | Transit/manutention, **Douane DGDA**, autres frais (magasinage, surestaries, transport local) |
| **Devise** | USD / CDF / EUR | Devise du dossier |
| **Statut** | liste | Réservé → Embarqué → En mer → Arrivé → Dédouané → Livré (+ Annulé) |
| **Notes** | texte | Transbordement, consignes, incidents |

### Calculs automatiques

- **Valeur des conteneurs** = prix unitaire × nombre de conteneurs
- **Frais logistiques** = transit + douane + autres frais
- **Coût de revient total** = valeur + frais logistiques (affiché en direct dans le formulaire, sur fond navy)

### Suivi de l'acheminement

La fiche d'un conteneur affiche une **frise à 6 étapes** :

```
Réservé ──► Embarqué ──► En mer ──► Arrivé ──► Dédouané ──► Livré
```

- Étapes **franchie** = verte avec coche · étape **en cours** = dorée · étapes **à venir** = grises.
- Le bouton **« Passer à “<étape suivante>” »** en pied de dossier avance le suivi d'un cran, **sans ressaisie**.
- Les dates sont **renseignées automatiquement** à l'étape concernée (date d'embarquement à « Embarqué », date d'arrivée réelle à « Arrivé ») si elles étaient vides.
- Le dossier « Annulé » sort du suivi et n'affiche plus de frise.
- Le tableau de bord des conteneurs signale les **arrivées en retard** (ETA dépassée sans arrivée réelle) avec le nombre de jours de retard, et le compte à rebours `J−n` pour les autres.

### Fiche conteneur imprimable

Chaque conteneur génère une **fiche A4** au papier à en-tête de l'entreprise, avec filigrane, comprenant :

- Identification (référence, n° conteneur, type, nombre, armateur, B/L, transitaire)
- Acheminement (provenance, port d'embarquement → port de débarquement, ETD, ETA, arrivée réelle)
- Marchandise (nature, poids brut, colis)
- **Tableau des coûts** avec le coût de revient total
- Montant en lettres, rappel des étapes, zones de signature **transitaire** et **Direction**

Actions disponibles sur l'aperçu : **Imprimer**, **Télécharger PDF**, **WhatsApp**, **E-mail** (message récapitulatif pré-rempli avec n° de conteneur, trajet, statut et coût total).

La fiche est un type de document à part entière : dans **Paramètres › Adresses imprimées**, elle dispose de sa propre case **« Conteneurs »** (`ADR.KEYS`), une adresse peut donc ne s'imprimer que sur les fiches conteneurs.

### Stockage

Table `conteneurs` — **29 champs** : `id`, `reference`, `date`, `numero`, `pays_provenance`, `armateur`, `type_conteneur`, `prix_conteneur`, `port_embarquement`, `port_debarquement`, `transitaire`, `bl`, `date_embarquement`, `date_arrivee_prevue`, `date_arrivee`, `statut`, `client_id`, `client_nom`, `client_telephone`, `client_email`, `marchandise`, `poids`, `colis`, `quantite`, `frais_transit`, `frais_douane`, `autres_frais`, `devise`, `notes`.

> **Note de numérotation** : `NUM.next()` ne peut pas être utilisé ici, car il compte le champ `numero` — or dans cette table `numero` est le **numéro physique du conteneur** (`MSCU 123 456 7`), pas la référence du dossier. La référence `CT-` est donc calculée par `prochaineReference()` (`js/conteneurs.js`), qui compte les `reference` déjà attribuées.

### Vérifications effectuées (navigateur, base simulée, aucune donnée réelle touchée)

- Page vide puis 5 dossiers de démonstration : liste, KPI et filtres rendus sans erreur.
- Création d'un conteneur : calcul en direct **2 × 3 000 + 800 + 1 500 + 200 = 8 500 $**, enregistrement effectif, numéro normalisé en majuscules (`tghu 7654321` → `TGHU 7654321`).
- **Référence attribuée `CT-2026-006`** (et non `CT-2026-001`) : la numérotation ne réutilise pas une référence existante.
- Ouverture automatique du dossier créé, puis avancement d'étape : statut `Réservé` → `Embarqué`, frise `["Réservé+","Embarqué~",…]`.
- Fiche conteneur : titre `FICHE CONTENEUR`, `N° CT-2026-004`, contient le n° de conteneur, les ports et l'armateur/type ; coût total `4 950,00 $` ; filigrane présent ; Imprimer / PDF / WhatsApp / E-mail disponibles.
- Filtres : statut « Livré » → 1 ligne ; retour à « Tous les statuts » → 6 lignes.
- Lien **Conteneurs** présent et actif dans le menu latéral (groupe *Import & trésorerie*).
- Rendu vérifié en **desktop et mobile** : frise en 6 colonnes sur ordinateur, empilée en 2 colonnes sur téléphone, sans débordement horizontal ni texte tronqué.
- Aucune erreur JavaScript.

## Comptabilité — solde général après chaque opération

Le journal affiche, pour **chaque opération**, le **solde général cumulé après elle** (entrées − sorties).

| Élément | Comportement |
|---|---|
| Colonne « Solde après opération » | Une valeur par ligne, calculée dans l'ordre chronologique (date croissante) |
| Ligne **TOTAL** | Reprend le solde général courant en bas du tableau |
| Encart sous le tableau | Rappelle le solde général avec le détail : entrées − sorties |
| Formulaire de saisie | Affiche **« Solde général avant cette opération »** et **« Solde général après cette opération »**, recalculés en direct pendant la saisie du montant (et lors d'un changement entrée ↔ sortie) |
| Modification d'une opération | Le solde « avant » exclut l'opération en cours, pour éviter de la compter deux fois |
| Filtres (type, catégorie, mois, recherche) | Le solde de chaque ligne reste calculé sur **l'ensemble** des opérations ; l'encart le précise dès qu'un filtre est actif |
| Export CSV | Colonne `Solde apres operation` ajoutée |

Exemple vérifié sur le jeu de démonstration : 10 opérations, entrées 24 900 $ − sorties 20 230 $ = **solde général 4 670,00 $**, avec un passage en négatif (−750 $) à une date antérieure, correctement restitué ligne par ligne. Saisie d'une nouvelle entrée de 1 500 $ : 4 670 → **6 170 $** affiché en direct dans le formulaire.

## Comptabilité — banques & institutions de microfinance (RDC)

Dans le formulaire d'opération, le champ **« Banque / microfinance »** est **toujours visible** et propose la liste des établissements de RDC, classée en deux groupes :

**Banques (21)** — EQUITY BCDC, RAWBANK, TMB — Trust Merchant Bank, FBNBank RDC, Stanbic Bank Congo, Standard Bank RDC, Ecobank RDC, UBA RDC, Access Bank RDC, Citibank RDC, SofiBanque, BIAC, Afriland First Bank RDC, Bank of Africa RDC (BOA), Illicocash Bank, Keystone Bank RDC, Vista Bank RDC, FirstBank RDC, Banque Commerciale du Congo (ancien), Banque Centrale du Congo, Autre banque (préciser).

**Institutions de microfinance (10)** — Coopec / COOPEC, Hope Microfinance, Microfinance Tujenge, Hearts & Hands Microfinance, Vision Fund RDC, Finca RDC, Microcred RDC, Micro Finance MBM, SIDI Microfinance, Autre microfinance (préciser).

Soit **31 établissements** au total.

| Comportement | Détail |
|---|---|
| Champ toujours visible | Le sélecteur s'affiche dès l'ouverture du formulaire : on peut consulter et choisir sa banque sans manipulation préalable |
| Bascule automatique | Choisir une banque place automatiquement le **Mode** sur « Banque » |
| Saisie libre | Choisir « Autre banque / Autre microfinance » révèle un champ texte pour nommer l'établissement |
| Compatibilité | Une opération déjà enregistrée avec un nom de banque hors liste reste éditable : sa valeur est réinjectée dans la liste, rien n'est perdu |
| Obligation | Le nom de la banque est **exigé** dès que le mode est « Banque » : l'enregistrement est refusé (« Précisez le nom de la banque ») et le champ est encadré en rouge |
| Journal | La colonne **Mode** affiche le nom retenu à la saisie, sous la forme **« Banque : EQUITY BCDC »**, avec une icône d'édifice |
| Anciennes opérations | Une opération bancaire enregistrée avant le champ banque affiche **« Banque : à préciser »** (en ambre), pour être complétée en un clic sur **Modifier** |
| Recherche | La recherche libre du journal porte aussi sur le nom de la banque |
| Export CSV | Colonne `Banque` ajoutée entre `Mode` et `Reference` |

Le référentiel est centralisé dans `js/core.js` (`BANQUES`, `MODES`) et exposé via `window.SELEX` : ajouter un établissement se fait à un seul endroit, pour toute l'application. Le champ `banque` a été ajouté au schéma de la table `transactions`.

## Journal des opérations — motif et exports

La page `comptabilite.html` porte le titre **« Journal des opérations »**.

### Historique complet

Le **motif** (champ « Note ») de chaque opération reste visible dans l'historique, sous le libellé, en italique avec une puce citation — pour les **entrées comme pour les sorties**. Rien n'est perdu après enregistrement, modification ou rechargement de la page.

Le motif est également présent : dans le PDF du journal (`Motif : …`), dans la recherche libre et dans l'export CSV (colonne `Motif`).

### Export du journal

Bouton **« Journal PDF »** en haut de page → aperçu du document, avec six actions :

| Action | Effet |
|---|---|
| **Imprimer** | Impression directe du journal |
| **Télécharger PDF** | PDF enregistré dans le dossier Téléchargements |
| **Enregistrer sur l'appareil** | Enregistrement local du fichier PDF |
| **E-mail** | Ouvre un e-mail pré-rempli (objet + récapitulatif) ; le PDF est à joindre |
| **WhatsApp** | Ouvre WhatsApp avec le récapitulatif (période, entrées, sorties, solde) |
| **Fermer** | Ferme l'aperçu |

Le document reprend : en-tête SELEX, numéro `JRN-AAAAMMJJ`, période et filtres appliqués, tableau (# · date · libellé/motif · catégorie · mode/banque · entrée · sortie · solde), totaux, **solde général en lettres**, signatures caissier/direction, pied de page légal et filigrane.

Le journal exporté **respecte les filtres actifs** (type, catégorie, mois, recherche) : il suffit de filtrer puis de cliquer « Journal PDF ».

## Écran de bienvenue

À la première page ouverte, l'application affiche un **écran de bienvenue** plein écran :

- logo officiel dans un médaillon doré
- « **Bienvenue dans** » puis **SELEX GÉNÉRAL TRADING**
- « Commerce Général · Import-Export & Logistique »
- slogan « Plus qu'un fournisseur ! » en doré
- bouton **Entrer dans l'application**, contacts et mention Kinshasa — RDC

| Comportement | Détail |
|---|---|
| Fréquence | Une fois par session (`sessionStorage`), pas à chaque navigation entre pages |
| Fermeture | Bouton, touche `Entrée`, `Échap` ou clic sur le fond |
| Revoir volontairement | Ajouter `?bienvenue=1` à n'importe quelle page (ex. `index.html?bienvenue=1`) |
| Responsive | Carte adaptée à 390 px, logo et typographies réduits |

## Documents générés

- En-tête navy avec votre **logo officiel** (`images/logo-selex.png`), dénomination, adresses, contacts
- **Filigrane** : le logo officiel est répété en transparence très discrète (opacité ~6 %) sur toute la page, derrière le contenu
- Bloc client, détails du document, tableau des lignes
- Totaux (sous-total, remise, TVA, total, déjà versé, net à payer) + **montant en lettres** en français
- Conditions de règlement, zones de signature, pied de page légal (RCCM, ID. NAT., N° IMPÔT) et signature « Plus qu'un fournisseur »

Le filigrane est appliqué par une enveloppe commune (`.doc-wm` dans `.doc-paper`), donc il est présent de façon identique sur les **4 familles de documents** (facture proforma / acompte / finale, bon de livraison, bon de commande véhicule, bon de commande), dans les **trois sorties** : aperçu à l'écran, export PDF et impression. Le contenu reste net et lisible au-dessus.

## Stockage des données

Données persistées via la **Table API** de la plateforme (schémas dans `.tables/schema.json`), partagées entre tous les appareils :

| Table | Rôle |
|---|---|
| `clients` | Répertoire clients |
| `factures` | Proforma / acompte / finale (lignes en JSON, `parent_id` pour relier les documents d'un même dossier) |
| `paiements` | Encaissements (rattachés à une facture et/ou un dossier véhicule) |
| `commandes` | Bons de commande marchandises |
| `livraisons` | Bons de livraison |
| `vehicules` | Dossiers d'importation automobile |
| `transactions` | Comptabilité : entrées et sorties de caisse |
| `parametres` | Identité de l'entreprise (ligne unique `societe`) |

Un paiement coché « Enregistrer aussi en comptabilité » crée automatiquement une **entrée de caisse** ; la facture passe à « Payée » lorsque le net à payer est atteint.

Démonstration sans enregistrement : ajouter `?demo=1` à n'importe quelle page (`index.html?demo=1`) — données fictives en mémoire uniquement, avec bandeau d'avertissement.

## Bibliothèques utilisées (CDN)

- Chart.js 4 — graphiques
- html2pdf.js — export PDF côté navigateur
- Font Awesome 6 — icônes
- Plus Jakarta Sans + Marcellus — typographies

## Structure du code

```
index.html, factures.html, clients.html, commandes.html,
livraisons.html, vehicules.html, comptabilite.html, parametres.html
css/style.css          Design system (navy/or, responsive, styles documents A4)
js/core.js             Utilitaires, montant en lettres, API tables, modales, shell, navigation
js/docs.js             Calculs métier (BIZ), rendu des documents, export PDF/impression, partage
js/forms.js            Éditeur de facture, encaissement, dérivation proforma→acompte→finale
js/dashboard.js        Tableau de bord           js/factures.js     Module factures
js/clients.js          Module clients            js/commandes.js    Module commandes
js/livraisons.js       Bons de livraison         js/vehicules.js    Module automobile
js/comptabilite.js     Comptabilité              js/parametres.js   Paramètres
js/demo.js             Jeu de données fictives (mode ?demo=1)
images/logo-selex.png  Logo officiel
```

## Vérifications effectuées

- Console sans erreur sur les 8 pages (Playwright)
- Rendu visuel validé : tableau de bord desktop, vue mobile 390 px (sidebar repliée, KPI en 2 colonnes, aucun débordement)
- Document facture contrôlé : logo circulaire, en-tête, table, totaux, montant en lettres, signatures, pied de page
- API tables vérifiée (`tables/clients` → HTTP 200, schéma présent)
- Export PDF vérifié : fichier produit (~170 Ko) avec logo chargé (1024×1024)
- **Bon de livraison véhicule** testé de bout en bout (`vehicules.html`) : dossier non soldé → confirmation → formulaire → `BL-2026-002` généré, statut du dossier passé à **Livré**, bouton devenu **« Voir le bon de livraison »** qui rouvre le bon sans créer de doublon ; dossier soldé à 100 % → accès direct sans confirmation → `BL-2026-003` ; document contrôlé (véhicule + châssis présents, **aucune colonne de prix**), rendu vérifié en desktop et en mobile 390 px (aucun débordement, boutons accessibles)

## Reste à faire / pistes d'évolution

1. **Déploiement** : l'application tourne en aperçu ; publier via l'onglet Publish pour obtenir l'URL publique et activer la base live (les données d'aperçu et de production sont des stockages séparés).
2. Rôles utilisateurs (le contrôle d'accès réel se configure côté plateforme, pas en JavaScript client).
3. Envoi automatique du PDF par e-mail (nécessiterait un service tiers ; aujourd'hui le PDF se télécharge puis s'attache).
4. Numérotation séquentielle par exercice si vous souhaitez un préfixe personnalisé par année.
5. Sauvegarde/export périodique complet (JSON des tables) pour archivage comptable.
