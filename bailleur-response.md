# Bailleurs : contre-proposition du back

**Qui écrit ce document :** le back, en réponse à
[bailleur-requirements.md](bailleur-requirements.md).

**Statut : validé** ([bailleur-agreement.md](bailleur-agreement.md)). Ce document est
maintenant le contrat. Avancement :

| Étape (§9) | État |
|---|---|
| 1. Bailleurs et mandats | ✅ **livrée** : routes des §6.1 et §6.2, `mandate` sur les biens, contrat de bail corrigé |
| 2. Relevés | ✅ **livrée** : routes du §6.3, `balance_due`, PDF, email au bailleur, verrou des mandats |
| 3. Portail | ✅ **livrée** : routes du §6.4, accès donné par l'agence, connexion et mot de passe oublié du bailleur |

**Ce que l'étape 1 précise par rapport à la proposition :**
- le téléphone est renvoyé **normalisé, sur 9 chiffres** (`620112233`), comme celui des
  locataires : les exemples de ce document ont été corrigés ;
- `GET /bailleurs?archived=only` (les archivés seuls) ou `?archived=with` (tous), comme vous
  le demandiez ; par défaut, les archivés sont exclus ;
- `PUT /bailleurs/{id}/restore` restaure un bailleur archivé ;
- un mandat porte un `status` calculé : `upcoming` (commence plus tard), `running`,
  `ended` ;
- `GET /properties/{id}/mandates` demande `properties.show` : qui voit un bien voit son
  historique de mandats ;
- la permission `bailleurs.access` est arrivée avec l'étape 3.

**Ce que l'étape 2 précise par rapport à la proposition :**
- la liste `GET /bailleurs/{id}/statements` sépare les mois **ouverts** (`open`, avec
  `can_close`) des relevés **clôturés** (`closed`) ;
- un relevé porte `covers_from` et `covers_until` : le premier mois ouvert reprend aussi
  les paiements saisis en retard, datés d'un mois déjà clôturé (§6.3) ;
- `totals.payable` = ce qu'il y a à reverser (`net` s'il est positif, sinon 0) ;
- en plus de `payments`, un relevé liste `refunds` (remboursements aux locataires à la
  résiliation) et `deposits_retained` (cautions retenues) ;
- `pdf_url` est une **route authentifiée** (`GET /bailleurs/{id}/statements/{period}/pdf`) :
  le relevé contient les revenus du bailleur, il n'a pas de lien public. Téléchargez-le avec
  le jeton (blob), comme les documents des biens ;
- `method` d'un reversement : `cash`, `bank_transfer`, `orange_money`, `mobile_money`,
  `cheque` ;
- `GET /bailleurs/{id}/adjustments` liste les ajustements pas encore comptés ;
- **un mandat compté par un relevé clôturé est verrouillé** : `PUT /mandates/{id}` répond
  422, et `PUT /mandates/{id}/end` refuse une date de fin antérieure à la dernière ligne
  comptée.

**Ce que l'étape 3 précise par rapport à la proposition :**
- `POST /bailleurs/{id}/access` accepte `{ "email" }` quand la fiche n'en a pas (il est
  alors enregistré sur la fiche). Sans email nulle part : 422 sur `email`. Un email déjà
  utilisé par un autre compte : 422 aussi ;
- la réponse contient `credentials: { login, password }` **une seule fois**, et `data` (la
  fiche, avec `has_access: true`). Les identifiants partent aussi par email ;
- l'identifiant du bailleur est **son email** (`login` de `POST /bailleur/login`) ;
- `POST /bailleur/login` répond `{ token, user: { id, email, bailleur: { id, full_name,
  telephone, agency: { id, name } } } }` ; `GET /bailleur/me` renvoie le même `user` ;
- `PUT /bailleur/password` attend `{ current_password, password, password_confirmation }` ;
- `POST /bailleur/forgot-password` `{ email }` et `POST /bailleur/reset-password`
  `{ email, token, password, password_confirmation }` : mêmes réponses que pour le
  personnel (§2.8 de `front-changes.md`), lien vers `/bailleur/reset-password` ;
- les notifications du bailleur passent par `GET /notifications` (type
  `releve_bailleur`, avec `statement_id` et `period`) ;
- un compte bailleur reçoit **403** sur le back-office et l'app mobile, un compte du
  personnel reçoit **403** sur `/bailleur/*` ; un accès retiré ou une fiche archivée
  donnent **403** « Votre accès a été retiré. Contactez votre agence. » ;
- `GET /bailleur/statements/{period}/pdf` télécharge le PDF avec le jeton du bailleur.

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
| `GET /bailleurs?search=&archived=&per_page=` | liste paginée (`meta` comme les autres listes), recherche sur le nom et le téléphone. `archived` : absent = actifs seuls, `only` = archivés seuls, `with` = tous |
| `POST /bailleurs` | crée la fiche |
| `GET /bailleurs/{id}` | la fiche, ses mandats (en cours et passés), ce qui reste à lui reverser |
| `PUT /bailleurs/{id}` | modifie la fiche |
| `PUT /bailleurs/{id}/restore` | restaure un bailleur archivé |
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
  "telephone": "620112233", "email": "i.camara@example.gn", "adresse": null,
  "default_commission_rate": 10, "notes": null,
  "has_access": true,
  "active_mandates_count": 2,
  "balance_due": 5220000,
  "archived_at": null,
  "mandates": [ …dans le détail seulement, au format de §6.2, avec "property": { id, name, code }… ]
}
```
`balance_due` est le total des relevés clôturés qui n'ont pas encore été reversés : il
arrive avec l'étape 2.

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
  "id": 14, "property_id": 3, "commission_rate": 10, "starts_on": "2026-01-01", "ends_on": null,
  "status": "running", "charges_to_bailleur": false,
  "bailleur": { "id": 8, "full_name": "Ibrahima Camara", "telephone": "620112233", "archived_at": null }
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
| `GET /bailleurs/{id}/statements/2026-12/pdf` | le PDF d'un relevé clôturé (avec le jeton) |
| `GET /bailleurs/{id}/adjustments` | les ajustements pas encore comptés |
| `POST /bailleurs/{id}/adjustments` avec `{ "amount", "label", "date", "property_id" }` | ajoute un ajustement au prochain relevé ouvert. `amount` négatif pour une déduction ; `date` par défaut aujourd'hui ; `property_id` facultatif, mais un bien de ce bailleur |
| `DELETE /adjustments/{id}` | retire un ajustement, tant que son relevé n'est pas clôturé |

La liste des relevés :
```json
{
  "open": [
    { "period": "2027-01", "status": "draft", "can_close": false },
    { "period": "2026-12", "status": "draft", "can_close": true }
  ],
  "closed": [
    { "period": "2026-11", "status": "paid", "number": "REL-2026-00031", "net": 4870000,
      "payable": 4870000, "closed_at": "2026-12-02T09:14:00+00:00", "paid_at": "2026-12-05" }
  ]
}
```
- Seul le **plus ancien** mois ouvert reprend les lignes en retard : affichez les autres
  comme des brouillons indicatifs.
- Clôturer un mois alors qu'un plus ancien est ouvert **couvre les deux** : le plus
  ancien n'aura pas de relevé à part. Proposez de clôturer dans l'ordre.

Un relevé :
```json
{
  "bailleur": { "id": 8, "full_name": "Ibrahima Camara" },
  "period": "2026-12",
  "covers_from": "2026-12-01",
  "covers_until": "2026-12-31",
  "status": "closed",
  "number": "REL-2027-00001",
  "closed_at": "2027-01-02T09:14:00+00:00",
  "paid": null,
  "properties": [
    {
      "property": { "id": 3, "name": "Résidence Nongo Privilège", "code": "RAT-RES-0003" },
      "commission_rate": 10,
      "charges_to_bailleur": false,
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
    "net": 4870000, "payable": 4870000
  },
  "payments": [
    { "paid_at": "2026-12-05", "property_id": 3, "unit_code": "RAT-APP-0003-04", "tenant": "Awa Diallo",
      "due_date": "2026-12-05", "amount": 1450000, "rent": 1450000, "charges": 0,
      "commission": 145000, "receipt_number": "QUI-2026-00512" }
  ],
  "refunds": [],
  "deposits_retained": [],
  "pdf_url": "https://api.galyimmo.com/api/v1/bailleurs/8/statements/2026-12/pdf"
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

`GET /bailleur/properties` :
```json
[
  {
    "property": { "id": 3, "name": "Résidence Nongo Privilège", "code": "RAT-RES-0003",
                  "type": "Résidence", "address": "Nongo, près du marché" },
    "mandate": { "commission_rate": 10, "charges_to_bailleur": false,
                 "starts_on": "2026-06-01", "ends_on": null },
    "units": [
      { "id": 21, "unit_code": "RAT-APP-0003-04", "unit_number": "APT-004", "type": "Appartement",
        "status": "rented",
        "lease": { "tenant": "Awa Diallo", "rent": 1450000, "charges": 0,
                   "starts_on": "2026-03-01", "ends_on": "2027-02-28" } },
      { "id": 22, "unit_code": "RAT-APP-0003-05", "unit_number": "APT-005", "type": "Appartement",
        "status": "available", "lease": null }
    ]
  }
]
```
- les unités **vacantes** sont là, avec leur seul statut (`lease: null`), comme vous le
  demandiez ;
- `ends_on` d'un bail est son **dernier jour couvert** ;
- `GET /bailleur/statements` a le format des relevés clôturés de §6.3 (`closed`), sans
  les mois ouverts.

Le portail ne montre que les relevés clôturés, parce qu'un brouillon peut encore changer :
le bailleur ne doit jamais voir un chiffre qui bougera ensuite (404 sur un mois non
clôturé).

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

Vous aviez répondu aux trois questions (accord sur la structure, règles par défaut, portail
dans l'application Angular) dans [bailleur-agreement.md](bailleur-agreement.md). Les trois
étapes sont livrées : ce document est le contrat à suivre, et les encadrés en tête disent
ce qui a été précisé en codant.

Par où commencer, dans l'ordre :
1. l'écran **Bailleurs** et le bloc **mandat** sur la fiche d'un bien (§6.1, §6.2) ;
2. l'onglet **Relevés** de la fiche d'un bailleur : brouillon, clôture, reversement,
   ajustements, PDF (§6.3) ;
3. les boutons d'**accès** sur la fiche, puis la section **`/bailleur/...`** du portail
   (§6.4).

Si un point ne colle pas à vos écrans, écrivez-le dans un fichier `bailleur-feedback.md` :
on ajuste avant que vous ne codiez dessus.
