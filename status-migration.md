# Statuts traduits en anglais — note de migration

**Date :** 23 octobre 2026
**Portée :** backend uniquement, aucune route déplacée
**⚠️ 4 changements cassants à adapter côté front** (détaillés ci-dessous)

Tous les champs de statut de l'API sont désormais en anglais. Deux bugs de cohérence ont été corrigés au passage. La migration de données est déjà appliquée en base — les changements ci-dessous sont déjà live.

---

## Résumé des changements cassants

1. Les valeurs de statut **User**, **Structure** et **Location/Locataire** changent de graphie (français → anglais).
2. Les colonnes **Ticket** sont renommées (`statut`→`status`, `categorie`→`category`) et leurs valeurs traduites.
3. **Facture** et **Paiement** exposent maintenant leurs vraies valeurs DB (3 états au lieu de 2 auparavant).
4. La messagerie mobile (`/mobile/messages`), qui ne fonctionnait pas du tout avant, est réparée avec des clés en anglais.

---

## User

Champ `status` — `POST /api/v1/login`, `GET /api/v1/me`, `GET|POST|PUT /api/v1/users`

| Avant | Maintenant |
|---|---|
| `actif` | `active` |
| `suspendu` | `suspended` |
| `rejete` | `rejected` |

> Les comptes existants ont été migrés en base. `PUT /api/v1/users/{id}` n'accepte plus que `active`/`suspended` en entrée.

---

## Structure

Champ `status` — `GET|POST|PUT /api/v1/structures`, `PUT /api/v1/structures/{id}/status`

| Avant | Maintenant |
|---|---|
| `en attente` | `pending` |
| `approuve` | `approved` |
| `rejete` | `rejected` |
| `bloquer` | `blocked` |

> Les transitions métier de `PUT /structures/{id}/status` n'ont pas changé de logique, seulement de graphie (ex. `pending → approved` toujours autorisé, `pending → blocked` toujours refusé).

---

## Location & Locataire

`GET /api/v1/locations`, `GET /api/v1/locataires/{id}`

**Location.status**

| Avant | Maintenant |
|---|---|
| `actif` | `active` |

**Locataire.status** (calculé, pas de colonne)

| Avant | Maintenant |
|---|---|
| `actif` | `active` |
| `archive` | `archived` |

**Sous-objet `locataire.locations[].status`** — renvoyait `en cours` / `termine` en dur. Renvoie maintenant la vraie valeur de `Location.status` (donc `active`), ou `terminated` si le contrat est archivé (soft-deleted).

---

## Ticket

Signalements locataires — `GET|POST /api/v1/mobile/tickets`

**Colonnes renommées**

| Avant | Maintenant |
|---|---|
| `statut` | `status` |
| `categorie` | `category` |

> Le champ envoyé par le front à la création d'un ticket (`POST .../tickets`) doit maintenant s'appeler `category` au lieu de `categorie`.

**Valeurs de `status` traduites**

| Avant | Maintenant |
|---|---|
| `ouvert` | `open` |
| `en_cours` | `in_progress` |
| `resolu` | `resolved` |
| `ferme` | `closed` |

**Valeurs de `category` traduites**

| Avant | Maintenant |
|---|---|
| `plomberie` | `plumbing` |
| `electricite` | `electrical` |
| `menuiserie` | `carpentry` |
| `serrurerie` | `locksmith` |
| `peinture` | `painting` |
| `climatisation` | `air_conditioning` |
| `autre` | `other` |

> Table vide en base au moment de la migration (aucun ticket réel créé encore) — aucune donnée n'a eu besoin d'être retraduite, seulement le schéma et le code.

---

## Facture & Paiement

`GET /api/v1/factures` — ce n'était pas un problème de langue, les valeurs DB étaient déjà en anglais. Le souci : l'API en cachait une partie.

**Facture.status** — granularité restaurée. L'API ne renvoyait que 2 états en remappant la vraie valeur ; elle renvoie maintenant la valeur réelle, à 3 états :

| Avant (API) | Maintenant (= valeur DB réelle) |
|---|---|
| `pending` | `unpaid` ou `partial` |
| `completed` | `paid` |

**Paiement.status** — granularité restaurée :

| Avant (API) | Maintenant (= valeur DB réelle) |
|---|---|
| `pending` | `pending` ou `rejected` |
| `completed` | `validated` |

> Avant, un paiement **rejeté** apparaissait comme `pending` dans l'API — impossible à distinguer d'un paiement simplement pas encore traité. C'est corrigé.

---

## Messagerie mobile

`GET|POST /api/v1/mobile/messages`

**Endpoint réparé — ne fonctionnait pas du tout avant.** Le contrôleur interrogeait des colonnes qui n'existent pas (`telephone`, `nom`, `sujet`, `statut` au lieu de `phone`, `name`, `subject`, `status`). La liste plantait, l'envoi perdait les données. En le corrigeant, les clés de réponse ont été alignées en anglais :

| Avant (prévu, jamais fonctionnel) | Maintenant |
|---|---|
| `sujet` | `subject` |
| `statut` | `status` (valeurs : `new` / `read` / `replied` / `archived`) |
| `lu` (booléen) | `is_read` |

> Le champ d'entrée pour envoyer un message (`POST .../messages`) s'appelle maintenant `subject` au lieu de `sujet`.

---

## Déjà en anglais — rien à faire

Pour référence, ces statuts n'ont pas changé :

| Entité | Champ | Valeurs |
|---|---|---|
| Property | `status` | `available`, `rented`, `sold`, `for_rent`, `for_sale`, `under_renovation` |
| UniteLocation | `status` | `available`, `rented`, `maintenance`, `reserved` |
| ContactRequest | `status` | `new`, `read`, `replied`, `archived` |

---

## Checklist côté front

- [ ] Remplacer toute comparaison/affichage sur les anciennes valeurs `User.status` (`actif`/`suspendu`/`rejete`) par les nouvelles.
- [ ] Idem pour `Structure.status` (`en attente`/`approuve`/`rejete`/`bloquer`).
- [ ] Idem pour `Location.status` et `Locataire.status` (`actif`/`archive`).
- [ ] Renommer `categorie`→`category` et `statut`→`status` partout où un ticket est créé ou affiché, et traduire les valeurs du select catégorie.
- [ ] Si l'écran Factures/Paiements affichait juste 2 badges (payé / en attente), prévoir le 3ᵉ état (`partial` pour les factures, `rejected` pour les paiements).
- [ ] Brancher (ou re-tester) l'écran de messagerie locataire mobile — il ne fonctionnait pas avant cette correction ; les clés de réponse sont `subject`/`status`/`is_read`.
