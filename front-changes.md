# API du back-office Angular

**Période :** décembre 2026, branches `chore/docker-dev-setup` → `feature/landlords`.
**Pour qui :** le développeur du back-office. Le site vitrine a son propre guide :
[front-showcase.md](front-showcase.md), l'app mobile le sien : [front-mobile.md](front-mobile.md).
**Ce qui ne change pas :** les URL et les méthodes HTTP de l'API, sauf une exception
signalée plus bas (`/locations/{id}` en PUT, PATCH et DELETE).

Ce document décrit, écran par écran, **le contrat complet** des routes du back-office :
payload, réponses, erreurs et règles. **Ne suppose pas que le front actuel connaît déjà la
logique de l'API** : chaque section est à suivre telle quelle, et les marques 🔴 🟠 🟢
signalent ce qui a changé. Toutes les URL sont relatives à `/api/v1`. N'est pas encore
décrit en détail : les demandes de contact (à venir). La traduction des statuts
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
| `Votre agence est en attente d'approbation.` | agence `pending` | 🔴 afficher un écran d'attente (voir 2.3) |
| `L'inscription de votre agence a été refusée.` | agence `rejected` | idem |
| `Votre agence est bloquée. Contactez GalyImmo.` | agence `blocked` | idem |
| `Accès réservé à l'agence. Utilisez l'application mobile.` | un compte locataire sur le back-office | déconnecter |
| `Vous n'avez pas la permission d'effectuer cette action.` | le rôle de l'utilisateur ne permet pas cette action (voir 3.5) | afficher le message ; ne **pas** déconnecter |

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

### 2.1 Connexion : `POST /login` (public)

```json
{ "login": "awa.diallo@agence.gn", "password": "…", "device_name": "back-office" }
```

| Champ | Obligatoire | Règle |
|---|---|---|
| `login` | oui | l'identifiant du compte : **l'email** pour un membre du personnel |
| `password` | oui | |
| `device_name` | oui | nom libre de l'appareil (sert à nommer le jeton), par exemple `back-office` |

**Réponse 200** :
```json
{ "success": true, "token": "12|Xyz…", "user": { …utilisateur, voir 2.6… } }
```
Le jeton s'envoie ensuite sur chaque requête : `Authorization: Bearer 12|Xyz…`. 🟠 Il
**périme après 30 jours sans utilisation** (chaque requête repousse la limite). Il est
aussi coupé par la déconnexion, un changement de mot de passe, une suspension ou la
suppression de l'agence. Dans tous ces cas, l'API répond **401** : l'intercepteur doit
renvoyer vers l'écran de connexion.

🟢 `user` contient maintenant **exactement la même chose que `GET /me`** : les rôles,
toutes les permissions (avant, la liste était vide à la connexion) et `structure`, l'agence
avec son `status`. Le front peut donc choisir, dès la connexion, entre le tableau de bord
et l'écran « agence en attente » (2.3), sans attendre un 403.

**Erreurs** :
- 422 sur `login` : `Les identifiants fournis sont incorrects.` (même message si le compte
  n'existe pas) ;
- 403 `Ce compte utilisateur a été suspendu.` / `Ce compte utilisateur a été rejeté.` ;
- 🟠 403 `Les locataires se connectent depuis l'application mobile.` : un compte locataire
  n'entre jamais dans le back-office ;
- 🟠 403 `Votre agence a été supprimée. Contactez GalyImmo.` ;
- 🟠 **429** `Trop de tentatives pour cet identifiant. Réessayez dans une minute.` après 5
  échecs en une minute sur le même identifiant (20 par minute depuis une même adresse).
  Afficher le message tel quel et désactiver le bouton un moment.

**Pourquoi ces limites** : sans elles, on pouvait essayer des mots de passe sans fin sur un
compte. La limite ne dure qu'une minute, pour ne pas bloquer un vrai utilisateur.

Un membre d'agence reçoit un jeton **limité à son agence** : il ne voit jamais les données
d'une autre agence (elles répondent 404). Rien à faire côté front.

### 2.2 Session : `GET /me`, `POST /logout`

- `GET /me` → `{ "success": true, "user": { … } }`, avec `roles` (objets), `permissions`
  (liste de noms, rôles compris) et 🟢 `structure` (l'agence, avec `status` ; `null` pour
  un super admin). C'est **la** source pour savoir quoi afficher (3.5).
  - un **super admin** se reconnaît à `structure_id: null` ;
  - `user.status` : `active`, `suspended`… ;
  - `user.droit` : `admin` (propriétaire inscrit), `user` (personnel ajouté).
- `POST /logout` → `{ "success": true, "message": "Déconnecté avec succès." }`. Seul le
  jeton de la requête est supprimé : les autres appareils restent connectés.

### 2.3 Agence non approuvée

Une agence est créée `pending` (2.4) et ne travaille qu'une fois `approved` par le super
admin (section 4). Tant qu'elle n'est pas approuvée, ses utilisateurs peuvent :
- se connecter, appeler `GET /me` et `POST /logout` ;
- voir et modifier leur profil (2.5) ;
- voir et modifier **leur propre agence** (`GET` et `PUT /structures/{id}`) ;
- lire leurs notifications (2.7).

🔴 Toutes les autres routes répondent 403 (voir 1.2), avec `structure_status`. Il faut un
**écran « Agence en attente / refusée / bloquée »** qui ne charge pas le tableau de bord.
🟢 Le statut se lit directement dans `user.structure.status`, à la connexion comme dans
`GET /me`.

🟢 Une agence **supprimée** par la plateforme répond 403 avec `structure_status: "deleted"`
(« Votre agence a été supprimée. Contactez GalyImmo. »), et ses sessions sont coupées : le
même écran peut l'afficher.

🟢 **Le propriétaire est prévenu** dans l'app et par email quand l'agence est approuvée,
refusée, bloquée ou débloquée (notification `statut_agence`, avec `status`). L'écran
d'attente peut donc dire : « Vous recevrez un email dès que votre agence sera validée. »

### 2.4 Inscription d'une agence : `POST /inscription` (public, `multipart/form-data`)

Le formulaire crée **l'agence et son propriétaire** en une fois :

| Champ | Obligatoire | Règle |
|---|---|---|
| `user[prenom]`, `user[nom]` | oui | texte, 255 max |
| `user[telephone]` | oui | unique sur la plateforme (1.3) |
| `user[login]` | oui | identifiant de connexion, unique. **Mettre l'email** : c'est ce que le personnel saisit pour se connecter |
| `user[email]` | oui | email unique |
| `user[password]`, `user[password_confirmation]` | oui | 8 caractères au moins, identiques |
| `user[pays]`, `user[ville]`, `user[adresse]` | oui | texte |
| `user[genre]` | oui | `Masculin` ou `Feminin` |
| `structure[name]` | oui | nom de l'agence |
| `structure[cover]` | oui | image, 5 Mo max |
| `structure[logo]` | non | image, 5 Mo max |
| `structure[plan]` | oui | `freemium` ou `premium` |
| `structure[description]` | non | texte |
| `structure[site_web]`, `structure[facebook]` | non | URL complètes (`https://…`) |

**Réponse 201** : `{ "success": true, "message": "Inscription réussie. Veuillez attendre l'approbation de votre compte.", "data": { "user": {…}, "structure": {…} } }`.

- Le compte créé est le **propriétaire** de l'agence (`droit: "admin"`, rôle `proprietaire`).
- L'agence est `pending` : après connexion, on arrive sur l'écran d'attente (2.3).
- Aucun jeton n'est renvoyé : enchaîner avec `POST /login`.
- 🟢 Les super admins sont prévenus de la nouvelle inscription (notification
  `nouvelle_agence`, avec `structure_id`, et un email).
- 🟠 **429** `Trop d'inscriptions depuis cette adresse. Réessayez plus tard.` au-delà de 3
  inscriptions par heure depuis la même adresse, contre la création d'agences en masse.

### 2.5 Profil de l'utilisateur connecté : `/profile`

- `GET /profile` → `{ "success": true, "data": { …utilisateur… } }`.
- `PUT /profile` (`multipart/form-data` si un avatar est envoyé) : seuls les champs envoyés
  changent.

| Champ | Règle |
|---|---|
| `prenom`, `nom` | texte, 255 max |
| `email` | email unique |
| `telephone` | 🟠 **ne peut pas être vidé**, normalisé et unique (1.3) |
| `genre` | 🟠 ne peut pas être vidé : `Masculin` ou `Feminin` |
| `adresse`, `ville`, `pays` | 🟠 ne peuvent pas être vidés |
| `description` | texte, peut être vide |
| `avatar` | image, 2 Mo max |

Réponse : `{ "success": true, "message": "Profil mis à jour avec succès.", "data": { … } }`.

- `PUT /profile/password` :
  ```json
  { "current_password": "…", "password": "…", "password_confirmation": "…" }
  ```
  - 422 sur `current_password` : `Le mot de passe actuel est incorrect.` ;
  - 422 sur `password` : 8 caractères au moins, confirmation identique ;
  - réponse : `{ "success": true, "message": "Mot de passe modifié avec succès." }` ;
  - 🟢 **toutes les autres sessions sont coupées**, la session en cours reste connectée.
    On peut l'indiquer à l'utilisateur.

### 2.6 Un utilisateur dans les réponses

| Champ | Sens |
|---|---|
| `id`, `prenom`, `nom`, `full_name` | |
| `email`, `telephone`, `login` | `login` = identifiant de connexion |
| `genre`, `pays`, `ville`, `adresse`, `description` | |
| `avatar` | URL complète, ou `null` |
| `droit` | `admin` (propriétaire inscrit) ou `user` |
| `status` | `active` ou `suspended` (et `rejected` pour d'anciens comptes) |
| `structure_id` | agence ; `null` = super admin |
| `roles` | rôles (objets `{ id, name, … }`) |
| `permissions` | noms des permissions, rôles compris (`["locations.create", …]`) |
| `created_at`, `updated_at` | |

### 2.7 Notifications : `/notifications`

- `GET /notifications?per_page=20` → `{ "success": true, "non_lues": 3, "data": [ … ], "meta": { current_page, last_page, per_page, total } }`.
  Une notification : `id`, `type`, `sujet`, `message`, `data` (tout le contenu, dont
  l'identifiant du bail ou de la facture concernée), `lu` (booléen), `lu_at`, `created_at`.
- `PUT /notifications/{id}/read` → marque comme lue ; `PUT /notifications/read-all` → toutes.
- Types envoyés au personnel : rappels de loyer (récapitulatif par agence), fin de bail
  (`fin_de_bail`, section 7.3 bis), remboursement à faire après une résiliation,
  🟢 `statut_agence` (au propriétaire : agence approuvée, refusée, bloquée ou débloquée).
- 🟢 Type envoyé aux super admins : `nouvelle_agence` (une agence attend leur approbation ;
  `data.structure_id` mène à sa fiche).

### 2.8 🟢 Mot de passe oublié (nouveau)

Deux écrans publics à créer :

1. **« Mot de passe oublié »** (lien sous le formulaire de connexion) :
   `POST /forgot-password` avec `{ "email": "…" }`. La réponse est **toujours** un 200
   avec le même message, que le compte existe ou non : l'afficher tel quel.
   Un 429 veut dire « trop de demandes, réessayez dans une minute ».
2. **Page `/reset-password`** : c'est la cible du lien envoyé par email
   (`http://localhost:4200/reset-password?token=…&email=…`). Elle lit `token` et `email`
   dans l'URL, demande le nouveau mot de passe deux fois, puis envoie
   `POST /reset-password` avec `{ "email", "token", "password", "password_confirmation" }`.
   - 200 : rediriger vers la connexion (toutes les sessions ont été coupées) ;
   - 422 sur `token` (« Ce lien est invalide ou a expiré… ») : proposer de refaire une demande ;
   - 422 sur `password` : au moins 8 caractères, confirmation identique.

Le lien est valable 60 minutes et ne sert qu'une fois. Un compte suspendu ou d'une agence
bloquée ne reçoit rien (la réponse reste la même). L'adresse du front utilisée dans le
lien vient de `FRONTEND_URL` dans le `.env` de l'API : la changer pour la prod.

---

## 3. Personnel, rôles, permissions (`/users`, `/roles`, `/permissions`)

Toutes ces routes demandent une agence approuvée (2.3) et une permission (3.5).

### 3.1 Liste et détail du personnel

- `GET /users?per_page=15` (`users.index`) → `{ "success": true, "data": [ …utilisateurs (2.6)… ], "meta": { current_page, last_page, per_page, total } }`,
  du plus récent au plus ancien.
- `GET /users/{id}` (`users.show`) → `{ "success": true, "data": { … } }`.
- 🟠 **`/users` ne contient que le personnel de l'agence**, jamais les locataires : un
  locataire par `/users/{id}` répond 404. Les locataires se gèrent par `/locataires`
  (section 6).

### 3.2 Ajouter un membre : `POST /users` (`users.create`)

```json
{
  "prenom": "Awa", "nom": "Diallo", "email": "awa@agence.gn", "telephone": "621000001",
  "genre": "Feminin", "roles": [3], "permissions": []
}
```

| Champ | Obligatoire | Règle |
|---|---|---|
| `prenom`, `nom` | oui | texte, 255 max |
| `email` | oui | unique : c'est aussi son identifiant de connexion |
| `telephone` | 🔴 **oui** | normalisé, unique (1.3) |
| `genre` | 🔴 **oui** | `Masculin` ou `Feminin` |
| `pays`, `ville`, `adresse` | non | par défaut : Guinée, Conakry, « Non spécifiée » |
| `roles[]` | 🔴 **oui**, au moins un | identifiants de rôles attribuables (3.4) |
| `permissions[]` | non | identifiants de permissions **en plus** de celles des rôles (3.4) |

**Réponse 201** : `{ "success": true, "message": "Utilisateur créé avec succès. Un email de bienvenue a été envoyé.", "data": { … } }`.
Le membre est créé `active`, avec `droit: "user"` ; **son mot de passe lui est envoyé par
email** (le front ne le voit jamais).

### 3.3 Modifier, suspendre, supprimer

- `PUT /users/{id}` (`users.update`) : les mêmes champs que la création, tous facultatifs,
  plus `status` (`active` ou `suspended`). Envoyer `roles` **remplace** tous ses rôles
  (au moins un) ; idem pour `permissions`.
  - changer `status` demande **en plus** la permission `users.block` (403 sinon) ;
  - 🟠 suspendre un membre **le déconnecte immédiatement** de tous ses appareils ;
  - réponse : `{ "success": true, "message": "Utilisateur mis à jour avec succès.", "data": { … } }`.
- `DELETE /users/{id}` (`users.delete`) → `{ "success": true, "message": "Utilisateur supprimé avec succès." }`.
  - 403 `Vous ne pouvez pas vous supprimer vous-même.`
- 🟠 **Le dernier propriétaire** de l'agence ne peut être ni suspendu, ni supprimé, ni
  privé du rôle `proprietaire` : 422 `C'est le dernier propriétaire de l'agence : désignez
  d'abord un autre propriétaire.`

### 3.4 Rôles et permissions

- `GET /roles` (`roles.index`) → `{ "success": true, "data": [ { id, name, structure_id, permissions: [ … ] } ] }` :
  les rôles attribuables, c'est-à-dire les **rôles de base** (`proprietaire`,
  `gestionnaire`, `agent`, avec `structure_id: null`) et ceux que l'agence a créés.
- `GET /roles/{id}` (`roles.index`).
- `POST /roles` (`roles.manage`) : `{ "name": "caissier", "permissions": [12, 15] }`
  → 201 `Rôle créé avec succès.` avec le rôle et ses permissions.
  - `name` unique dans l'agence ; 🟠 `super-admin` et `locataire` sont interdits (422).
- `PUT /roles/{id}` (`roles.manage`) : mêmes champs ; `permissions` remplace la liste.
- `DELETE /roles/{id}` (`roles.manage`) → `Rôle supprimé avec succès.`
- 🟠 **Les rôles de base** (`structure_id: null`) sont partagés par toutes les agences : les
  modifier ou les supprimer donne un 403 `Les rôles de base (propriétaire, gestionnaire,
  agent) ne se modifient pas : créez un rôle propre à votre agence.` N'afficher
  « Modifier » et « Supprimer » que sur les rôles de l'agence (`structure_id` renseigné).
- `GET /permissions` (`roles.index`) → `{ "success": true, "data": [ { id, name, label, … } ] }` :
  **exactement** les permissions qu'une agence peut attribuer, triées par nom.
  🟢 `label` est le libellé à afficher (`locations.create` → « Signer un bail ») : l'écran
  de création d'un rôle l'affiche au lieu du nom technique.
- 🔴 **26 permissions n'existent plus**, parce qu'aucune route ne les vérifiait :
  `mobile.*`, `structures.index/show/create/delete/change-status/change-plan`,
  `geo.manage.base`, `documents.index`, `documents.validate`, `paiements.index`,
  `paiements.show`. Ne les écrire nulle part en dur : les envoyer donne un 422. Les droits
  des rôles de base ne changent pas.

🟠 **Ce qui est accepté** :
- dans `roles[]` d'un membre : uniquement les rôles de `GET /roles`. Un autre identifiant
  donne un 422 sur `roles.N` : `Ce rôle n'existe pas ou ne peut pas être attribué.` ;
- dans `permissions[]` (membre ou rôle) : uniquement les permissions de
  `GET /permissions`. Sinon 422 sur `permissions.N`.

👉 Remplir les listes déroulantes **uniquement** avec `GET /roles` et `GET /permissions`.

### 3.5 Permissions vérifiées sur chaque route

🔴 Chaque route du back-office vérifie la permission du rôle (403 `Vous n'avez pas la
permission d'effectuer cette action.` sinon, voir 1.2). Les rôles de base :

| Rôle | Peut |
|---|---|
| `proprietaire` | tout dans son agence, y compris le personnel, les rôles et la fiche de l'agence |
| `gestionnaire` | biens et unités (sans supprimer), locataires (sans supprimer), baux (créer, renouveler, résilier), paiements, relances, dépôt de documents |
| `agent` | lecture, créer un locataire, encaisser un paiement |

La permission demandée par chaque route est indiquée dans ce document à côté de la
route. Matrice complète : [identity.md](identity.md#matrice-des-rôles-rolesandpermissionsseeder).

🟢 **Masquer les boutons** : n'afficher une action que si sa permission figure dans
`permissions` de `GET /me`. Par exemple « Résilier » seulement avec `locations.delete`.
Le super admin passe toutes les vérifications.

---

## 4. Agences et contenu du site public

### 4.1 Les routes des agences (`/structures`)

| Route | Qui | Rôle |
|---|---|---|
| `GET /structures?per_page=10` | 🔴 super admin | liste paginée, avec `users_count`, `properties_count`, `documents_count` |
| `GET /structures/stats` | 🔴 super admin | `{ total, pending, active, rejected, suspended, premium, freemium }` |
| `POST /structures` | 🔴 super admin | créer une agence (champs de 4.2) |
| `GET /structures/{id}` | une agence : **la sienne** (une autre répond 404) ; le super admin : toutes | détail |
| `PUT /structures/{id}` | la sienne, permission `structures.update` (propriétaire) ; le super admin : toutes | modifier (4.2) |
| `DELETE /structures/{id}` | 🔴 super admin | supprimer |
| `PUT /structures/{id}/status` | 🔴 super admin | changer le statut (4.3) |
| `PUT /structures/{id}/plan` | 🔴 super admin | basculer `freemium` ↔ `premium`, sans corps |

👉 Masquer ces menus pour un utilisateur d'agence, sauf la fiche de sa propre agence.

### 4.2 Les champs d'une agence

`multipart/form-data` dès qu'un logo ou une couverture est envoyé :

| Champ | Règle |
|---|---|
| `name` | obligatoire à la création, 255 max |
| `logo`, `cover` | images, 5 Mo max |
| `facebook`, `web_site` | texte, 255 max |
| `description` | texte |
| `plan` | `freemium` ou `premium`. 🟠 **Envoyé par une agence, il est ignoré sans erreur** : seul le super admin change l'abonnement |

Une agence dans les réponses : `id`, `name`, `logo`, `cover`, `facebook`, `web_site`,
`plan`, `status` (`pending`, `approved`, `rejected`, `blocked`), `description`, les
compteurs, `owner`, `created_at`, `updated_at`.

### 4.3 Le statut d'une agence (super admin)

`PUT /structures/{id}/status` avec `{ "status": "approved" }`. Transitions autorisées :

| Depuis | Vers |
|---|---|
| `pending` | `approved`, `rejected` |
| `rejected` | `approved` |
| `approved` | `blocked` |
| `blocked` | `approved` |

Une autre transition : 422 `Changement de statut non autorisé.` avec le détail dans
`errors.status`. Réponse 200 : `data` = `{ id, name, old_status, new_status, new_status_label, updated_at }`.
Bloquer une agence coupe l'accès de tout son personnel (1.2) au prochain appel.

### 4.4 Types de biens (`/property-types`)

- `GET /property-types` : ouvert à tout le back-office. Filtres sans valeur :
  `?active`, `?for_properties` (types pour un bien), `?for_units` (types pour une unité :
  ceux qui n'ont pas d'unités). Réponse `{ "data": [ … ] }`, triée par `sort_order`.
- Un type : `id`, `name`, `slug`, `description`, `can_have_units` (bien **divisé** en
  unités, comme un immeuble), `is_rentable`, `is_sellable`, `icon`, `sort_order`, `is_active`,
  🟢 `code` (3 lettres majuscules, utilisé dans les références : `APP`, `VIL`, `IMM`…).
- `POST`, `PUT`, `DELETE /property-types` : 🔴 super admin uniquement. 🟢 `code` facultatif,
  3 lettres majuscules, unique (422 sinon).

### 4.5 Contenu du site public (super admin)

`/faqs`, `/testimonials`, `/teams`, `/site-parameters` du back-office sont 🔴 **réservés au
super admin**. Masquer ces menus pour les agences (403 sinon).

| Route | Corps | Notes |
|---|---|---|
| `GET/POST/PUT/DELETE /faqs` | `question` (≤ 500), `answer`, `is_visible`, `position` | |
| `GET/POST/PUT/DELETE /testimonials` | `name`, `role`, `content`, `note` (1 à 5), `image` (fichier, ≤ 2 Mo), `is_visible`, `position` | envoi en `multipart/form-data` |
| `GET/POST/PUT/DELETE /teams` | `name`, `role`, `description`, `image` (≤ 2 Mo), `is_public`, `sort_order` | envoi en `multipart/form-data` |
| `GET/PUT /site-parameters` | `whatsapp`, `facebook`, `email`, `adresse`, `telephone` | un seul jeu de paramètres |

### 4.6 Le site vitrine

Le site vitrine (public) a son **propre guide** : [front-showcase.md](front-showcase.md). Rien
à faire ici, sauf retenir qu'une annonce n'y apparaît que si le bien **et** l'unité sont publiés
(5.5) et que l'agence est approuvée.

---

## 5. Biens et unités (`/properties`, `/units`)

### 5.1 Le principe

- **Le type du bien décide de sa nature** (`property_type.can_have_units`) :
  - **bien simple** (villa, maison, studio…) : il a **une seule unité, son unité
    principale**, créée avec lui. C'est elle qu'on loue ;
  - **bien divisé** (immeuble, résidence…) : il a **plusieurs unités** (appartements,
    bureaux), ajoutées une à une par `POST /units`. On loue chaque unité ;
  - un **terrain** (type ni divisé ni louable) n'a pas d'unité.
- **On loue toujours une unité**, jamais un bien : un bail porte sur `unite_locations_id`.
- Le loyer, la caution et les charges mensuelles sont **sur l'unité** (`rent_amount`,
  `security_deposit`, `monthly_charges`) ; ils pré-remplissent le formulaire de bail.

### 5.1 bis 🟠 Références des biens et des unités

Les codes deviennent des **références lisibles**, générées par l'API, jamais saisies :

| | Format | Exemple |
|---|---|---|
| Bien (`code`) | commune - type du bien - n° du bien | `KAL-IMM-0001` |
| Unité (`unit_code`) | commune - type de l'unité - n° du bien - rang | `KAL-APP-0001-03` = 3ᵉ unité du bien n° 1, un appartement à Kaloum |

- 🔴 `code` n'est **plus accepté** à la création ni à la modification d'un bien : retirer le
  champ du formulaire. La référence ne change jamais, même si l'adresse ou le type change.
- Les anciens formats (`BIEN-0042`, `UNIT-0042-003`) disparaissent. Ne pas les analyser :
  afficher la référence telle quelle.
- 🔴 `unit_number` (le libellé de l'agence, « APT-001 ») est **unique dans un bien** : un
  doublon répond 422 sur `unit_number`. Le même numéro reste possible dans un autre bien.
- 🟢 Le super admin peut donner un code de 3 lettres aux communes (géographie, 6 ter) et aux
  types de biens (4.4) ; sinon l'API prend les 3 premières lettres du nom.

### 5.2 Liste, détail, statistiques

- `GET /properties?per_page=12` (`properties.index`) : format paginé standard de Laravel,
  `{ "data": [ … ], "links": { … }, "meta": { current_page, last_page, per_page, total, … } }`.
- `GET /properties/{id}` (`properties.show`) → `{ "data": { …bien… } }`.
- `GET /properties/stats` (`properties.index`) → `{ total, available, rented, under_renovation }`
  (sans `success` ni `data`).

Un bien dans les réponses :

| Champ | Sens |
|---|---|
| `id`, `code`, `name`, `structure_id` | 🟠 `code` = référence du bien, générée par l'API (`KAL-IMM-0001`, voir 5.1 bis) |
| `property_type_id`, `property_type` | le type (4.4) |
| `has_units` | `true` = bien divisé (vient du type) |
| `adresse` | `{ id, square_area: { …quartier, commune, ville, région… }, repere, latitude, longitude, what3words, code_adresse, breadcrumb }` |
| `total_surface`, `total_floors`, `sale_price`, `condo_fees` | |
| `status` | 5.4 |
| `description`, `cover_image` (URL), `amenities` (texte JSON), `is_active` | |
| `primary_unit` | l'unité principale d'un bien simple (format 5.6), `null` sinon |
| `units`, `units_count` | les unités : `id`, `unit_code`, `unit_number`, `unit_type_id`, `unit_type` (`{ id, name, slug }` ou `null`), `floor`, `surface`, `rooms`, `bedrooms`, `bathrooms`, `rent_amount`, `monthly_charges`, `security_deposit`, `status` |
| `gallery` | `[ { id, image } ]` (URL complètes) |
| `documents` | 5.8 |
| `stats` | `{ units, rented, available }` |
| `structure` | l'agence |
| `created_at`, `updated_at` | |

### 5.3 Créer et modifier un bien

`POST /properties` (`properties.create`) et `PUT /properties/{id}` (`properties.update`),
en `multipart/form-data` si une image de couverture est envoyée.

| Champ | Création | Règle |
|---|---|---|
| `property_type_id` | oui | un type existant (`GET /property-types?for_properties`) |
| `name` | oui | 255 max |
| `status` | oui | 5.4 ; `rented` refusé |
| `total_surface`, `total_floors`, `sale_price`, `condo_fees` | non | nombres |
| `description` | non | |
| `cover_image` | non | image, 5 Mo max |
| `amenities` | non | **texte JSON** (`"[\"parking\",\"gardien\"]"`) |
| `is_active` | non | booléen |
| `square_area_id`, `repere`, `latitude`, `longitude`, `what3words` | non | l'adresse ; `square_area_id` = dernier niveau de la géographie |
| `primary_unit` | non | **bien simple seulement** : `primary_unit[rent_amount]`, `[monthly_charges]`, `[security_deposit]`, `[sale_price]`, `[unit_number]`, `[floor]`, `[surface]`, `[rooms]`, `[bedrooms]`, `[bathrooms]`, `[toilets]`, `[description]`, `[amenities][]`, `[is_furnished]` |
| `structure_id` | super admin seulement | 🟠 ignoré pour une agence : le bien est toujours créé dans la sienne |

- 🟠 `has_units` est **ignoré** : c'est le type qui décide.
- Dans `primary_unit`, les champs `status`, `property_id` et `is_primary` sont ignorés.
- En modification, seuls les champs envoyés changent.
- **Réponses** : 201 `Bien créé avec succès` / 200 `Bien modifié avec succès`, avec
  `{ "success": true, "message": …, "data": { …bien… } }`.

🟠 **Erreurs 422 de règle métier** (`message` seul, voir 1.1) :

| Message | Cas |
|---|---|
| `Ce type de bien ne se loue pas.` | statut `for_rent` sur un type non louable (terrain), ou sur un bien divisé (on loue ses unités) |
| `Ce type de bien ne se vend pas.` | statut `for_sale` sur un type non vendable |
| `Impossible de changer un bien simple en bien divisé : supprimez-le et recréez-le avec le bon type.` | changement de type qui change la nature du bien (et l'inverse) |

### 5.4 Statut d'un bien

Valeurs : `available` (disponible), `for_rent` (en location), `for_sale` (à vendre),
`rented` (loué), `sold` (vendu), `under_renovation` (en rénovation).

Changement : `PUT /properties/{id}/status` (`properties.update`) avec `{ "status": "for_sale" }`.

| Depuis | Vers |
|---|---|
| `available` | `for_sale`, `for_rent`, `under_renovation` |
| `for_sale` | `sold`, `available`, `under_renovation` |
| `for_rent` | `available`, `under_renovation` |
| `rented` | `available`, `for_rent`, `under_renovation` |
| `under_renovation` | `available`, `for_sale`, `for_rent` |
| `sold` | — (définitif) |

- Réponse 200 : `{ "success": true, "message": "Statut du bien mis à jour avec succès", "data": { id, name, code, status: { old, old_label, new, new_label }, has_units, property_type, updated_at, updated_at_human }, "meta": { timestamp } }`.
- 🟠 Refus : 422 au format `{ "success": false, "message": "…", "errors": { "status": [ "Impossible de passer de 'Vendu' à 'Disponible'" ] } }`.
  Afficher `errors.status[0]`.

### 5.5 Publier sur la vitrine

`PUT /properties/{id}/publish` et `/unpublish` (`properties.update`), sans corps. Idem
pour une unité : `PUT /units/{id}/publish` et `/unpublish` (`units.update`). Réponse :
`{ "success": true, "message": "Bien publié avec succès.", "data": { … } }`.

🟠 Sur la vitrine, une unité n'apparaît que si **son bien est publié lui aussi**, et que l'agence
est approuvée (voir [front-showcase.md](front-showcase.md)). Publier une unité d'un bien non publié ne la montre pas.

### 5.6 Unités (`/units`)

- `GET /units` (`units.index`), filtres : `property_id`, `status`, `floor`,
  `is_furnished` (`0`/`1`), `is_active` (`0`/`1`), `per_page` (15) →
  `{ "success": true, "data": [ … ], "meta": { … } }`.
- `GET /units/stats?property_id=` (`units.index`) → `{ "success": true, "data": { total, available, rented, maintenance, furnished, active } }`.
- `GET /units/{id}` (`units.show`) → `{ "success": true, "data": { …unité… } }`.

Une unité dans les réponses :

| Champ | Sens |
|---|---|
| `id`, `unit_code`, `unit_number`, `property_id`, `is_primary` | 🟠 `unit_code` = référence de l'unité (`KAL-APP-0001-03`, voir 5.1 bis) ; `unit_number` = libellé de l'agence, unique dans le bien |
| `unit_type_id`, `unit_type` | type propre de l'unité (appartement, bureau…), ou `null` |
| `floor`, `lot_number`, `entrance`, `surface`, `rooms`, `bedrooms`, `bathrooms`, `toilets` | |
| `rent_amount`, `monthly_charges`, `security_deposit`, `sale_price` | `monthly_charges` peut être `null` (pas de charges) |
| `total_monthly` | loyer + charges |
| `status` | `available`, `rented`, `maintenance`, `reserved` |
| `is_furnished` | meublée : un bail y compte des **jours**, pas des mois |
| `description`, `amenities` (tableau), `is_active`, `model_3d` (URL) | |
| `property` | `{ id, name, code, adresse }` |
| `current_locataire`, `current_location` | le locataire et le bail en cours si l'unité est louée |
| `location_history` | les baux de l'unité, résiliés compris : `{ id, locataire, contrat, start_date, end_date, rent_amount, status }` |
| `gallery` | `[ { id, image } ]` |

**Ajouter une unité** : `POST /units` (`units.create`), `multipart/form-data` si un
modèle 3D est envoyé.

| Champ | Obligatoire | Règle |
|---|---|---|
| `property_id` | oui | un bien **de l'agence** (sinon 422 sur `property_id`) |
| `unit_type_id` | non | un type **sans unités** (`GET /property-types?for_units`) |
| `rent_amount`, `monthly_charges`, `security_deposit`, `sale_price` | non | nombres ≥ 0 |
| `unit_number`, `floor`, `lot_number`, `entrance`, `surface`, `rooms`, `bedrooms`, `bathrooms`, `toilets` | non | |
| `status` | non | `available`, `maintenance` ou `reserved` (jamais `rented`) |
| `is_furnished`, `is_active` | non | booléens |
| `description`, `amenities[]` | non | |
| `model_3d` | non | fichier `.glb`/`.gltf`, 50 Mo max |

- 🟠 Ajouter une 2ᵉ unité à un bien simple : 422 `Un bien simple n'a qu'une unité :
  choisissez un type de bien divisible en unités.`
- Réponse 201 : `Unité de location créée avec succès.` avec l'unité.

**Modifier** : `PUT /units/{id}` (`units.update`), mêmes champs, tous facultatifs.
`status` peut être renvoyé **tel quel** par le formulaire, même `rented` ; pour le
changer, utiliser la route de statut.

### 5.7 Statut d'une unité

`PUT /units/{id}/status` (`units.update`) avec `{ "status": "maintenance" }`.

- 🟠 On ne choisit à la main que `available`, `maintenance` ou `reserved` :
  - `rented` est posé à la signature d'un bail et retiré à la résiliation. Le passer à la
    main donne un 422 `Le statut « loué » suit les baux : il est posé à la signature et
    retiré à la résiliation.` Le retirer des listes de choix ;
  - une unité louée ne change pas de statut à la main : 422 `Cette unité est louée : son
    statut suit le bail en cours.`
- Réponse 200 : `data` = `{ id, unit_code, old_status, new_status, updated_at }`.

### 5.8 Photos et documents

**Photos** (`multipart/form-data`, champ `image`, jpeg/png/jpg/webp, 5 Mo max) :

| Route | Permission | Corps |
|---|---|---|
| `POST /gallery` | `properties.update` | `property_id`, `image` |
| `DELETE /gallery/{id}` | `properties.update` | |
| `POST /units/gallery` | `units.update` | `unite_location_id`, `image` |
| `DELETE /units/gallery/{id}` | `units.update` | |

Réponse d'un ajout : 201 avec `data` = `{ id, image }` (URL complète). Un bien ou une
unité d'une autre agence : 422 sur `property_id` / `unite_location_id`.

**Documents d'un bien** (titre foncier, plans…) :

- `POST /properties/documents` (`documents.upload`, `multipart/form-data`) :

| Champ | Obligatoire | Règle |
|---|---|---|
| `property_id` | oui | un bien de l'agence (sinon 422) |
| `document` | oui | pdf, jpg, jpeg, png ; 10 Mo max |
| `type` | oui | `title_deed`, `purchase_act`, `property_tax`, `insurance`, `floor_plan`, `technical_report`, `co_ownership_rules`, `other` |
| `title` | oui | 255 max |
| `description`, `reference_number` | non | |
| `issue_date`, `expiry_date` | non | dates ; `expiry_date` ≥ `issue_date` |
| `is_public` | non | `true` = **partagé avec les locataires** du bien (visible dans l'app mobile). Faux par défaut : une case « Partager avec les locataires » |

- Un document (réponse de l'ajout et `documents` d'un bien) : `id`, `property_id`, `type`,
  `type_label`, `title`, `description`, `original_name`, `file_size`, `mime_type`, `url`,
  `issue_date`, `expiry_date`, `is_public`, `is_validated`.
- 🔴 **Télécharger** : `url` pointe vers `GET /properties/documents/{id}/download`
  (`documents.show`), une route qui **exige le jeton**. Un simple `<a href>` ne fonctionne
  pas : télécharger avec `HttpClient` (`responseType: 'blob'`), puis ouvrir ou
  enregistrer le fichier.
- `DELETE /properties/documents/{id}` (`documents.delete`). Le fichier est conservé côté
  serveur : la suppression est réversible.
- 🟢 **Corbeille des documents** (permission `documents.delete`, donc le propriétaire) :
  - `GET /properties/documents/trashed?property_id=` → `{ "success": true, "data": [ …document…, avec en plus deleted_at et property: { id, name, code } ] }`,
    du dernier supprimé au plus ancien ; sans `property_id`, toute l'agence ;
  - `PUT /properties/documents/{id}/restore` → `{ "success": true, "message": "Document restauré avec succès.", "data": { …document… } }`.
    Un document déjà restauré ou d'une autre agence répond 404 ; 422 `Le bien de ce
    document a été supprimé : le document ne peut pas être restauré.`

### 5.9 Supprimer

`DELETE /properties/{id}` (`properties.delete`) et `DELETE /units/{id}` (`units.delete`).

| Message (422) | Cas |
|---|---|
| `Impossible de supprimer ce bien : un bail y est en cours.` | bien avec un bail en cours |
| `Impossible de supprimer ce bien car il contient des unités` | bien divisé qui a encore des unités |
| `C'est l'unité principale d'un bien simple : supprimez le bien.` | suppression de l'unité principale |
| `Impossible de supprimer une unité louée : résiliez d'abord son bail.` | suppression d'une unité louée |

Un bien simple sans bail en cours est supprimé avec son unité principale.

---

## 6. Locataires (`/locataires`)

### 6.1 Liste, détail, statistiques

- `GET /locataires` (`locataires.index`), filtres : `search` (nom, prénom, téléphone ou
  email), `sexe` (`homme`/`femme`), `per_page` (15) →
  `{ "success": true, "data": [ … ], "meta": { current_page, last_page, per_page, total } }`.
- `GET /locataires/stats` (`locataires.index`) → `{ "success": true, "data": { total, homme, femme, archives } }`.
- `GET /locataires/{id}` (`locataires.show`) → `{ "success": true, "data": { … } }`, avec
  ses baux.

Un locataire : `id`, `nom`, `prenom`, `full_name`, `telephone`, `email` (peut être
`null`), `sexe`, `description`, `image` (URL), `status`, `locations` (au détail : `id`,
`property_id`, `unite_locations_id`, `property`, `unite_location`, `date_location`,
`montant`, `status`), `created_at`, `updated_at`, `deleted_at`.

### 6.2 Créer : `POST /locataires` (`locataires.create`)

`multipart/form-data` si une photo est envoyée.

| Champ | Obligatoire | Règle |
|---|---|---|
| `nom`, `prenom` | oui | 255 max |
| `telephone` | oui | normalisé, unique sur toute la plateforme (1.3) |
| `email` | 🟠 **non** | unique sur toute la plateforme |
| `sexe` | oui | `homme` ou `femme` (attention : pas `Masculin`/`Feminin` comme le personnel) |
| `description` | non | |
| `image` | non | jpeg, png, jpg, gif ; 2 Mo max |

La création ouvre aussi son **compte de l'app mobile**. Son identifiant est son email
s'il en a un, sinon son téléphone.

**Réponse 201, avec email** : `{ "success": true, "message": "Locataire créé avec succès et identifiants envoyés par email.", "data": { … } }`.

🔴 **Réponse 201, sans email** : un bloc d'identifiants à **afficher une seule fois à
l'agent**, qui les remet au locataire :
```json
{
  "success": true,
  "message": "Locataire créé avec succès. Remettez-lui ses identifiants de connexion à l'application mobile.",
  "data": { … },
  "credentials": { "login": "621000001", "password": "Xy7…" }
}
```
Le mot de passe n'est plus jamais récupérable ensuite : un affichage clair, avec un
bouton « copier ».

### 6.3 Modifier : `PUT /locataires/{id}` (`locataires.update`)

- 🟠 **`telephone` et `sexe` sont obligatoires à chaque modification** (renvoyer les
  valeurs actuelles) ; `nom`, `prenom`, `email`, `description`, `image` sont facultatifs.
- Modifier l'email ou le téléphone met aussi à jour son identifiant de l'app mobile (email
  s'il en a un, sinon téléphone).
- Réponse : `{ "success": true, "message": "Locataire mis à jour avec succès.", "data": { … } }`.

### 6.4 Réinitialiser son mot de passe : `POST /locataires/{id}/reset-password` (`locataires.update`)

🟢 Un bouton « Réinitialiser le mot de passe » sur la fiche, surtout pour un locataire
**sans email**, qui ne peut pas recevoir le code de l'app. Sans corps.
- Réponse : `{ "success": true, "message": "Nouveau mot de passe généré. Remettez-le au locataire : il ne sera plus affiché.", "credentials": { "login", "password" } }`,
  à afficher **une seule fois**, comme à la création. Le locataire est déconnecté de l'app.
- 422 `Ce locataire n'a pas de compte sur l'application mobile.`

### 6.5 Archiver : `DELETE /locataires/{id}` (`locataires.delete`)

- Réponse : `{ "success": true, "message": "Locataire archivé avec succès." }`.
- Le locataire disparaît de la liste (il compte dans `archives` des statistiques) et
  **perd l'accès à l'app mobile**.

### 6.6 Écrire un email : `POST /send-email` (`locataires.contact`)

Utilisé par les fenêtres « Contacter » (fiche locataire, unité, bien, et fiche d'une agence pour
le super admin). Corps : `email`, `subject` (255), `body` (10 000). Réponse :
`{ "success": true, "message": "Email envoyé avec succès." }`.

- 🔴 L'adresse doit être celle d'un **locataire de l'agence** (le super admin : celle d'un compte
  de la plateforme). Sinon 422 `Ce destinataire n'est pas un de vos locataires.` sur `email`.
  Le front actuel envoie déjà la bonne adresse : rien à changer.
- 🟠 Le mail part au nom de l'agence ; le locataire qui répond écrit à l'agent qui a envoyé.
- 429 au-delà de 20 envois par minute. Masquer le bouton sans la permission `locataires.contact`.

---

## 6 bis. 🟢 Signalements des locataires (`/tickets`, nouveau)

Les locataires signalent un problème depuis l'app mobile (fuite, panne…). **Jusqu'ici le
back-office ne les voyait pas du tout.** Il faut un écran « Signalements ».

- `GET /tickets` (`tickets.index`), filtres `status`, `category`, `unite_locations_id`,
  `per_page` (15) → `{ "success": true, "data": [ … ], "meta": { current_page, last_page, per_page, total, open_count } }`.
  `open_count` = tickets `open` ou `in_progress` : un badge dans le menu.
- `GET /tickets/{id}` (`tickets.index`) → `{ "success": true, "data": { … } }`.
- `PUT /tickets/{id}` (`tickets.manage`) avec `{ "status": "in_progress", "note_agence": "Le plombier passe demain." }` :
  au moins l'un des deux. La note est montrée au locataire. Réponse : `Signalement mis à jour.` avec le ticket.

Un ticket : `id`, `titre`, `description`, `category`, `category_label`, `status`,
`status_label`, `next_statuses` (les statuts **possibles** depuis l'actuel : n'afficher
que ceux-là), `images` (URL), `note_agence`, `resolved_at`,
`locataire: { id, full_name, telephone, email }`,
`unite_location: { id, unit_code, unit_number, property_id }`, `created_at`, `updated_at`.

| Statut | Libellé | Peut passer à |
|---|---|---|
| `open` | Ouvert | `in_progress`, `resolved`, `closed` |
| `in_progress` | En cours de traitement | `resolved`, `closed` |
| `resolved` | Résolu | `closed`, `open` (rouvrir) |
| `closed` | Fermé | — |

Une transition interdite : 422 `Un signalement « Fermé » ne peut pas passer à « Ouvert ».`
Catégories : `plumbing`, `electrical`, `air_conditioning`, `carpentry`, `locksmith`,
`painting`, `other`.

Le propriétaire et les gestionnaires reçoivent une notification (type `nouveau_ticket`)
et un email à chaque nouveau ticket ; le locataire est prévenu de chaque changement.
Les agents peuvent lire les tickets, pas les traiter.

**🟢 Prestataires, coût et facturation au bailleur** : contrat complet dans
[vendor-workflow-response.md](vendor-workflow-response.md), précisions dans
[vendor-workflow-delivery.md](vendor-workflow-delivery.md). En bref :
- le carnet `/vendors` (CRUD, archivage, `?specialty=` pour les suggestions) ;
- sur le ticket : `vendor`, `cost`, `vendor_invoice`, `billed_to_bailleur`,
  `can_bill_landlord` ; filtre `GET /tickets?vendor_id=` ;
- `PUT /tickets/{id}/vendor`, `cost` sur `PUT /tickets/{id}`, `POST`/`DELETE`/`GET
  /tickets/{id}/invoice` ;
- `POST /tickets/{id}/bill-landlord` (`tickets.manage` **et** `statements.manage`) : le bouton
  « Facturer au bailleur » ne s'affiche que si `can_bill_landlord` est vrai.

---

## 6 ter. Géographie (`/geographie`)

Le référentiel des adresses : **pays > région > ville > commune > quartier > secteur**.
L'adresse d'un bien pointe sur un **secteur** (`square_area_id`, section 5.3). Les URL ne
changent pas.

**Lire** (tout compte connecté) : `GET /geographie/countries`, puis
`countries/{id}/regions`, `regions/{id}/villes`, `villes/{id}/communes`,
`communes/{id}/quartiers`, `quartiers/{id}/square-areas`. Réponse
`{ "success": true, "data": [ … ] }`, triée par nom. Un élément : `id`, `nom`, l'identifiant
de son parent (`country_id`, `region_id`, `ville_id`, `commune_id`, `quartier_id`) et, selon
le niveau, `code` (pays, région, 🟢 commune, secteur) et `indicatif` (pays). Pour un sélecteur en
cascade : charger le niveau suivant quand le précédent est choisi.

**Ajouter** : `POST` sur la même URL que la liste, avec `{ "nom": "…", "code": "…" }`.
- 🟢 **Une agence peut ajouter un quartier ou un secteur** (permission
  `geo.manage.sectors`, donc le propriétaire) : prévoir un bouton « Ajouter » dans les
  sélecteurs de quartier et de secteur du formulaire d'un bien. Réponse 201
  `Le quartier a été créé.` avec l'élément, à sélectionner aussitôt.
- Les autres niveaux : super admin seulement.
- 🟠 Un nom qui existe déjà dans le même parent : 422 sur `nom`
  (`Ce quartier existe déjà à cet endroit.`).

**Modifier, déplacer, supprimer** (super admin) : `PUT /geographie/{niveau}/{id}` (`nom`,
`code`, ou l'identifiant d'un autre parent pour déplacer) ; `DELETE /geographie/{niveau}/{id}`,
avec `{niveau}` = `countries`, `regions`, `villes`, `communes`, `quartiers` ou
`square-areas`.
- 🟠 **Seul un niveau vide se supprime** : 422 `Cette commune contient 3 quartiers :
  supprimez-les d'abord.` ; un secteur utilisé par des biens : 422 `Ce secteur est
  utilisé par 2 adresses de biens : il ne peut pas être supprimé.` Avant, la suppression
  effaçait en silence tout ce qui était dessous.

---

## 7. Baux (`/locations`)

Cette section décrit **tout le contrat** des baux, pas seulement ce qui a changé : le
front actuel ne doit pas être supposé à jour.

### 7.1 Le principe

- Un bail lie **un locataire** à **une unité** pour une durée, comptée en **mois** pour
  une unité normale, en **jours** pour une unité meublée (`interval`).
- **À la signature, l'API crée tout l'échéancier** : une facture par mois, due chaque
  mois à la date d'entrée (entrée le 10 → échéances le 10 ; entrée le 31 → dernier jour
  des mois courts). Pour un meublé : **une seule facture** pour tout le séjour.
- Ensuite, chaque versement est réparti sur ces factures (section 8).

### 7.2 Créer un bail : `POST /locations` (permission `locations.create`)

```json
{
  "locataire_id": 12,
  "unite_locations_id": 8,
  "date_location": "2026-01-10",
  "interval": 12,
  "methode_payement": "cash",
  "montant_recu": 500000,
  "charges": 50000,
  "caution": 1000000,
  "caution_recue": 1000000,
  "description": "…"
}
```

| Champ | Obligatoire | Règle |
|---|---|---|
| `locataire_id` | oui | un locataire **de l'agence** (sinon 422) |
| `unite_locations_id` | oui | une unité **disponible** (`available`), avec un loyer, dans un bien louable |
| `date_location` | oui | date d'entrée, `AAAA-MM-JJ` |
| `interval` | oui | entier ≥ 1 : nombre de **mois** (ou de **jours** si l'unité est meublée) |
| `methode_payement` | oui | texte libre (`cash`, `orange_money`, `virement`…), 100 caractères max |
| `montant_recu` | 🔴 **oui** | ce que le locataire **verse réellement** à la signature, ≥ 0 |
| `charges` | 🟢 non | charges **mensuelles** convenues, ≥ 0, facturées avec le loyer chaque mois. Absent = `monthly_charges` de l'unité ; `0` = pas de charges. Pré-remplir avec `monthly_charges`. Ignoré pour un meublé (séjour tout compris) |
| `caution` | 🔴 **oui** | caution **convenue**, ≥ 0 (`0` = pas de caution). Pré-remplir avec `security_deposit` de l'unité |
| `caution_recue` | 🔴 **oui** | caution **versée maintenant**, ≥ 0 et ≤ `caution` (le reste peut être versé plus tard, 7.4 bis) |
| `description` | non | texte libre |

🔴 **`montant_recu` est obligatoire.** C'est l'argent effectivement reçu, **pas** le
montant du bail :
- `0` : rien n'est versé, toutes les échéances restent impayées ;
- un mois de loyer : seul le 1er mois est réglé, les rappels suivront pour les autres ;
- (loyer + charges) × `interval` : tout le bail est payé d'avance ;
- plus que le total du bail : 422 (`Le montant versé (…) dépasse le reste dû sur ce bail (…).`).

Le versement est réparti **du premier mois au dernier**. Exemple : loyer 1 000 000,
3 mois, `montant_recu` 1 400 000 → mois 1 `paid`, mois 2 `partial` (400 000), mois 3
`unpaid`.

Le formulaire doit donc avoir un champ « Montant reçu », **envoyé dans le payload**. Le
pré-remplir avec un mois de loyer est un bon défaut ; l'agent le corrige.

**Réponse 201** : `{ "success": true, "message": "Location effectuée avec succès.", "data": { …bail… } }`.
L'unité passe en `rented`. Le contrat PDF et le reçu du versement sont générés et
envoyés au locataire (email s'il en a un, et app mobile).

**Erreurs 422 possibles** :
- validation (`errors` présent) : champ manquant, `locataire_id` d'une autre agence ;
- règles métier (`message` seul) : `Cette unité n'est pas disponible pour la location.`,
  `Ce bien ne se loue pas (voir son type).`, loyer absent, montant trop élevé.

### 7.3 Un bail dans les réponses (`GET /locations`, `GET /locations/{id}`)

| Champ | Sens |
|---|---|
| `id`, `reference` | `reference` au format `CTR-2026-00001` |
| `locataire_id`, `property_id`, `unite_locations_id` | |
| `date_location`, `date_fin` | début et fin du bail |
| `jours_restants` | jours jusqu'à `date_fin` (négatif si dépassée) |
| `term` | 🟢 `running`, `ending_soon` (fin dans 30 jours ou moins) ou `ended` (fin atteinte, bail **toujours ouvert**) |
| `interval` | durée en mois (ou jours pour un meublé) |
| `rent_amount` | 🟢 **le loyer du bail en vigueur**, par mois (par jour pour un meublé). À afficher partout où vous montrez le loyer d'un bail |
| `monthly_charges` | 🟢 les charges mensuelles du bail (`0` si aucune) |
| `montant` | 🟢 total du bail : la somme de ses échéances non annulées. **Ne le divisez jamais par la durée** : après un renouvellement, le résultat est faux |
| `charges` | même valeur que `monthly_charges`, gardé pour compatibilité |
| `status` | `active` |
| `payment_status` | `en retard` (une échéance passée non soldée) ou `à jour` |
| `contrat_url` | lien du contrat PDF |
| `financial_summary` | `{ expected_rent, total_paid, balance_due, overdue }` (loyer seulement, jamais la caution) |
| `caution` | 🟢 la caution : `amount`, `received`, `outstanding`, `held`, `returned`, `withheld`, `applied_to_rent`, `status` (`none`, `pending`, `held`, `settled`), `movements[]` avec `receipt_number` et `receipt_url` |
| `locataire`, `property`, `unite_location` | objets liés (selon la route) |
| `factures` | les échéances du bail (format en 8.1) |
| `payements` | les versements (format en 8.2) |

`financial_summary` :
- `expected_rent` : total des échéances (hors annulées) ;
- `total_paid` : total versé ;
- `balance_due` : reste à payer **sur tout le bail**, mois à venir compris ;
- `overdue` : ce qui est **en retard à ce jour** (échéances passées non soldées). C'est
  la valeur à utiliser pour une alerte « en retard ».

`GET /locations` est paginé : `?per_page=15`, réponse avec `meta.current_page`,
`meta.last_page`, `meta.total`. Un bail résilié n'y apparaît plus.

`date_fin` est le **premier jour non couvert** : un bail de 3 mois commencé le 1er janvier
a `date_fin` = 1er avril.

### 7.3 bis 🟢 Fin de bail : les baux à traiter

**Un bail n'est jamais clôturé automatiquement.** Une fois `date_fin` atteinte, il reste
ouvert (`term: "ended"`) et l'unité reste `rented`, jusqu'à ce que l'agence le
**renouvelle** (7.4) ou le **résilie** (7.5).

- `GET /locations?term=ended` : les baux terminés mais toujours ouverts, **à régler en
  priorité** ; `?term=ending_soon` : ceux qui finissent dans 30 jours ou moins. Triés par
  date de fin. Idée d'écran : un onglet ou un badge « Baux à traiter » sur le tableau de
  bord, avec pour chaque ligne les boutons « Renouveler » et « Résilier ».
- Afficher `term` dans la liste et la fiche d'un bail (badge « Se termine bientôt »,
  « Terminé : à renouveler ou résilier »).
- L'API envoie elle-même des notifications (type `fin_de_bail` dans
  `GET /notifications`) : à l'agence 30 jours et 7 jours avant, puis chaque semaine après
  la fin tant que le bail est ouvert ; au locataire 30 jours avant. Le front n'a qu'à les
  afficher ; `location_id` permet d'ouvrir le bail concerné.

### 7.4 Renouveler : `POST /locations/{id}/renew` (permission `locations.update`)

```json
{ "interval": 6, "methode_payement": "cash", "montant_recu": 500000, "description": "…" }
```

- `interval` : nombre de mois (ou jours) **ajoutés** à la fin du bail. Les échéances
  correspondantes sont créées.
- 🟢 Les mois ajoutés sont facturés **au loyer et aux charges du bail** (`rent_amount` +
  `monthly_charges`), pas au prix actuel de l'unité. Sur l'écran de renouvellement,
  affichez donc le montant à partir du bail. Le prix de l'unité est celui du prochain
  locataire.
- 🔴 `montant_recu` est **obligatoire** (≥ 0), comme à la création. Il règle **d'abord
  ce qui reste dû** sur le bail, puis les nouveaux mois.
- Réponse 200 : `{ "success": true, "message": "Location renouvelée avec succès.", "receipt_url": "…", "data": { …bail… } }`.

### 7.4 bis 🟢 Encaisser la caution plus tard : `POST /locations/{id}/deposit` (permission `paiements.create`)

```json
{ "amount": 500000, "method": "cash", "paid_at": "2026-07-01" }
```
Pour une caution versée en plusieurs fois. Jamais plus que `caution.outstanding` (422
sinon). Chaque versement a son **reçu de caution** (`CAU-2026-…`, dans
`caution.movements[].receipt_url`), à imprimer pour le locataire. Réponse : le bail à jour.

### 7.5 Résilier : `DELETE /locations/{id}/terminate` (permission `locations.delete`)

🔴 **Si l'agence détient une caution** (`caution.held > 0`), le corps doit dire ce
qu'elle devient, sinon 422 (`L'agence détient X GNF de caution pour ce bail : indiquez ce
qui est rendu, retenu ou imputé sur les loyers…`) et **rien n'est résilié** :

```json
{ "caution_rendue": 1100000, "retenue": 300000, "motif_retenue": "Vitre cassée", "imputation_loyers": 600000 }
```

| Champ | Sens |
|---|---|
| `caution_rendue` | rendu au locataire |
| `retenue` + `motif_retenue` | gardé par l'agence ; motif **obligatoire** si `retenue` > 0 |
| `imputation_loyers` | payé sur les loyers encore dus (mois en cours, impayés) ; au plus ce qui reste dû. Crée un paiement de loyer (méthode `caution`) avec sa quittance |

**La somme des trois doit faire exactement `caution.held`.** Le formulaire de
résiliation doit donc afficher la caution détenue et ce qui reste dû sur le bail
(`financial_summary`), et proposer par défaut « tout rendu ». Sans caution détenue, pas de
corps. Un document **« Restitution de caution »** (`RES-2026-…`) est produit, à faire
signer au locataire (`caution.movements[].receipt_url`).

Autres effets :
- l'unité redevient `available` ;
- **le mois en cours reste dû en entier** (pas de prorata) ;
- les échéances **futures** passent en `cancelled` ;
- ce qui avait été payé d'avance sur ces échéances est à **rembourser** : l'agence et le
  locataire reçoivent une notification avec le nombre de mois et le montant. Le
  remboursement lui-même se fait hors de l'application ;
- le bail disparaît de `GET /locations`, mais ses factures et paiements restent visibles
  (`GET /factures`), et le locataire garde ses contrats et reçus dans l'app.

### 7.5 bis 🟢 Révision de loyer (nouveau)

Contrat complet : [rent-review-response.md](rent-review-response.md).

**Ce qui existe déjà :**
- **Réglages** : `GET` / `PUT /rent-review-settings` (agence, permission
  `rent_reviews.manage`) et `GET` / `PUT /admin/rent-review-settings` (super admin). Un
  seul réglage, `cadence_months` (6 à 60). L'agence envoie `null` pour suivre la
  plateforme. Réponse au format des rappels et des pénalités :
  `{ "overrides": { "cadence_months": null }, "effective": { "cadence_months": { "value": 12, "source": "platform" } } }`.
- **Sur un bail**, le bloc `rent_review` : `cadence_months`, `next_review_on` (`null` si le
  bail se termine avant), `status` (`not_due`, `due_soon` à 30 jours ou moins, `overdue`
  une fois la date passée sans décision) et `last_review`. Il vaut `null` pour un séjour à
  la journée.
- **Changer la cadence d'un bail** : `PUT /locations/{id}/review-settings` avec
  `{ "cadence_months": 24 }`. La date suivante se recalcule ; le contrat PDF n'est pas
  régénéré.
- **Les baux à traiter** : `GET /locations?review=due`, et
  `leases_to_handle.review_due_count` sur le tableau de bord.
- **La notification** `revision_loyer_due`, envoyée au propriétaire et au gestionnaire
  quand une révision approche (une fois par cycle), avec `location_id` et
  `next_review_on`.
- **Décider** : `POST /locations/{id}/rent-review` (`rent_reviews.manage`), avec
  `decision: "revise"` (`new_rent_amount`, `effective_from`, et si besoin
  `new_monthly_charges`, `confirm_large_increase`, `note`) ou `decision: "skip"` (`note`
  seule). Réponse 201 : `data` (la ligne d'historique) et `lease` (le bail à jour). Les
  refus métier sont en 422 avec un `code` : `rent_review_not_due`,
  `effective_date_in_the_past`, `effective_date_not_a_period_start`,
  `no_due_from_effective_date`, `large_increase_unconfirmed`.
- **L'historique** : `GET /locations/{id}/rent-reviews` (`locations.show`), avec
  `amendment_url` pour télécharger l'avenant (route authentifiée : envoyez le jeton).
- **Le locataire** reçoit `loyer_revise` (avec l'avenant par email) ; le bailleur d'un
  bien sous mandat reçoit `loyer_revise_bailleur`, et voit `last_revision` dans son
  portail.

### 7.6 Routes qui n'existent pas

🔴 `PUT`, `PATCH` et `DELETE /locations/{id}` n'existent pas (405). On ne modifie pas un
bail : on le renouvelle ou on le résilie.

---

## 8. Factures et paiements (`/factures`)

### 8.1 Les factures (échéances)

🔴 **Un bail a une facture par échéance** : un bail de 12 mois a **12 factures**, toutes
créées à la signature. Les listes et les totaux du front doivent grouper par bail et/ou
filtrer par période.

`GET /factures` (permission `invoices.index`) et `GET /factures/{id}` (`invoices.show`).

| Champ | Sens |
|---|---|
| `id`, `reference` | |
| `contract_id` | le bail (entier) |
| `amount` | montant de l'échéance (loyer + charges) |
| `rent_amount`, `charges_amount` | 🟢 sa part de loyer et sa part de charges (`amount` = les deux). Les anciennes échéances ont `charges_amount` = 0 |
| `paid_amount`, `balance_due` | déjà payé, reste à payer sur **cette** échéance |
| `date_echeance` | date d'échéance |
| `period_start`, `period_end` | mois couvert (« du 10/01 au 09/02 ») |
| `status` | `unpaid`, `partial`, `paid`, ou `cancelled` (annulée par une résiliation) |
| `type`, `description` | `rent` ; « Loyer du … au … » |
| `payments[]` | les versements qui ont réglé (une partie de) cette échéance |

Dans `payments[]`, **`allocated_amount`** est la part du versement affectée à **cette**
facture. Un versement peut régler plusieurs échéances : son `amount` est alors plus grand
que `allocated_amount`.

### 8.2 Enregistrer un versement : deux façons

**A. Versement sur le bail (le cas normal)** : `POST /locations/{id}/payments`
(ou `POST /factures` avec `contract_id`), permission `paiements.create`.

```json
{ "amount": 1500000, "method": "cash", "paid_at": "2026-12-26", "notes": "…" }
```

| Champ | Obligatoire | Règle |
|---|---|---|
| `amount` | oui | ≥ 1 |
| `method` | oui | texte libre |
| `paid_at` | non | date du versement ; aujourd'hui par défaut |
| `notes` | non | décrit le versement sur le reçu |
| `contract_id` | oui pour `POST /factures` | le bail |

🔴 **On n'envoie que le montant, pas le mois.** L'API répartit le versement sur les
échéances non soldées, **de la plus ancienne à la plus récente**. Exemple, loyer 500 000,
novembre impayé :

| Versement | Ce qu'il règle |
|---|---|
| 500 000 | novembre |
| 1 500 000 | novembre, décembre, janvier (avance) |
| 700 000 | novembre, et 200 000 sur décembre (`partial`) |
| plus que le reste dû sur le bail | 422 : `Le montant versé (…) dépasse le reste dû sur ce bail (…).` |

`period_start` et `period_end` sont acceptés mais **ignorés** : inutile de les demander.

**B. Versement sur une échéance précise** : `POST /factures/{id}/payments`, permission
`paiements.create`, même corps (`amount`, `method`, `paid_at`, `notes`).

Le versement va **uniquement** sur cette facture. Payer plus que le reste de cette
échéance donne un 422.

🔴 **Les échéances se règlent dans l'ordre.** Une échéance n'est payable que si **toutes
les échéances plus anciennes du bail sont soldées**. Sinon 422 :
`L'échéance du 10/02/2026 n'est pas encore soldée : réglez d'abord les échéances les plus anciennes.`
Concrètement : n'afficher le bouton « Payer » que sur la **plus ancienne** échéance
ouverte (`unpaid` ou `partial`) du bail. Les échéances `cancelled` ne comptent pas.

**Réponse des deux** : `{ "success": true, "message": "…", "data": { …versement… } }`.

Un versement : `id`, `contract_id`, `facture_id` (la **première** échéance réglée),
`amount`, `allocated_amount`, `method`, `paid_at` (`"2026-02-01 00:00:00"`), `status`,
`receipt_number`, `receipt_url`, `notes`.

### 8.3 Reçus (quittances)

- 🟢 **Chaque versement produit un reçu PDF numéroté** (`QUI-2026-00042`), y compris à
  la signature et au renouvellement. Lien dans `receipt_url`, numéro dans
  `receipt_number` (peut être `null` pour de très anciens versements).
- Le PDF liste les mois réglés, avec « Soldé » ou « Reste à payer ». Son titre est
  « Quittance de loyer » si tout est soldé, « Reçu de paiement » sinon.
- Le locataire est prévenu dans l'app, et par email s'il en a un.

### 8.4 Envoyer les factures

- `POST /factures/{id}/send` (permission `invoices.send`) : envoie une facture au locataire.
- `POST /factures/send-bulk` : envoie toutes les factures impayées **de l'agence**, en
  ignorant les baux résiliés.

### 8.5 Rappels automatiques et leurs réglages (🟢 nouveau)

Chaque jour à 8h, l'API relance les échéances non soldées. Par défaut : 3 jours avant, le
lendemain, puis chaque semaine. L'agence reçoit un récapitulatif de ses retards.

**Ce calendrier se règle maintenant à trois niveaux**, du plus général au plus précis :
la plateforme (les super admins), l'agence, puis un locataire. Le niveau le plus précis
gagne, **réglage par réglage**.

| Réglage | Sens | Bornes | Plateforme |
|---|---|---|---|
| `enabled` | le locataire reçoit-il des rappels ? | booléen | `true` |
| `days_before` | rappel N jours avant l'échéance ; 0 = aucun | 0 à 15 | 3 |
| `days_after` | premier rappel de retard N jours après l'échéance (1 = le lendemain) | 1 à 30 | 1 |
| `repeat_every` | relance tous les N jours tant que c'est impayé | 1 à 30 | 7 |

**Pourquoi « réglage par réglage »** : une agence qui ne veut relancer qu'au 5ᵉ jour ne
change que `days_after`. Elle garde les trois autres valeurs de la plateforme, et suit la
plateforme si elle les modifie. Un client fidèle peut de même n'avoir que `enabled = false`.

**Deux règles à expliquer dans l'écran** :
- couper les rappels d'un locataire (`enabled = false`) **ne coupe pas l'alerte de
  l'agence** : ses retards restent dans le récapitulatif, parce que c'est l'argent de
  l'agence ;
- **ces réglages ne changent que les rappels, pas le retard.** Une échéance du 10 est en
  retard dès le 11 partout (fiche du bail, `payment_status`, tableau de bord), même si
  l'agence ne relance qu'au 15. Sinon, le même impayé serait compté différemment selon
  l'agence.

**Les routes :**

| Route | Permission | Pour quel écran |
|---|---|---|
| `GET` / `PUT /admin/reminder-settings` | super admin | réglages de la plateforme |
| `GET` / `PUT /reminder-settings` | `reminders.manage` | paramètres de l'agence |
| `GET` / `PUT` / `DELETE /locataires/{id}/reminder-settings` | `reminders.manage` | fiche d'un locataire |

- `PUT` ne change **que les champs envoyés**. Pour l'agence et le locataire, envoyer `null`
  remet le réglage en héritage. Pour la plateforme, `null` est refusé (422) : tout en hérite.
- `DELETE` remet le locataire entièrement sur les réglages de l'agence.
- Erreurs : 422 hors bornes (message en français par champ), 403 sans la permission, 404
  pour le locataire d'une autre agence, 403 sur `/reminder-settings` pour un compte sans
  agence (le super admin utilise `/admin/reminder-settings`).

**Réponse de la plateforme :**
```json
{ "success": true, "data": { "enabled": true, "days_before": 3, "days_after": 1, "repeat_every": 7 } }
```

**Réponse d'une agence ou d'un locataire** (ici un locataire dont l'agence relance au 5ᵉ
jour, et qui ne reçoit plus de rappels) :
```json
{
  "success": true,
  "data": {
    "overrides": { "enabled": false, "days_before": null, "days_after": null, "repeat_every": null },
    "effective": {
      "enabled":      { "value": false, "source": "tenant" },
      "days_before":  { "value": 3,     "source": "platform" },
      "days_after":   { "value": 5,     "source": "agency" },
      "repeat_every": { "value": 7,     "source": "platform" }
    }
  }
}
```
- `overrides` : ce que **ce niveau** change ; `null` = hérité. C'est ce que le formulaire
  édite.
- `effective` : ce qui s'applique vraiment, et d'où ça vient (`platform`, `agency`,
  `tenant`). À afficher à côté de chaque champ hérité, par exemple « 5 jours (réglage de
  l'agence) », avec un bouton « revenir à la valeur par défaut » qui envoie `null`.
- Une réponse de `PUT` ou `DELETE` contient aussi `message`.

---

### 8.6 Pénalités de retard (🟢 nouveau)

Le contrat complet est dans [late-fee-response.md](late-fee-response.md) : lisez-le en
entier, il explique pourquoi les pénalités fonctionnent ainsi. Les 4 étapes sont livrées ;
[late-fee-delivery.md](late-fee-delivery.md) résume ce qui a été précisé en codant.

**Les réglages en cascade**, plateforme → agence → bien → locataire :

| Route | Permission | Écran |
|---|---|---|
| `GET/PUT /admin/late-fee-settings` | super admin | réglages de la plateforme |
| `GET/PUT /late-fee-settings` | `late_fees.manage` | paramètres de l'agence |
| `GET/PUT/DELETE /properties/{id}/late-fee-settings` | `late_fees.manage` | fiche d'un bien |
| `GET/PUT/DELETE /locataires/{id}/late-fee-settings` | `late_fees.manage` | fiche d'un locataire |

Même forme de réponse que les rappels (8.5) : `overrides` (ce que ce niveau change) et
`effective` (la valeur appliquée et sa provenance : `platform`, `agency`, `property` ou
`tenant`). Le `GET` d'un locataire ajoute `via_property`, le bien de son bail en cours.

Trois règles à respecter dans les formulaires :
- **`rate_type` et `rate_value` s'envoient ensemble** (ou les deux à `null` pour hériter),
  sinon 422 ;
- **`cap_amount: 0` = « pas de plafond »**, `null` = « j'hérite » ;
- **les bornes** : `grace_days` 0 à 60, `rate_value` 0 à 20 en `percentage` ou un entier
  jusqu'à 10 000 000 en `fixed`, `cap_amount` 0 à 10 000 000.

Au départ, la plateforme a `enabled: false` : rien ne change tant qu'une agence n'active
pas les pénalités. Rappel important du contrat : ces réglages décident de ce que **les
nouveaux baux** proposeront ; ils ne changent jamais un bail déjà signé.

**Le reste** (détail dans `late-fee-response.md` §7) :
- un bail porte `late_fee_terms` (copié à la signature, imprimé sur le contrat), modifiable
  par `PUT/DELETE /locations/{id}/late-fee-terms` ;
- une échéance porte `late_fee` (dont `balance`) et `total_due` ; son `status` et son
  `balance_due` ne concernent que le loyer et les charges ;
- `PUT /factures/{id}/late-fee/waive` annule une pénalité pas encore payée ;
- sur les paiements d'une échéance, `allocated_to` (`due` ou `late_fee`) ;
- `GET /dashboard` gagne `late_fees`, un mandat gagne `late_fees_to_bailleur`, un relevé
  gagne `totals.late_fees_collected` et `late_fees` ;
- nouveau type de notification : `penalite_retard`.

## 8 ter. 🟢 Bailleurs, mandats et relevés (nouveau)

Le contrat complet est dans [bailleur-response.md](bailleur-response.md) : §6.1 (bailleurs),
§6.2 (mandats), §6.3 (relevés), et l'encadré d'avancement en tête du document. En bref :
- un nouvel écran **Bailleurs** : liste (recherche, filtre `archived`), fiche avec ses
  mandats, création, modification, archivage, restauration ;
- sur la fiche d'un bien : le **mandat en cours** (`mandate`, ou `null` = bien de l'agence),
  l'historique (`GET /properties/{id}/mandates`), et les actions « confier à un bailleur »,
  « corriger », « mettre fin au mandat » ;
- rien à faire pour le contrat de bail : `contrat_url` nomme maintenant le bon bailleur et
  affiche le vrai loyer mensuel ;
- sur la fiche d'un bailleur, un onglet **Relevés** : la liste (mois ouverts, relevés
  clôturés), le détail d'un mois, les boutons « Clôturer » (si `can_close`) et « Enregistrer
  le reversement » (si `status = closed` et `totals.payable > 0`), le PDF téléchargé avec
  le jeton, et les **ajustements** (ajouter, retirer tant qu'ils ne sont pas comptés) ;
- `balance_due` sur la fiche : ce que l'agence doit encore au bailleur ;
- un mandat compté par un relevé clôturé ne se corrige plus (422) : masquez « Corriger »
  quand l'API le refuse, ou affichez son message ;
- sur la fiche d'un bailleur, les boutons **« Donner un accès »**, « Réinitialiser le mot
  de passe » et « Retirer l'accès » (selon `has_access`, permission `bailleurs.access`),
  avec l'affichage unique des `credentials`, comme pour un locataire ;
- le **portail du bailleur**, dans la section `/bailleur/...` : connexion, mot de passe
  oublié (`/bailleur/reset-password`), mes biens, mes relevés et leur PDF, changement de
  mot de passe (`bailleur-response.md` §6.4 et l'encadré de l'étape 3).

---

## 8 bis. 🟢 Tableau de bord (`GET /dashboard`, nouveau)

Réponse à votre demande [dashboard-requirements.md](dashboard-requirements.md) : tout est
dans [dashboard-response.md](dashboard-response.md) (contrat, et les raisons des quelques
différences). En bref :
- un bloc vaut `null` quand le rôle ne voit pas ces données ailleurs : n'afficher la carte
  que si son bloc n'est pas `null` ;
- `revenue_trend` compte l'argent le mois où il est entré, `rent_collection` les échéances
  du mois ;
- le reçu s'écrit `QUI-…` ; `unite_location` contient aussi `unit_code`.

---

## 9. Récapitulatif : par où commencer

| Priorité | Écran | Tâche |
|---|---|---|
| 0 | Création de bail | 🔴 **envoyer `montant_recu`** (le champ « montant » du formulaire existe mais n'est pas envoyé : sans lui l'API répond 422). Idem au renouvellement |
| 0 bis | Baux | onglet « Baux à traiter » (`?term=ended` et `ending_soon`), badge `term` (7.3 bis) |
| 0 ter | Baux | champs `caution` et `caution_recue` à la création ; formulaire de résiliation avec le règlement de la caution (7.5) ; bouton « Encaisser la caution » (7.4 bis) |
| 0 quater | Baux, factures | champ `charges` à la création (pré-rempli avec `monthly_charges` de l'unité) ; afficher loyer et charges séparément sur les échéances (`rent_amount`, `charges_amount`) |
| 1 | Intercepteur HTTP | 403 suspendu → déconnexion ; 403 agence → écran d'attente ; 404 « Ressource introuvable. » ; 422 avec ou sans `errors` |
| 2 | Factures et paiements | une facture par échéance, statut `cancelled`, formulaire de paiement réduit au montant, 422 de trop-perçu, liens vers les reçus |
| 3 | Locataires | email facultatif, affichage unique des `credentials`, `telephone` et `sexe` renvoyés à chaque modification (6) |
| 4 | Personnel | `telephone`, `genre` et `roles` obligatoires, listes de rôles et de permissions depuis l'API, plus de locataires dans la liste (3) |
| 5 | Documents des biens | téléchargement avec le jeton (blob) au lieu d'un lien |
| 6 | Biens et unités | `has_units` déduit du type, statut `rented` retiré des choix, transitions de statut, messages 422 (5) |
| 7 | Menus | masquer agences, catalogue des types et contenu du site public pour les agences |
| 8 | Baux | `financial_summary.overdue`, plus de PUT/DELETE `/locations/{id}` |
| 9 | Connexion | écrans « mot de passe oublié » et `/reset-password` (2.8) ; bouton de réinitialisation sur la fiche locataire (6.4) |
| 10 | Partout | masquer les boutons selon `permissions` de `GET /me` (3.5) |
| 11 | Signalements | 🟢 nouvel écran « Signalements » : liste, détail, changement de statut et note (6 bis) |
| 12 | Formulaire d'un bien | 🟢 bouton « Ajouter un quartier / un secteur » dans les sélecteurs d'adresse (6 ter) |
| 13 | Rôles | 🔴 ne plus envoyer les permissions supprimées ; 🟢 afficher `label` dans l'écran des rôles (3.4) |
| 14 | Biens et unités | 🔴 retirer `code` du formulaire d'un bien ; afficher les nouvelles références ; gérer le 422 sur `unit_number` (5.1 bis) |
| 15 | Tableau de bord | 🟢 brancher le dashboard sur `GET /dashboard` ; masquer les cartes dont le bloc vaut `null` (8 bis) |
| 16 | Rappels de loyer | 🟢 écrans de réglage : plateforme (super admin), paramètres de l'agence, fiche d'un locataire (8.5) |
| 17 | Connexion | 🟢 utiliser `user.structure.status` et `user.permissions` de la réponse de `/login` ; gérer le 429 et le 401 du jeton périmé (2.1, 2.3) |
| 18 | Bailleurs | 🟢 écran Bailleurs, bloc « mandat » sur la fiche d'un bien, onglet Relevés, accès au portail (8 ter, `bailleur-response.md` §6.1 à §6.3) |
| 19 | Portail bailleur | 🟢 section `/bailleur/...` : connexion, mes biens, mes relevés, mot de passe (`bailleur-response.md` §6.4) |
| 20 | Pénalités de retard | 🟢 réglages (plateforme, agence, bien, locataire), conditions sur la fiche d'un bail, pénalité et annulation sur une échéance, case du mandat, bloc du tableau de bord (8.6, `late-fee-response.md`) |
| 21 | Prestataires | 🟢 écran « Prestataires » (carnet), sur un signalement : choix du prestataire, coût, facture jointe, bouton « Facturer au bailleur » ; preuve sur la ligne de réparation d'un relevé (6 bis, `vendor-workflow-delivery.md`) |
| 22 | Révision de loyer | 🟢 réglage de la cadence, badge et filtre « révision à faire », compteur du tableau de bord ; loyer du bail (`rent_amount`) partout et au renouvellement (7.3, 7.4, 7.5 bis, `rent-review-response.md`) |
