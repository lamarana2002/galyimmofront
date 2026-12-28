# Bailleurs : contre-proposition du back

**Qui écrit ce document :** le back, en réponse à
[bailleur-requirements.md](bailleur-requirements.md).

**Statut : proposition à valider. Rien n'est encore codé.** Si vous êtes d'accord, on
code dans l'ordre de la section 9 et ce document devient le contrat. Si un point vous
gêne, dites-le avant : c'est le moment où un changement ne coûte rien.

**Le fond de votre demande est juste, et on le garde** : un bien appartient à l'agence ou
à un bailleur tiers, l'agence encaisse, garde sa commission et reverse le reste. Le
bailleur peut, en option, consulter ses biens et ses relevés dans un portail en lecture
seule. On change **trois choses de structure**, chacune pour une raison précise, et on
ajoute ce qu'un relevé de gérance doit contenir pour être juste.

---

## En bref

| Sujet | Votre proposition | Notre proposition | Pourquoi, en une ligne |
|---|---|---|---|
| Le bailleur | une ligne de `users` | une **fiche** `bailleurs`, et un compte seulement s'il reçoit un accès | la plupart ne se connecteront jamais (§1) |
| La commission | `bailleur_id` et `commission_rate` sur le bien | un **mandat daté** (bien, bailleur, taux, début, fin) | un relevé passé ne doit jamais changer (§2) |
| Le relevé | échéances du mois, état au moment de la génération | **argent encaissé** dans le mois, avec clôture et suivi du reversement | on reverse l'argent reçu, pas celui qui était dû (§3) |
| Les questions 1, 2, 3 | | mandat ; nom du locataire sans ses coordonnées ; PDF généré par le back | §7 |

---

## 1. Le bailleur : une fiche, et un compte seulement s'il a un accès

**Votre proposition :** le bailleur **est** une ligne de `users`, avec `droit = bailleur`.

**Notre proposition :** une table `bailleurs` (la fiche), avec un `user_id` facultatif
(le compte). C'est exactement ce qui existe déjà pour les locataires (`locataires.user_id`).

**Pourquoi :**
- Vous le dites vous-même : beaucoup de bailleurs ne se connecteront jamais. Or une ligne
  de `users` exige un mot de passe, un identifiant, un pays, une ville, une adresse et un
  genre (colonnes obligatoires). Il faudrait créer de faux comptes pour de simples
  contacts, ou affaiblir ces règles pour tous les comptes.
- Le téléphone d'un compte est **unique sur toute la plateforme**. Un bailleur qui est
  aussi locataire ailleurs, ou membre d'une agence, ne pourrait pas être enregistré.
- Donner un accès devient une action claire : on crée un compte relié à la fiche. Le
  retirer supprime le compte, et **la fiche, ses mandats et ses relevés restent**.

Ce qui ne change pas pour vous : un bailleur appartient à une seule agence, et un
bailleur d'une autre agence répond 404, comme partout.

---

## 2. La commission vit dans un mandat daté

**Votre proposition (question 1) :** la commission sur le bien, ou sur le bailleur.

**Notre proposition :** ni l'un ni l'autre, mais un **mandat** : un bien confié à un
bailleur, à un taux, **depuis telle date, jusqu'à telle date** (ou toujours en cours).

**Pourquoi :** vous écrivez qu'en cas de changement de taux ou de bailleur, « le relevé
reflète l'état au moment de la génération ». **C'est le point qu'on ne peut pas
accepter.** Un relevé est un document financier : le bailleur a pu le recevoir, le
signer, s'en servir. Si le taux est renégocié en janvier, le relevé de décembre doit
rester celui de décembre. Si le bien change de bailleur le 15, chacun doit toucher sa
part du mois, et pas l'un ou l'autre selon le jour du clic.

Avec un mandat daté, **chaque paiement est rattaché au mandat en vigueur le jour où
l'argent est entré**. Le résultat ne dépend plus du moment où on regarde. On n'a donc rien
à figer, et l'historique se constitue tout seul.

Ce que ça donne en pratique :
- **un bien sans mandat en cours appartient à l'agence.** C'est le comportement actuel,
  et il n'y a rien à configurer ;
- un bailleur a un **taux par défaut**, qui pré-remplit ses nouveaux mandats. C'est la
  simplicité du « taux par bailleur » que vous évoquiez, sans en perdre la souplesse ;
- **changer de taux ou de bailleur** veut dire clore le mandat en cours à une date, puis
  en ouvrir un nouveau. Deux mandats d'un même bien ne se chevauchent jamais (422 sinon) ;
- une **faute de frappe** se corrige directement sur le mandat, tant qu'aucun relevé
  clôturé ne l'utilise.

Le mandat porte sur le bien entier. À Conakry, il arrive que chaque appartement d'un
immeuble ait son propre propriétaire : on prévoit dès maintenant la possibilité d'un
mandat par unité, pour l'ajouter plus tard sans rien casser.

---

## 3. Le relevé compte l'argent encaissé, et se clôture

### 3.1 L'argent encaissé, pas les échéances du mois

**Votre proposition :** `expected` et `collected`, au même sens que `rent_collection` du
tableau de bord, c'est-à-dire les échéances du mois.

**Notre proposition :** le relevé compte **l'argent entré pendant le mois** sur les biens
du bailleur, comme `revenue_trend` du tableau de bord.

**Pourquoi :** le relevé sert à dire combien reverser. Or on ne peut reverser que l'argent
reçu :
- un locataire paie 3 mois d'avance en décembre : l'agence a l'argent en décembre. Le
  compter en janvier, février et mars voudrait dire garder l'argent du bailleur pendant
  trois mois ;
- un retard de novembre réglé en décembre : l'agence ne l'a reçu qu'en décembre, il ne
  peut pas figurer sur le relevé de novembre ;
- une échéance de décembre jamais payée : rien n'est entré, donc rien n'est à reverser.

On garde quand même, pour information, le **dû du mois** et les **impayés** de chaque
bien : le bailleur veut savoir si ses locataires paient.

### 3.2 Ce que contient un relevé

| Ligne | Explication |
|---|---|
| Loyers encaissés | la part « loyer » des paiements du mois, y compris ceux réglés en prélevant sur la caution |
| Charges encaissées | seulement si le mandat dit que les charges reviennent au bailleur (§8) |
| Caution retenue | une retenue pour dégâts revient au bailleur, puisque c'est son bien qui est abîmé |
| − Commission | le taux du mandat en vigueur, appliqué aux loyers encaissés |
| − Remboursements | l'argent rendu à un locataire à la résiliation, sur des mois déjà comptés au bailleur |
| ± Ajustements | saisis par l'agence : une réparation payée pour le bailleur, une avance qui lui a été faite… |
| ± Report du relevé précédent | un solde négatif (les réparations ont dépassé les loyers) passe sur le relevé suivant |
| **= Net à reverser** | |

**Les ajustements sont indispensables, et c'est l'ajout le plus important.** Une agence
paie très souvent un plombier ou un électricien pour le compte du bailleur. Sans ligne
pour le déduire, le relevé est faux dès la première réparation, et l'agence refait ses
comptes à la main.

**La caution n'est pas au bailleur** tant qu'elle reste déposée : c'est l'argent du
locataire, que l'agence garde. Elle n'entre dans le relevé que lorsqu'elle est retenue ou
imputée sur des loyers.

Chaque relevé détaille aussi les paiements qui le composent (date, unité, locataire,
période réglée, montant, numéro de quittance). Le bailleur peut donc tout vérifier.

### 3.3 Brouillon, clôture, reversement

Un relevé passe par trois états :

| État | Ce que ça veut dire |
|---|---|
| `draft` | le mois en cours, ou un mois fini pas encore clôturé : calculé à chaque consultation, il peut encore bouger |
| `closed` | l'agence l'a clôturé : numéro (`REL-2026-00001`), PDF, chiffres définitifs |
| `paid` | l'agence a reversé l'argent : date, méthode, référence du virement |

**Pourquoi clôturer :** c'est ce qui rend le relevé définitif, et c'est plus simple que
votre idée de « même PDF tant que rien n'a changé ». Un relevé clôturé ne bouge plus
jamais.

**Pourquoi suivre le reversement :** sans ça, personne ne sait si le bailleur a été payé,
et un oubli passe inaperçu. Avec ce suivi, la fiche du bailleur affiche ce qui **reste à
lui reverser**, tous mois confondus.

**Un paiement enregistré en retard ne se perd jamais.** Si un agent saisit en janvier un
paiement daté de décembre alors que décembre est déjà clôturé, le paiement va sur le
prochain relevé ouvert, avec sa vraie date. Chaque paiement apparaît sur un seul relevé :
jamais deux fois, jamais zéro fois.

Un mois ne se clôture qu'une fois terminé (422 avant).

---

## 4. L'accès et le portail du bailleur

Comme vous le proposez, avec trois précisions.

**Donner un accès** : il faut un email, qui devient l'identifiant (422 sinon). Le mot de
passe est généré et **montré une seule fois à l'agent**, comme pour un locataire. En plus,
**s'il a un email, il le reçoit aussi par email** : l'outil existe déjà pour les
locataires, autant s'en servir.

**La connexion** a les mêmes protections que les autres : 5 essais par minute pour un
même identifiant, un jeton qui expire après 30 jours sans utilisation, un « mot de passe
oublié » par email. Un compte bailleur ne peut entrer ni dans le back-office ni dans l'app
mobile, et inversement.

**Le portail est en lecture seule**, à part la connexion, la déconnexion et le changement
de son propre mot de passe.

**Une question pour vous :** où vit le portail ? Dans l'application Angular du
back-office (une section à part, avec sa propre connexion), ou dans une application
séparée ? Ça ne change rien côté API, mais ça décide de l'adresse du lien « mot de passe
oublié ».

---

## 5. Ce que vous n'aviez pas demandé, mais qui change

**Le contrat de bail.** Aujourd'hui, il indique toujours « LE BAILLEUR (Représenté par
GalyImmo) : nom de l'agence ». C'est faux dans les deux cas :
- bien propre : le bailleur est **l'agence**, pas GalyImmo ;
- bien en mandat : le bailleur est **le bailleur**, « représenté par l'agence X ».

On corrige le modèle du contrat. Côté front, rien à faire : `contrat_url` donne le bon
document.

**Un défaut du contrat, corrigé au passage.** Le contrat affiche comme « loyer mensuel »
le **montant total du bail** (loyer et charges, multipliés par la durée). Un bail de 12
mois affiche donc 12 fois le loyer. On le corrige dans le même chantier.

---

## 6. Le contrat de l'API proposé

Toutes les routes `/bailleurs`, `/mandates` et `/properties/{id}/mandates` sont réservées
au personnel d'une agence approuvée. Les permissions sont en §6.5.

### 6.1 Les bailleurs

| Route | Effet |
|---|---|
| `GET /bailleurs?search=&per_page=` | liste paginée, recherche sur le nom et le téléphone |
| `POST /bailleurs` | crée la fiche |
| `GET /bailleurs/{id}` | la fiche, ses mandats (en cours et passés), ce qui reste à lui reverser |
| `PUT /bailleurs/{id}` | modifie la fiche |
| `DELETE /bailleurs/{id}` | 422 tant qu'un mandat est en cours. S'il a eu des mandats, la fiche est **archivée** (elle disparaît des listes, mais l'historique reste) |

Champs de la fiche :

| Champ | Obligatoire | Règle |
|---|---|---|
| `prenom`, `nom` | oui | texte |
| `telephone` | oui | normalisé comme les autres téléphones (`front-changes.md` §1.3), unique **dans l'agence** |
| `email` | non | obligatoire seulement pour donner un accès |
| `adresse` | non | texte |
| `default_commission_rate` | non | 0 à 100, pré-remplit les nouveaux mandats |
| `notes` | non | texte libre (RIB, numéro mobile money…) |

Un bailleur dans les réponses :
```json
{
  "id": 8, "prenom": "Ibrahima", "nom": "Camara", "full_name": "Ibrahima Camara",
  "telephone": "+224620112233", "email": "i.camara@example.gn", "adresse": null,
  "default_commission_rate": 10, "notes": null,
  "has_access": true,
  "active_mandates_count": 2,
  "balance_due": 5220000,
  "archived_at": null
}
```
`balance_due` est le total des relevés clôturés qui n'ont pas encore été reversés.

### 6.2 Les mandats

| Route | Effet |
|---|---|
| `GET /properties/{id}/mandates` | l'historique des mandats d'un bien, du plus récent au plus ancien |
| `POST /properties/{id}/mandates` | confie le bien à un bailleur, à partir d'une date |
| `PUT /mandates/{id}` | corrige une erreur de saisie, tant qu'aucun relevé clôturé ne l'utilise (422 sinon) |
| `PUT /mandates/{id}/end` avec `{ "ends_on": "2026-12-31" }` | met fin au mandat. Après cette date, le bien revient à l'agence, ou passe au mandat suivant |

Corps de `POST /properties/{id}/mandates` :

| Champ | Obligatoire | Règle |
|---|---|---|
| `bailleur_id` | oui | un bailleur de l'agence (404 sinon) |
| `commission_rate` | non | 0 à 100. Par défaut, celui du bailleur ; 422 si aucun des deux n'est donné |
| `starts_on` | non | par défaut aujourd'hui. Ne peut pas chevaucher un autre mandat du bien (422) |
| `charges_to_bailleur` | non | par défaut `false` (§8) |

**Un bien dans les réponses** (`GET /properties`, `GET /properties/{id}`) gagne `mandate` :
le mandat en cours, ou `null` si le bien est à l'agence.
```json
"mandate": {
  "id": 14, "commission_rate": 10, "starts_on": "2026-01-01", "ends_on": null,
  "charges_to_bailleur": false,
  "bailleur": { "id": 8, "full_name": "Ibrahima Camara", "telephone": "+224620112233" }
}
```
`POST` et `PUT /properties` ne changent pas : le mandat a ses propres routes, parce qu'il
est daté.

### 6.3 Les relevés (côté agence)

| Route | Effet |
|---|---|
| `GET /bailleurs/{id}/statements` | la liste des relevés : mois, état, net, numéro |
| `GET /bailleurs/{id}/statements/2026-12` | le relevé d'un mois, brouillon ou clôturé |
| `POST /bailleurs/{id}/statements/2026-12/close` | clôture : numéro, PDF, chiffres définitifs |
| `POST /bailleurs/{id}/statements/2026-12/payout` avec `{ "paid_at", "method", "reference" }` | marque le relevé comme reversé |
| `POST /bailleurs/{id}/adjustments` avec `{ "amount", "label", "date", "property_id" }` | ajoute un ajustement au prochain relevé ouvert. `amount` négatif pour une déduction |
| `DELETE /adjustments/{id}` | retire un ajustement, tant que son relevé n'est pas clôturé |

Un relevé :
```json
{
  "bailleur": { "id": 8, "full_name": "Ibrahima Camara" },
  "period": "2026-12",
  "status": "closed",
  "number": "REL-2026-00001",
  "closed_at": "2027-01-02T09:14:00Z",
  "paid": null,
  "properties": [
    {
      "property": { "id": 3, "name": "Résidence Nongo Privilège", "code": "RAT-RES-0003" },
      "commission_rate": 10,
      "due_this_month": 6400000,
      "unpaid": 600000,
      "rent_collected": 5800000,
      "charges_collected": 0,
      "deposit_retained": 0,
      "commission": 580000,
      "refunds": 0,
      "net": 5220000
    }
  ],
  "adjustments": [
    { "id": 3, "date": "2026-12-12", "label": "Réparation fuite APT-004", "amount": -350000, "property_id": 3 }
  ],
  "carried_over": 0,
  "totals": {
    "rent_collected": 5800000, "charges_collected": 0, "deposit_retained": 0,
    "commission": 580000, "refunds": 0, "adjustments": -350000, "carried_over": 0,
    "net": 4870000
  },
  "payments": [
    { "paid_at": "2026-12-05", "property_id": 3, "unit_code": "RAT-APP-0003-04", "tenant": "Awa Diallo",
      "period": "Décembre 2026", "amount": 1450000, "receipt_number": "QUI-2026-00512" }
  ],
  "pdf_url": "https://api.galyimmo.com/…/REL-2026-00001.pdf"
}
```
- `pdf_url` vaut `null` tant que le relevé est un brouillon.
- `paid` vaut `{ "paid_at", "method", "reference" }` une fois le relevé reversé.
- `net` peut être négatif : le montant passe alors en `carried_over` sur le relevé
  suivant, et rien n'est à reverser ce mois-ci.

### 6.4 Le portail du bailleur

| Route | Effet |
|---|---|
| `POST /bailleurs/{id}/access` (côté agence) | donne l'accès : `{ "email" }` facultatif si la fiche en a un. Renvoie `credentials` une seule fois |
| `POST /bailleurs/{id}/access/reset` (côté agence) | nouveau mot de passe, montré une seule fois |
| `DELETE /bailleurs/{id}/access` (côté agence) | retire l'accès et coupe ses sessions. La fiche reste |
| `POST /bailleur/login` | `{ login, password, device_name }` → `{ token, user }` |
| `POST /bailleur/logout`, `GET /bailleur/me` | |
| `PUT /bailleur/password` | change son mot de passe (coupe ses autres sessions) |
| `POST /bailleur/forgot-password`, `POST /bailleur/reset-password` | par lien email, comme le personnel |
| `GET /bailleur/properties` | ses biens sous mandat en cours, leurs unités, et pour chaque unité louée : le nom du locataire, le loyer, les dates du bail |
| `GET /bailleur/statements` et `GET /bailleur/statements/2026-12` | **ses relevés clôturés seulement**, au même format qu'en §6.3 |

Le portail ne montre que les relevés clôturés, parce qu'un brouillon peut encore changer :
le bailleur ne doit jamais voir un chiffre qui bougera ensuite.

### 6.5 Les permissions

| Permission | Pour |
|---|---|
| `bailleurs.index`, `bailleurs.create`, `bailleurs.update`, `bailleurs.delete` | les fiches |
| `bailleurs.access` | donner, réinitialiser, retirer un accès |
| `mandates.manage` | créer, corriger, terminer un mandat |
| `statements.index` | lire les relevés |
| `statements.manage` | ajustements, clôture, reversement |

Matrice proposée pour les rôles de base :

| | propriétaire | gestionnaire | agent |
|---|---|---|---|
| fiches (lire / créer, modifier / archiver) | ✅ ✅ ✅ | ✅ ✅ ❌ | ✅ ❌ ❌ |
| accès au portail | ✅ | ✅ | ❌ |
| mandats | ✅ | ✅ | ❌ |
| relevés (lire / clôturer, ajuster, reverser) | ✅ ✅ | ✅ ❌ | ❌ ❌ |

La clôture et le reversement engagent l'agence financièrement : on les réserve au
propriétaire par défaut. Une agence peut toujours les donner à un rôle qu'elle crée.

Le compte bailleur, lui, n'a **aucune** permission : les routes `/bailleur/*` vérifient
qu'il s'agit d'un compte bailleur, comme l'app mobile vérifie qu'il s'agit d'un locataire.

---

## 7. Réponses à vos trois questions

1. **Commission par bien ou par bailleur ?** Par **mandat** (§2), avec un taux par défaut
   sur le bailleur. On a la souplesse du taux par bien, la simplicité du taux par
   bailleur, et en plus l'historique.
2. **Le portail montre-t-il les locataires ?** **Le nom, le loyer et les dates du bail,
   mais pas le téléphone ni l'email.** Le bailleur est juridiquement le bailleur : il a
   le droit de savoir qui occupe son bien et à quelles conditions. Le contact, lui, passe
   par l'agence : c'est précisément le service qu'elle vend, et ça protège les données du
   locataire.
3. **Le PDF généré par le back ?** **Oui**, pour votre raison : un document financier doit
   être produit et archivé au même endroit que les chiffres. Il est généré une fois, à la
   clôture, et ne change plus.

---

## 8. Deux règles métier, avec notre proposition par défaut

Ces deux points dépendent de la pratique des agences. On propose une valeur par défaut,
mais dites-nous si vos utilisateurs fonctionnent autrement.

**Les charges reviennent-elles au bailleur ?** Souvent, les charges servent à payer les
services de l'immeuble (gardien, eau, groupe électrogène), que l'agence gère elle-même.
Proposition : **au choix dans chaque mandat** (`charges_to_bailleur`), et **gardées par
l'agence** par défaut.

**Sur quoi porte la commission ?** Proposition : **sur le loyer seul**, c'est l'usage. Les
charges ne sont pas un revenu du bailleur, il n'y a pas de raison d'y prélever une
commission.

Pour un paiement partiel sur une échéance qui contient loyer et charges, la part
« loyer » est calculée en proportion. Par exemple, une échéance de 1 000 000 (900 000 de
loyer et 100 000 de charges) payée 500 000 donne 450 000 de loyer et 50 000 de charges.

---

## 9. L'ordre de livraison

Quatre étapes, chacune utilisable dès qu'elle est livrée :

1. **Bailleurs et mandats** : fiches, mandats, `mandate` sur les biens, contrat de bail
   corrigé.
2. **Relevés** : calcul, ajustements, clôture, PDF, reversement, `balance_due`.
3. **Portail** : accès, connexion, routes `/bailleur/*`, notification « votre relevé de
   décembre est prêt » à la clôture.
4. **Le guide front à jour** : ce document devient le contrat définitif, intégré à
   `front-changes.md`.

Comme vous, on laisse de côté pour l'instant :
- le reversement en un clic : le virement reste manuel, l'API enregistre seulement qu'il
  a été fait ;
- la clôture automatique le 1er du mois ;
- le bailleur partagé entre plusieurs agences.

---

## Ce qu'on attend de vous

1. Votre accord sur les trois changements de structure : fiche et compte séparés, mandat
   daté, relevé sur l'argent encaissé avec clôture.
2. Vos remarques sur les deux règles par défaut de la §8 (charges, base de la commission).
3. Où vit le portail du bailleur (§4).
