# Changements de l'API à reporter dans le back-office Angular

**Période :** décembre 2026, branches `chore/docker-dev-setup` → `refactor/identity-module`.
**Ce qui ne change pas :** les URL et les méthodes HTTP de l'API, sauf une exception
signalée plus bas (`/locations/{id}` en PUT, PATCH et DELETE).

Ce document liste ce que le front doit adapter, écran par écran. La traduction des statuts
en anglais, plus ancienne, est décrite à part dans [status-migration.md](status-migration.md).

Légende :
- 🔴 **cassant** : le front actuel ne fonctionne plus tant qu'il n'est pas adapté ;
- 🟠 **à gérer** : nouvelle erreur ou nouveau cas à afficher ;
- 🟢 **nouveau** : champ ou possibilité à exploiter, sans obligation.

---

## 1. Règles communes à toute l'API

### 1.1 Format des erreurs

| Code | Cas | Corps de la réponse |
|---|---|---|
| 401 | pas de jeton, ou jeton invalide | `{ "message": "Unauthenticated." }`, toujours en JSON |
| 403 | accès refusé | `{ "success": false, "message": "…" }` (voir 1.2) |
| 404 | ressource absente **ou appartenant à une autre agence** | `{ "success": false, "message": "Ressource introuvable." }` |
| 422 | erreur de validation | `{ "message": "…", "errors": { "champ": ["…"] } }` |
| 422 | règle métier refusée | `{ "success": false, "message": "…" }`, **sans** `errors` |

🟠 **Une règle métier refusée renvoie un 422 sans `errors`.** Le front doit donc afficher
`message` quand `errors` est absent. Exemples : bien non supprimable, statut interdit,
montant trop élevé. Les messages sont déjà en français et peuvent être affichés tels quels.

🟠 **Les données d'une autre agence répondent 404.** Avant, certaines routes répondaient
403 ou 500.

### 1.2 Les 403 à traiter globalement (intercepteur HTTP)

Ces 403 peuvent arriver sur **n'importe quelle route** du back-office. Il vaut mieux les
traiter une seule fois, dans un intercepteur.

| Message | Cause | Que faire côté front |
|---|---|---|
| `Ce compte utilisateur a été suspendu.` / `… rejeté.` | le compte a été suspendu pendant la session. **Le jeton est supprimé côté serveur** | 🔴 déconnecter l'utilisateur et renvoyer vers l'écran de connexion avec ce message |
| `Votre agence est en attente d'approbation.` | agence `pending` | 🔴 afficher un écran d'attente (voir 2.2) |
| `L'inscription de votre agence a été refusée.` | agence `rejected` | idem |
| `Votre agence est bloquée. Contactez GalyImmo.` | agence `blocked` | idem |
| `Accès réservé à l'agence. Utilisez l'application mobile.` | un compte locataire sur le back-office | déconnecter |

Les trois réponses liées au statut de l'agence contiennent en plus
`"structure_status": "pending" | "rejected" | "blocked"`. Le front peut s'en servir
pour choisir l'écran à afficher.

### 1.3 Téléphones

Tous les numéros (personnel, locataires, profil) sont **enregistrés au format 9 chiffres**
(`621000001`). L'API accepte `621 00 00 01`, `+224 621 00 00 01` ou `00224…`, et les
normalise. Un numéro déjà utilisé par **n'importe quel compte** donne un 422 avec le
message `Ce numéro de téléphone est déjà utilisé par un autre compte.`

---

## 2. Connexion, inscription, profil

### 2.1 Connexion (`POST /login`)

- 🟠 **Un compte locataire est refusé** (403 : `Les locataires se connectent depuis
  l'application mobile.`).
- Le jeton d'un membre d'agence est toujours limité à son agence. Le front n'a rien à faire
  de ce côté.

### 2.2 Agence non approuvée

Tant que son agence n'est pas approuvée, un utilisateur peut :
- se connecter, appeler `GET /me` et `POST /logout` ;
- voir et modifier son profil (`/profile`) ;
- voir et modifier **sa propre agence** (`GET` et `PUT /structures/{id}`) ;
- lire ses notifications.

🔴 Toutes les autres routes répondent 403 (voir 1.2). Il faut un **écran « Agence en
attente / refusée / bloquée »** qui ne charge pas le tableau de bord.

### 2.3 Inscription (`POST /inscription`)

Le format de la requête ne change pas. Le compte créé devient automatiquement le
**propriétaire** de l'agence (`droit: "admin"`, rôle `proprietaire`). L'agence est créée
`pending` : après inscription et connexion, on arrive sur l'écran d'attente.

### 2.4 Profil (`/profile`)

- 🟠 `telephone`, `genre`, `adresse`, `ville` et `pays` **ne peuvent plus être vidés**
  (422). Avant, la requête plantait (500).
- Le téléphone est normalisé et doit être unique (voir 1.3).
- 🟠 **Changer le mot de passe** (`PUT /profile/password`) :
  - un mauvais mot de passe actuel donne un 422 sur `current_password`
    (`Le mot de passe actuel est incorrect.`) ;
  - le nouveau mot de passe doit faire au moins 8 caractères ;
  - 🟢 **toutes les autres sessions sont coupées**. La session en cours reste
    connectée. On peut l'indiquer à l'utilisateur.

---

## 3. Personnel, rôles, permissions (`/users`, `/roles`, `/permissions`)

### 3.1 Création d'un membre (`POST /users`)

🔴 **La création plantait toujours (500).** Elle fonctionne maintenant, mais demande deux
champs de plus :

| Champ | Statut |
|---|---|
| `prenom`, `nom`, `email` | obligatoires (inchangé) |
| `telephone` | **obligatoire** (avant : facultatif) |
| `genre` | **nouveau, obligatoire** : `Masculin` ou `Feminin` |
| `pays`, `ville`, `adresse` | 🟢 nouveaux, facultatifs (par défaut : Guinée, Conakry, « Non spécifiée ») |
| `roles[]`, `permissions[]` | facultatifs (identifiants) |

Le membre est créé avec `droit: "user"`. Son identifiant de connexion est son email, et
son mot de passe lui est envoyé par email.

### 3.2 Liste et modification

- 🟠 **`/users` ne montre plus les locataires**, seulement le personnel. Le `GET`, le
  `PUT` ou le `DELETE` d'un locataire par `/users/{id}` répond 404. Les locataires se
  gèrent par `/locataires`.
- 🟢 `PUT /users/{id}` accepte aussi `genre`, `pays`, `ville` et `adresse`.
- Suspendre un membre (`status: "suspended"`) **le déconnecte immédiatement** de tous ses
  appareils.

### 3.3 Rôles et permissions attribuables

- 🟠 Dans `roles[]`, seuls sont acceptés les rôles `proprietaire`, `gestionnaire`, `agent`
  et les rôles créés par l'agence elle-même. Un autre identifiant donne un 422 sur
  `roles.N` : `Ce rôle n'existe pas ou ne peut pas être attribué.`
- 🟠 Dans `permissions[]`, seules sont acceptées les permissions renvoyées par
  `GET /permissions`. Un autre identifiant donne un 422 sur `permissions.N`.
- 🟠 Une agence ne peut pas créer un rôle nommé `super-admin` ou `locataire`
  (422 sur `name`).
- 🟢 **Conseil :** pour remplir les listes déroulantes, utiliser uniquement
  `GET /roles` et `GET /permissions`. Elles contiennent exactement ce qui est accepté.

> ⚠️ Les permissions ne sont **pas encore vérifiées** sur les routes : un `agent` peut tout
> faire dans son agence. C'est le prochain chantier du back. Le front peut déjà masquer
> des boutons selon les permissions de `GET /me`.

---

## 4. Agences et contenu du site public (super admin)

| Route | Accès |
|---|---|
| `GET /structures`, `POST /structures`, `DELETE /structures/{id}` | 🔴 **super admin uniquement** (403 pour une agence) |
| `GET /structures/stats`, `PUT /structures/{id}/plan`, `PUT /structures/{id}/status` | 🔴 super admin uniquement |
| `GET` et `PUT /structures/{id}` | une agence voit et modifie **la sienne** ; celle d'une autre répond 404 |
| `PUT /structures/{id}` avec `plan` envoyé par une agence | le `plan` est **ignoré sans erreur** : seul le super admin change l'abonnement |
| `POST`, `PUT`, `DELETE /property-types` | 🔴 super admin uniquement (la lecture reste ouverte) |
| `/faqs`, `/testimonials`, `/teams`, `/site-parameters` (back-office) | 🔴 **super admin uniquement**. Le site public continue de lire via `/public/*` |

👉 Côté front, il faut **masquer ces menus** pour un utilisateur d'agence. Un super admin
se reconnaît à `structure_id: null` dans `GET /me`.

---

## 5. Biens et unités (`/properties`, `/units`)

### 5.1 Création et modification d'un bien

- 🟠 **`structure_id` est ignoré** pour un utilisateur d'agence : le bien est toujours
  créé dans son agence. Seul un super admin le choisit.
- 🟠 **`has_units` est ignoré** : le **type** du bien décide s'il est simple (une seule
  unité principale) ou divisé (plusieurs unités). Le front peut le déduire de
  `property_type.can_have_units`.
- 🟠 `primary_unit` (bien simple) n'accepte que les champs de détail de l'unité (loyer,
  pièces, surface…). Les champs `status`, `property_id` et `is_primary` sont ignorés.
- 🟠 Nouvelles erreurs 422 (règles métier, voir 1.1) :

| Message | Cas |
|---|---|
| `Ce type de bien ne se loue pas.` | statut `for_rent` sur un type non louable (terrain), ou sur un bien divisé (on loue ses unités, pas l'immeuble entier) |
| `Ce type de bien ne se vend pas.` | statut `for_sale` sur un type non vendable |
| `Impossible de changer un bien simple en bien divisé : supprimez-le et recréez-le avec le bon type.` | changement de type qui change la nature du bien (et l'inverse) |

- Un **terrain** (type non louable) n'a pas d'unité principale.

### 5.2 Statuts

- 🟠 Le statut d'unité **`rented` ne se choisit pas à la main** : il est posé à la
  signature d'un bail et retiré à la résiliation. Le front doit le retirer des listes de
  choix.
  - Le passer à la main donne un 422 : `Le statut « loué » suit les baux : …`.
  - Changer le statut d'une unité louée donne un 422 : `Cette unité est louée : son statut
    suit le bail en cours.`
  - Pour éviter de bloquer le formulaire d'édition, `PUT /units/{id}` accepte encore
    `rented` s'il est renvoyé **tel quel**.
- 🟠 Les changements de statut d'un bien suivent des transitions autorisées. Une
  transition interdite donne un 422 au format `StatusChangeResource`, avec l'erreur dans
  `data.errors.status`.

### 5.3 Unités

- 🟠 Ajouter une 2ᵉ unité à un bien simple donne un 422 : `Un bien simple n'a qu'une
  unité : choisissez un type de bien divisible en unités.`
- 🟠 Le `unit_type_id` d'une unité doit être un type **sans unités** (pas d'immeuble dans
  un immeuble). Sinon : 422 de validation.
- 🟠 Une unité, une photo ou un document sur le bien d'une autre agence donne un 422 sur
  `property_id` ou `unite_location_id`.
- 🟢 `location_history` (fiche d'une unité) affiche maintenant les **dates de début et de
  fin, et le loyer**, y compris pour les baux résiliés (`status: "terminated"`). Avant,
  ces champs étaient vides.

### 5.4 Suppression

| Message (422) | Cas |
|---|---|
| `Impossible de supprimer ce bien : un bail y est en cours.` | bien avec un bail en cours |
| `Impossible de supprimer ce bien car il contient des unités` | bien divisé qui a encore des unités |
| `C'est l'unité principale d'un bien simple : supprimez le bien.` | suppression de l'unité principale |
| `Impossible de supprimer une unité louée : résiliez d'abord son bail.` | suppression d'une unité louée |

### 5.5 Documents d'un bien (titre foncier, plans…)

- 🔴 **Les documents sont sur un disque privé.** L'`url` d'un document pointe maintenant
  vers `GET /api/v1/properties/documents/{id}/download`, une route qui **exige le jeton**.
  **Un simple `<a href>` ne fonctionne plus.** Il faut télécharger le fichier avec
  `HttpClient` (`responseType: 'blob'`), puis l'ouvrir ou l'enregistrer.
- 🟠 Ajouter un document au bien d'une autre agence donne maintenant un **422** sur
  `property_id` (avant : 403).
- 🟢 La réponse d'un ajout (`POST /properties/documents`) a la même forme que les
  documents d'un bien : `id`, `type`, `type_label`, `title`, `original_name`, `file_size`,
  `mime_type`, `url`, `issue_date`, `expiry_date`, `is_public`, `is_validated`. Le
  `file_path` interne n'est plus renvoyé.
- 🟢 `is_public: true` = document **partagé avec les locataires** du bien (visible dans
  l'app mobile). Par défaut, un document n'est pas partagé. On peut l'expliquer dans le
  formulaire, par exemple avec une case « Partager avec les locataires ».
- La suppression d'un document est réversible côté serveur : le fichier est conservé.

---

## 6. Locataires (`/locataires`)

- 🟠 **L'email est facultatif.** Sans email, le locataire se connecte à l'app mobile avec
  son **téléphone**.
- 🔴 **Création sans email :** la réponse contient un bloc d'identifiants à **afficher une
  seule fois à l'agent**, qui les remet au locataire :
  ```json
  {
    "success": true,
    "message": "Locataire créé avec succès. Remettez-lui ses identifiants de connexion à l'application mobile.",
    "data": { … },
    "credentials": { "login": "621000001", "password": "Xy7…" }
  }
  ```
  Le mot de passe n'est plus jamais récupérable ensuite. Il faut un affichage clair, avec
  un bouton « copier ». Avec un email, il n'y a pas de bloc `credentials` : les
  identifiants partent par email.
- 🟠 Téléphone normalisé et unique (voir 1.3). L'email doit aussi être unique sur toute la
  plateforme.
- Modifier l'email ou le téléphone d'un locataire met aussi à jour son identifiant de
  connexion (email s'il en a un, sinon téléphone).
- Archiver un locataire lui coupe l'accès à l'app mobile.

---

## 7. Baux (`/locations`)

- 🔴 **`PUT`, `PATCH` et `DELETE /locations/{id}` n'existent plus** (405). Ces routes
  n'avaient jamais eu de code derrière et renvoyaient 500. La résiliation se fait
  toujours par `DELETE /locations/{id}/terminate`.
- 🟠 Créer un bail avec le locataire d'une autre agence donne un 422 sur `locataire_id`.
- 🟠 Créer un bail sur une unité non louable donne un 422 : `Ce bien ne se loue pas (voir
  son type).` Sur une unité indisponible : `Cette unité n'est pas disponible pour la
  location.`
- 🟢 **`financial_summary`** dans un bail :
  ```json
  { "expected_rent": 1200000, "total_paid": 300000, "balance_due": 900000, "overdue": 100000 }
  ```
  `overdue` = ce qui est **dû à ce jour** (échéances passées non payées). C'est la bonne
  valeur pour une alerte « en retard ». `balance_due`, lui, inclut les mois à venir.
- 🟠 **La résiliation** annule les échéances futures. Le mois en cours reste dû en
  entier. Le remboursement porte sur ce qui a été **payé d'avance** pour les mois
  annulés. Un bail résilié disparaît de `GET /locations`, mais ses factures et ses
  paiements restent visibles par l'agence, et dans l'historique de l'unité.

---

## 8. Factures et paiements (`/factures`) : changement de modèle

🔴 **C'est le changement le plus important.** Avant, un bail avait **une seule facture**
pour toute sa durée. Maintenant, il a **une facture par échéance**, chaque mois, à la
date anniversaire de l'entrée. Toutes les échéances sont créées à la signature (et au
renouvellement).

### 8.1 Liste et détail des factures

- 🔴 Un bail de 12 mois a **12 factures**. Les listes et les totaux du front doivent en
  tenir compte : grouper par bail, filtrer par période, etc.
- 🟠 Nouvelle valeur de `status` : **`cancelled`** (échéance annulée par une résiliation).
  Les valeurs possibles sont donc `unpaid`, `partial`, `paid` et `cancelled`.
- Champs d'une facture : `id`, `reference`, `contract_id`, `amount`, `paid_amount`,
  `balance_due`, `date_echeance`, `period_start`, `period_end`, `status`, `type`,
  `description`, `payments[]`.
- 🟢 Dans `payments[]`, **`allocated_amount`** = la part de ce paiement affectée à
  **cette** facture. Un paiement peut régler plusieurs échéances : son `amount` total est
  alors plus grand que `allocated_amount`.

### 8.2 Enregistrer un paiement de loyer (`POST /factures` ou `POST /locations/{id}/payments`)

- 🔴 **Seul le montant compte.** L'API l'affecte automatiquement aux **plus anciennes**
  échéances impayées. Les dates de période envoyées sont acceptées mais **ignorées**. Le
  formulaire peut se limiter à : bail, montant, méthode, date de paiement, notes.
- 🟠 Un montant **supérieur au reste dû sur le bail** donne un 422 : `Le montant versé
  (…) dépasse le reste dû sur ce bail (…).`
- `notes` est facultatif.

### 8.3 Reçus (quittances)

- 🟢 **Chaque paiement produit un reçu PDF numéroté** (`QUI-2026-00042`). Le locataire est
  prévenu dans l'app, et par email s'il en a un.
- Les champs `receipt_number` et `receipt_url` sont présents dans la réponse d'un paiement
  et dans les `payments[]`. Avant, un paiement de loyer ordinaire n'avait pas de reçu.
- Le PDF détaille les mois réglés.

### 8.4 Formats

- 🟠 `paid_at` d'un paiement est renvoyé au format `"2026-02-01 00:00:00"` (avant :
  `"2026-02-01"`). C'est le même format que dans `GET /factures/{id}`.
- 🟠 `contract_id` est toujours un **entier** (avant : parfois une chaîne `"15"`).

### 8.5 Envoi des factures

- `POST /factures/send-bulk` n'envoie plus qu'aux locataires **de l'agence**, et ignore
  les baux résiliés. Avant, il plantait dès que plusieurs agences existaient.

---

## 9. Récapitulatif : par où commencer

| Priorité | Écran | Tâche |
|---|---|---|
| 1 | Intercepteur HTTP | 403 suspendu → déconnexion ; 403 agence → écran d'attente ; 404 « Ressource introuvable. » ; 422 avec ou sans `errors` |
| 2 | Factures et paiements | une facture par échéance, statut `cancelled`, formulaire de paiement réduit au montant, 422 de trop-perçu, liens vers les reçus |
| 3 | Locataires | email facultatif, affichage unique des `credentials` |
| 4 | Personnel | `telephone` et `genre` obligatoires, listes de rôles et de permissions depuis l'API, plus de locataires dans la liste |
| 5 | Documents des biens | téléchargement avec le jeton (blob) au lieu d'un lien |
| 6 | Biens et unités | `has_units` déduit du type, statut `rented` retiré des choix, messages 422 |
| 7 | Menus | masquer agences, catalogue des types et contenu du site public pour les agences |
| 8 | Baux | `financial_summary.overdue`, plus de PUT/DELETE `/locations/{id}` |
