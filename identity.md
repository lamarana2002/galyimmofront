# Comptes, accès et rôles du back-office

Code : `src/Identity/` (voir son [README](../src/Identity/README.md)) : middlewares dans
`Http/Middleware`, règles d'attribution dans `Access/AgencyAccess.php`, validation dans
`Http/Requests`. Les locataires (app mobile) ont leur guide :
[tenant-identity.md](tenant-identity.md).

## Trois sortes de comptes

| Compte | `structure_id` | `droit` | Où il se connecte |
|---|---|---|---|
| Super admin de la plateforme | `NULL` | `admin` | `POST /login` (back-office), jeton **sans** agence |
| Personnel d'une agence | l'agence | `admin` (propriétaire) ou `user` | `POST /login`, jeton limité à l'agence (`structure:ID`) |
| Locataire | l'agence | `locataire` | `POST /mobile/login` uniquement |

- Un membre d'agence reçoit **toujours** un jeton limité à son agence, quels que soient
  ses rôles. Seul un compte sans agence est super admin. Ne jamais redonner un jeton sans
  agence sur la foi d'un rôle : un rôle s'attribue, une agence non.
- `POST /login` refuse les locataires (403), `/mobile/*` refuse le personnel.

## Les barrières, dans l'ordre

| Middleware | Où | Refuse |
|---|---|---|
| `auth:sanctum` | toutes les routes connectées | pas de jeton (401) |
| `user.active` | toutes les routes connectées, mobile compris | compte suspendu ou rejeté : 403, et son jeton est supprimé |
| `staff` | tout le back-office | un compte locataire (403) |
| `structure.approved` | le back-office, sauf voir et modifier sa propre agence | agence `pending`, `rejected` ou `blocked` : 403 avec `structure_status` ; agence supprimée : 403 avec `structure_status: deleted` |
| `super-admin` | agences (sauf la sienne), catalogue des types, contenu du site public, géographie | tout compte qui a une agence |
| `permission:xxx` | chaque route du back-office d'agence | un membre dont aucun rôle ne donne la permission (403). Le super admin passe |

Routes ouvertes à tout compte connecté et actif : `me`, `logout`, `notifications`. Le profil back-office (`/profile`) est réservé au personnel : un locataire
modifie le sien par `/mobile/profile`, qui garde son identifiant de connexion à jour. Une agence en attente garde donc la connexion, son profil
et la fiche de son agence : le front affiche son statut grâce à `structure_status`.

Suspendre un membre (`PUT /users/{id}` avec `status: suspended`) coupe ses sessions tout
de suite. Changer son mot de passe coupe ses **autres** sessions.

### Une agence supprimée

La suppression d'une agence est douce (`SoftDeletes`) : ses membres gardent leur
`structure_id`, mais `$user->structure` devient vide. **Attention** : « pas d'agence »
veut normalement dire « super admin ». C'est pourquoi `structure.approved` et `/login`
testent explicitement `structure_id !== null && structure === null` et refusent (403
« Votre agence a été supprimée »). En plus, `DELETE /structures/{id}` supprime tout de
suite les jetons de son **personnel**. Ses **locataires** gardent l'app mobile, en lecture :
ils ne sont pas responsables de ce qui arrive à l'agence (même choix pour une agence
bloquée).

## Sessions : jetons Sanctum

- **Durée de vie glissante** : un jeton inutilisé depuis `sanctum.idle_expiration` minutes
  (30 jours, `SANCTUM_IDLE_MINUTES`) est refusé (401). Chaque requête repousse la limite :
  quelqu'un qui se sert de l'app chaque semaine ne se reconnecte jamais. C'est fait par
  `Sanctum::authenticateAccessTokensUsing()` dans `AppServiceProvider`, car l'option
  `expiration` de Sanctum compte depuis la création, pas depuis le dernier usage.
- Les jetons périmés sont supprimés chaque nuit à 3h (`prune-idle-tokens`, `routes/console.php`).
- **Limites de débit** (`AppServiceProvider`, réponses 429 en français) :

  | Route | Limite |
  |---|---|
  | `POST /login`, `POST /mobile/login` | 5 par minute pour un même identifiant, 20 par minute pour une même adresse IP |
  | `POST /inscription` | 3 par heure pour une même adresse IP |
  | mot de passe oublié | voir plus bas |

  La limite par identifiant bloque l'essai de mots de passe sur un compte, même depuis
  plusieurs adresses. Elle ne dure qu'une minute : un attaquant ne peut pas bloquer
  durablement un vrai utilisateur.

## Inscription d'une agence

`POST /inscription` crée l'agence (`pending`) et son propriétaire : `droit = admin`, rôle
`proprietaire` dans l'équipe de l'agence. Le super admin l'approuve ensuite
(`PUT /structures/{id}/status`).

**Qui est prévenu** (`src/Identity/Notifications`, en file d'attente, dans l'app et par
email) :
- à l'inscription : **tous les super admins** (`AgencyRegisteredNotification`, type
  `nouvelle_agence`) ;
- à chaque changement de statut (approuvée, refusée, bloquée, débloquée) : **les
  propriétaires de l'agence** (`AgencyStatusChangedNotification`, type `statut_agence`).

`Galyimmo\Identity\Access\Recipients` retrouve ces destinataires. Les rôles étant par
équipe, chaque recherche se place sur la bonne équipe (0 pour les super admins), puis
remet l'équipe d'avant.

`/login` et `/me` renvoient le même utilisateur : rôles, **toutes** les permissions (rôles
compris) et l'agence avec son `status`. Le front sait donc dès la connexion s'il doit
afficher l'écran « agence en attente ».

## Rôles et permissions (spatie/laravel-permission, mode équipes)

- L'**équipe** d'un rôle est l'agence (`structure_id`, `0` pour la plateforme). Avant
  d'attribuer ou de tester un rôle hors d'une requête, appeler
  `setPermissionsTeamId($agencyId)`, sinon on lit les rôles d'une autre équipe.
- Rôles système (`structure_id NULL`) : `super-admin`, `proprietaire`, `gestionnaire`,
  `agent`, `locataire`. Une agence peut créer ses propres rôles.
- **Une seule source de vérité : `Galyimmo\Identity\Access\BaseRoles`.** Elle déclare les
  41 permissions (groupées par ressource, chacune avec son libellé français) et la matrice
  des rôles de base (`properties.*` = toutes les actions sur les biens). Le seeder l'écrit
  en base, `AgencyAccess` en tire ce qu'une agence peut donner, `GET /permissions` en
  renvoie les libellés. **Ajouter une permission** : la déclarer dans `BaseRoles`, la poser
  sur une route, relancer le seeder. `PermissionCatalogTest` échoue si une permission est
  déclarée sans être vérifiée nulle part, ou vérifiée sans être déclarée.
- Le locataire n'a **aucune** permission : l'app mobile vérifie le rôle `locataire`. Les
  agences, la géographie (hors ajout de quartiers et secteurs) et le contenu du site sont
  gardés par le middleware `super-admin`, pas par des permissions.
- **Les rôles de base** (`proprietaire`, `gestionnaire`, `agent`) sont **partagés par toutes
  les agences** et définis par `BaseRoles`. Une agence les voit et les
  attribue, mais ne peut ni les renommer, ni changer leurs permissions, ni les supprimer
  (403, `RoleController::baseRoleRefused`) : le code s'appuie sur leur nom (inscription,
  dernier propriétaire), et modifier un rôle partagé changerait les droits de toutes les
  agences. Pour d'autres droits, l'agence crée son propre rôle.
- `GET /roles` et `GET /roles/{id}` montrent exactement les rôles attribuables
  (`AgencyAccess::assignableRoles`) : jamais `super-admin` ni `locataire`.
- `Galyimmo\Identity\Access\AgencyAccess` dit ce qu'une agence peut **donner** :
  - rôles : les rôles système d'agence et ses propres rôles, jamais `super-admin` ni
    `locataire`, jamais le rôle d'une autre agence ; un rôle ne peut pas porter un nom
    réservé ;
  - permissions : toutes celles de `BaseRoles`, sauf `structures.update` (réservée au
    propriétaire), la même liste que `GET /permissions` affiche.
  Les règles de validation `AssignableRole` et `AssignablePermission` l'appliquent.
- Chaque route du back-office d'agence porte sa permission (`routes/api.php`,
  `->middleware('permission:…')` ou `->middlewareFor(...)` sur les ressources). Le
  middleware `EnsureHasPermission` règle l'équipe spatie sur l'agence avant de vérifier.
  Refus : `{ "success": false, "message": "Vous n'avez pas la permission d'effectuer cette action." }` (403).

### Matrice des rôles (`BaseRoles::ROLES`)

| Domaine | proprietaire | gestionnaire | agent |
|---|---|---|---|
| Biens, unités (lire / créer, modifier / supprimer) | ✅ / ✅ / ✅ | ✅ / ✅ / ❌ | ✅ / ❌ / ❌ |
| Documents des biens (lire / déposer / supprimer) | ✅ / ✅ / ✅ | ✅ / ✅ / ❌ | ✅ / ❌ / ❌ |
| Locataires (lire / créer / modifier / supprimer) | ✅ ✅ ✅ ✅ | ✅ ✅ ✅ ❌ | ✅ ✅ ❌ ❌ |
| Baux (lire / créer / renouveler / résilier) | ✅ ✅ ✅ ✅ | ✅ ✅ ✅ ✅ | ✅ ❌ ❌ ❌ |
| Factures (lire / encaisser un paiement / envoyer les relances) | ✅ ✅ ✅ | ✅ ✅ ✅ | ✅ ✅ ❌ |
| Signalements des locataires (lire / traiter) | ✅ ✅ | ✅ ✅ | ✅ ❌ |
| Réglages des rappels de loyer, agence et locataires (`reminders.manage`) | ✅ | ✅ | ❌ |
| Écrire un email à un locataire (`locataires.contact`) | ✅ | ✅ | ✅ |
| Personnel, rôles | ✅ | ❌ | ❌ |
| Sa propre agence (modifier) | ✅ | ❌ | ❌ |

Correspondance des routes : stats → `.index` ; statut, publication, photos d'un bien ou
d'une unité → `.update` ; renouveler un bail → `locations.update`, le résilier →
`locations.delete` ; encaisser → `paiements.create` ; factures → `invoices.index/show/send` ;
téléchargement d'un document → `documents.show` ; suspendre un membre → `users.block`.

Le seeder remet une base existante exactement sur cette matrice : il crée les permissions
manquantes, **supprime celles qui ne sont plus déclarées** (et leurs liens aux rôles et aux
membres), et donne à chaque rôle de base exactement ses permissions. Les rôles propres aux
agences gardent les leurs, moins celles supprimées. Commande : `php artisan db:seed
--class=RolesAndPermissionsSeeder`, puis `php artisan permission:cache-reset`.

### Règles du personnel

- Un membre est créé avec **au moins un rôle** (`roles` obligatoire) : sans rôle il ne
  pourrait rien faire.
- Une agence garde **toujours un propriétaire actif** : le dernier ne peut être ni
  suspendu, ni supprimé, ni privé du rôle `proprietaire` (422).
- Suspendre ou réactiver un membre demande `users.block`.

## Personnel (`/users`)

- Ne montre que le personnel : un locataire répond 404 (on le gère par `/locataires`).
- Création : `telephone` (unique, normalisé sur 9 chiffres) et `genre` obligatoires ;
  `pays`, `ville`, `adresse` valent par défaut Guinée, Conakry, « Non spécifiée ». Le mot
  de passe part par email (`UserWelcomeMail`).

## Écrire un email (`POST /send-email`)

Les fenêtres « Contacter » du back-office passent par cette route. Ce n'est **pas** un relais
ouvert (`Galyimmo\Identity\Http\Mail\SendEmailController`) :

- personnel d'une agence approuvée, avec `locataires.contact` ; un locataire reçoit 403 ;
- une agence n'écrit qu'à **ses** locataires : l'adresse doit être l'email d'un locataire de
  l'agence (le filtre par agence fait le reste), sinon 422 « Ce destinataire n'est pas un de vos locataires. » ;
- le super admin écrit à n'importe quel **compte** de la plateforme (propriétaire d'agence…),
  jamais à une adresse inconnue ;
- le mail part de l'adresse de la plateforme mais **au nom de l'agence** (nom d'expéditeur et
  signature), et la réponse du destinataire va à **celui qui a écrit** (`Reply-To`) ;
- 20 envois par minute au plus, mis en file d'attente (`queue`).

## Profil (`PUT /profile`)

Le téléphone (normalisé, unique), le genre, l'adresse, la ville et le pays peuvent changer
mais pas être vidés : ce sont des colonnes obligatoires.

## Mot de passe oublié

Trois chemins, selon le compte. Toutes les routes publiques répondent **la même chose que
le compte existe ou non**, pour qu'on ne puisse pas tester quels emails ou numéros sont
inscrits. Un changement réussi **coupe toutes les sessions** du compte.

| Compte | Demande | Réinitialisation | Canal |
|---|---|---|---|
| Personnel et super admin | `POST /forgot-password` (`email`) | `POST /reset-password` (`email`, `token`, `password`, `password_confirmation`) | lien par email vers `{FRONTEND_URL}/reset-password?token=…&email=…` |
| Locataire avec email | `POST /mobile/forgot-password` (`login` : email ou téléphone) | `POST /mobile/reset-password` (`login`, `code`, `password`, `password_confirmation`) | code à 6 chiffres par email |
| Locataire sans email | — | `POST /locataires/{id}/reset-password` (permission `locataires.update`) | nouveau mot de passe montré **une fois** à l'agent (`credentials`) |

**Le lien du personnel** passe par le *password broker* de Laravel (table
`password_reset_tokens`, `config/auth.php`) : valable **60 minutes**, une seule fois, et
une seule demande par minute et par email (les suivantes sont ignorées en silence).
`FRONTEND_URL` (`config('app.frontend_url')`, par défaut `http://localhost:4200`) est
l'adresse du back-office Angular, qui doit avoir une page `/reset-password`.

**Le code mobile** (`Galyimmo\Identity\PasswordReset\TenantResetCodes`, table
`tenant_password_reset_codes`) : un seul code en attente par compte, stocké chiffré ;
en demander un nouveau remplace l'ancien. Il meurt après **15 minutes**, **5 mauvais
essais**, ou une fois utilisé. Le locataire est retrouvé comme à la connexion
(`Access\TenantLogin` : identifiant, email ou téléphone sous n'importe quelle forme).

**Qui ne reçoit rien** (même réponse quand même) : un compte suspendu ou rejeté, le
personnel d'une agence bloquée, un locataire archivé ou sans email, un locataire qui
demande par la route du personnel et inversement.

**Limite de débit** (`RateLimiter::for('password-reset')` dans `AppServiceProvider`),
comptée par IP **et par route** : 5 demandes par minute sur `forgot-password` (chaque
demande envoie un email), 10 essais par minute sur `reset-password`.

Les deux mails (`Identity\Mail\StaffPasswordResetMail`, `TenantPasswordResetCodeMail`)
passent par la file : sans le worker `queue`, rien ne part (voir
[dev-environment.md](dev-environment.md)). En dev, ils arrivent dans Mailpit.

## Tests

`tests/Feature/Api/Identity/` : accès au back-office, attribution des rôles, personnel,
statut des comptes et des agences, changement de mot de passe, mot de passe oublié
(`PasswordResetTest`), contenu du site public.
