# Changements de l'API à reporter dans le back-office Angular

**Période :** décembre 2026, branches `chore/docker-dev-setup` → `fix/lease-amount-required`.
**Ce qui ne change pas :** les URL et les méthodes HTTP de l'API, sauf une exception
signalée plus bas (`/locations/{id}` en PUT, PATCH et DELETE).

Ce document liste ce que le front doit adapter, écran par écran. **Ne suppose pas que le
front actuel connaît déjà la logique de l'API** : les sections 7 (baux) et 8 (factures et
paiements) décrivent le contrat complet de ces routes (payload, réponses, erreurs,
règles), à suivre tel quel. La traduction des statuts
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
| `Vous n'avez pas la permission d'effectuer cette action.` | le rôle de l'utilisateur ne permet pas cette action (voir 3.4) | afficher le message ; ne **pas** déconnecter |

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

### 2.5 🟢 Mot de passe oublié (nouveau)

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

Le lien est valable 60 minutes et ne sert qu'une fois. L'adresse du front utilisée dans
le lien vient de `FRONTEND_URL` dans le `.env` de l'API : la changer pour la prod.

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
| `roles[]` | **obligatoire**, au moins un rôle (identifiants) |
| `permissions[]` | facultatif (identifiants) |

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

### 3.4 Permissions vérifiées sur chaque route

🔴 Chaque route du back-office vérifie maintenant la permission du rôle (403 sinon,
voir 1.2). En résumé :

| Rôle | Peut |
|---|---|
| `proprietaire` | tout dans son agence, y compris le personnel, les rôles et la fiche de l'agence |
| `gestionnaire` | biens et unités (sans supprimer), locataires (sans supprimer), baux (créer, renouveler, résilier), paiements, relances, dépôt de documents |
| `agent` | lecture, créer un locataire, encaisser un paiement |

Matrice complète : [identity.md](identity.md#matrice-des-rôles-rolesandpermissionsseeder).

🟢 **Masquer les boutons** : `GET /me` renvoie `permissions` (la liste des noms, rôles
compris). Par exemple, n'afficher « Résilier » que si `locations.delete` y figure.

🟠 Personnel :
- `roles` est **obligatoire** à la création d'un membre (au moins un rôle) ;
- le dernier propriétaire de l'agence ne peut être ni suspendu, ni supprimé, ni privé du
  rôle (422 : `C'est le dernier propriétaire de l'agence : désignez d'abord un autre
  propriétaire.`) ;
- suspendre ou réactiver un membre demande la permission `users.block`.
- 🟢 Nouvelles permissions attribuables : `invoices.index`, `invoices.show`,
  `invoices.send`, `roles.index`, `roles.manage`.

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
- 🟢 Dans le détail et la liste des biens, chaque unité de `units[]` contient maintenant
  **`unit_type_id` et `unit_type`** (`{ id, name, slug }`, par exemple « Appartement »).
  `unit_type` vaut `null` si l'unité n'a pas de type propre ; pour un bien simple, le type
  est celui du bien (`property_type`).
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
- 🟢 **Nouveau bouton « Réinitialiser le mot de passe »** sur la fiche d'un locataire
  (permission `locataires.update`), surtout pour ceux **sans email** qui ne peuvent pas
  recevoir le code de l'app : `POST /locataires/{id}/reset-password`. La réponse contient
  un bloc `credentials` (`login`, `password`) à afficher **une seule fois**, comme à la
  création. Le locataire est déconnecté de l'app. 422 si le locataire n'a pas de compte
  mobile.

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
| `montant` | total du bail ((loyer + charges) × durée) |
| `charges` | 🟢 charges mensuelles convenues à la signature (`0` si aucune) |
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

### 8.5 Rappels automatiques (rien à faire côté front)

Chaque jour à 8h, l'API relance les échéances non soldées : 3 jours avant, le lendemain,
puis chaque semaine. L'agence reçoit un récapitulatif.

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
| 3 | Locataires | email facultatif, affichage unique des `credentials` |
| 4 | Personnel | `telephone` et `genre` obligatoires, listes de rôles et de permissions depuis l'API, plus de locataires dans la liste |
| 5 | Documents des biens | téléchargement avec le jeton (blob) au lieu d'un lien |
| 6 | Biens et unités | `has_units` déduit du type, statut `rented` retiré des choix, messages 422 |
| 7 | Menus | masquer agences, catalogue des types et contenu du site public pour les agences |
| 8 | Baux | `financial_summary.overdue`, plus de PUT/DELETE `/locations/{id}` |
| 9 | Connexion | écrans « mot de passe oublié » et `/reset-password` ; bouton de réinitialisation sur la fiche locataire |
