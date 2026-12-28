# Bailleurs (propriétaires tiers) — demande du front

**Qui écrit ce document :** le front (comme [dashboard-requirements.md](dashboard-requirements.md)).
C'est une proposition à discuter, pas une description de l'existant.

**D'où ça vient :** [platform-roadmap.md](platform-roadmap.md), points 2 (relevé mensuel)
et 3 (portail propriétaire). En creusant le point 2, on s'est rendu compte qu'il
présuppose quelque chose qui n'existe pas dans le modèle actuel : un bien appartient
toujours directement à l'agence, et `proprietaire` est seulement le rôle du compte
principal de l'agence — pas une vraie tierce personne à qui reverser un loyer. Les deux
points sont en réalité un seul chantier : sans ce tiers, il n'y a personne à qui envoyer
un relevé, ni à qui donner un accès.

**Pourquoi ça vaut le coup** : une agence immobilière gère très souvent des biens pour le
compte de tiers (mandat de gestion), en plus — ou à la place — de son propre patrimoine.
Ce document propose comment faire exister ce tiers dans le système.

**Mot choisi** : on l'appelle **bailleur** partout ci-dessous, jamais « propriétaire » —
ce mot désigne déjà le rôle du compte principal de l'agence (`identity.md`), et les deux
n'ont rien à voir : un bailleur n'est pas membre de l'agence, n'a aucune permission sur
le back-office, et dans certains cas sera son propre super admin absent (il ne gère rien,
il est juste payé).

---

## 1. Vue d'ensemble

Deux cas doivent coexister sur un même bien :
- **Bien propre** : l'agence est le bailleur. C'est le cas aujourd'hui, implicitement, et
  ça doit rester possible sans rien configurer.
- **Bien en mandat** : un bailleur tiers a confié le bien à l'agence contre une commission.
  L'agence encaisse les loyers, garde sa commission, reverse le reste.

Un bien **pointe vers son bailleur, ou vers rien** (= l'agence). Pas de nouvelle table de
biens séparée, juste un lien optionnel.

Un bailleur peut, **en option**, avoir un accès en lecture seule à ses biens — un portail
séparé du back-office de l'agence, comme l'app mobile l'est pour les locataires.

---

## 2. Le bailleur comme un compte, pas une simple fiche contact

Proposition : réutiliser `users` plutôt que créer une table et un système d'auth à part,
sur le même principe que les locataires (`identity.md`) :

| Compte | `droit` | Connexion | Permissions |
|---|---|---|---|
| Personnel d'agence | `admin` / `user` | `POST /login` | rôles de l'agence |
| Locataire | `locataire` | `POST /mobile/login` | aucune (rôle seul) |
| 🆕 Bailleur | `bailleur` | `POST /bailleur/login` | aucune (rôle seul) |

- `structure_id` = l'agence qui l'a créé (même scoping que le personnel et les locataires :
  un bailleur n'appartient qu'à une seule agence).
- Champs utiles : `prenom`, `nom`, `telephone` (unique plateforme, mêmes règles de
  normalisation que 1.3 de `front-changes.md`), `email` (facultatif — sert à donner un
  accès), `login` (facultatif, généralement l'email).
- `genre`, `pays`, `ville`, `adresse` : pas utiles ici, à rendre non obligatoires pour ce
  `droit` si ces colonnes sont `NOT NULL` dans la migration actuelle des `users`.
- **Un bailleur ne reçoit pas forcément d'accès.** Beaucoup voudront juste recevoir un PDF
  par email, sans jamais se connecter. L'accès (point 5) est une action séparée et
  explicite, pas automatique à la création.

### Rôle `bailleur`

Un rôle système `bailleur` (comme `locataire`), sans aucune permission — `/bailleur/*`
vérifie le rôle, pas une permission (même logique que l'app mobile).

---

## 3. Le bien et sa commission

Sur `properties`, deux colonnes nouvelles :

| Champ | Type | Règle |
|---|---|---|
| `bailleur_id` | FK nullable vers `users` | `null` = l'agence est le bailleur (comportement actuel, inchangé) |
| `commission_rate` | décimal nullable, 0–100 | pourcentage gardé par l'agence. Pertinent seulement si `bailleur_id` n'est pas `null` |

- Validation : `commission_rate` ne doit pouvoir être renseigné que si `bailleur_id`
  l'est aussi (422 sinon — pas de commission sans quelqu'un à qui reverser le reste).
- `bailleur_id`, une fois posé, doit référencer un `user` avec `droit = bailleur` et le
  **même `structure_id`** que le bien (404 sinon, comme partout ailleurs — 1.1 de
  `front-changes.md`).
- Ajouté aux payloads existants de création/modification d'un bien (`POST`/`PUT
  /properties`), pas de nouvelle route pour ça.
- Un bien dans les réponses gagne `bailleur` (objet `{ id, full_name, telephone }` ou
  `null`) et `commission_rate`.

**Question ouverte pour vous** : la commission doit-elle plutôt être au niveau du
bailleur (une seule fois, s'applique à tous ses biens) plutôt qu'au niveau du bien ? On a
choisi le bien parce qu'un même bailleur peut avoir des mandats à des taux différents
selon le bien — mais si ça complique inutilement côté back, dites-le, le front peut vivre
avec un taux par bailleur à la place.

---

## 4. Gérer ses bailleurs (côté agence)

Nouvelles routes, réservées à l'agence connectée (comme `/locataires`), avec une
permission proposée `bailleurs.index` / `.create` / `.update` / `.delete` (même style que
le reste — `identity.md` §Rôles) :

- `GET /bailleurs` : liste + recherche (nom, téléphone), paginée.
- `POST /bailleurs` : crée le bailleur. Minimum `prenom`, `nom`, `telephone`.
- `GET /bailleurs/{id}` : fiche détail, avec ses biens et le total de ce qu'il a touché
  depuis le début (pratique pour la fiche, pas juste pour le relevé mensuel).
- `PUT /bailleurs/{id}` : modifie l'identité.
- `DELETE /bailleurs/{id}` : **refusé** (422) tant qu'un bien pointe encore vers lui — il
  faut d'abord détacher ses biens (remettre `bailleur_id` à `null` ou à un autre
  bailleur), même règle de bon sens qu'ailleurs dans l'API.

---

## 5. Donner un accès (portail)

Action séparée, volontaire :

- `POST /bailleurs/{id}/grant-access` avec `{ "email": "…" }` (devient aussi `login`) :
  - génère un mot de passe, l'enregistre, **le renvoie une seule fois** dans la réponse
    (`credentials`) — même mécanique que `POST /locataires/{id}/reset-password`
    (`identity.md`, tableau mot de passe oublié) ;
  - l'agent le communique au bailleur (SMS, appel — pas par email automatique pour l'instant,
    pas de service d'email transactionnel dédié à ça dans `platform-roadmap.md`) ;
  - si le bailleur n'a pas d'email, 422 : il en faut un pour se connecter.
- `DELETE /bailleurs/{id}/grant-access` : retire l'accès (coupe ses jetons, garde la
  fiche et l'historique).
- `PUT /bailleurs/{id}/reset-access` : même chose que pour un locataire, un nouveau mot de
  passe à usage unique si le bailleur l'a perdu.

## 6. Le portail du bailleur (ses propres routes)

Préfixe `/bailleur/*`, token obtenu via `POST /bailleur/login` (mêmes règles de
rate-limiting que les autres connexions — `identity.md` §Sessions), middleware dédié qui
vérifie `droit = bailleur` (rejette tout autre compte, comme `staff` le fait à l'envers).

- `POST /bailleur/login` → `{ token, user }`, structure de `user` alignée sur 2.6 de
  `front-changes.md` (pas de `permissions`, pas de `roles` utiles ici).
- `GET /bailleur/me` : son profil.
- `GET /bailleur/properties` : uniquement les biens où `bailleur_id` = lui. Par bien :
  nom, adresse, les unités, le statut de chacune (loué / vacant), pas les locataires eux-
  mêmes (un bailleur n'a pas besoin de leurs coordonnées — à confirmer si vous pensez
  différemment).
- `GET /bailleur/statements?month=2026-12` : voir section 7.
- Aucune écriture : lecture seule partout, pas de `PUT`/`POST`/`DELETE` sur ce préfixe à
  part `/bailleur/login` et un éventuel changement de son propre mot de passe.

---

## 7. Le relevé mensuel

`GET /bailleurs/{id}/statements?month=2026-12` (côté agence, avec `bailleurs.index`) et
`GET /bailleur/statements?month=2026-12` (côté bailleur, sur lui-même — même forme).

```json
{
  "success": true,
  "data": {
    "bailleur": { "id": 8, "full_name": "Ibrahima Camara" },
    "period": "2026-12",
    "properties": [
      {
        "property": { "id": 3, "name": "Résidence Nongo Privilège" },
        "expected": 6400000,
        "collected": 5800000,
        "commission_rate": 10,
        "commission_amount": 580000,
        "net": 5220000
      }
    ],
    "totals": {
      "expected": 6400000,
      "collected": 5800000,
      "commission_amount": 580000,
      "net": 5220000
    },
    "pdf_url": "https://api.galyimmo.com/storage/.../releve-2026-12-bailleur-8.pdf"
  }
}
```

- `expected`/`collected` : même sens que `rent_collection` du dashboard, mais filtré aux
  biens de ce bailleur sur le mois demandé.
- Calculé **à la demande** (pas de job planifié pour une v1) : premier appel sur une
  période = génération, appels suivants = le même PDF tant que rien n'a changé pour ce
  mois (pas besoin de régénérer à chaque clic).
- `pdf_url` : le PDF est généré et stocké côté back, même logique que `contrat_url` sur un
  bail. Le front n'a pas à mettre en page un document légal/financier lui-même.
- Si `bailleur_id` est retiré d'un bien en cours de mois, ou le taux changé : le relevé
  reflète l'état **au moment de la génération**, pas un recalcul rétroactif — à documenter
  simplement dans le PDF (« généré le JJ/MM à partir de l'état courant »), pas besoin
  d'un historique de commission pour une v1.

---

## 8. Notifications (proposition, pas bloquant pour une v1)

Comme pour `statut_agence`/`nouvelle_agence` (§2.7 de `front-changes.md`), si c'est simple
à ajouter une fois le reste en place : prévenir le bailleur (dans son portail, et par
email s'il en a un) quand son relevé du mois est prêt. Pas indispensable pour démarrer —
le bailleur peut très bien aller le consulter lui-même.

---

## Ce qui n'est volontairement pas demandé pour l'instant

- Pas de paiement effectif du bailleur depuis l'app (pas de "reverser en un clic") : le
  relevé dit juste combien transférer, le virement reste manuel. Lié à
  `platform-roadmap.md` point 1 (mobile money), pas à ce chantier.
- Pas de génération automatique programmée (le 1er de chaque mois) : à la demande
  seulement pour commencer.
- Pas de bailleur partagé entre plusieurs agences : comme un locataire, un bailleur
  appartient à une seule agence (`structure_id`).

## Questions ouvertes pour vous

1. Commission par bien ou par bailleur (section 3) ?
2. `GET /bailleur/properties` doit-il exposer les locataires des unités, ou rester limité
   au statut des unités (section 6) ?
3. Le PDF du relevé : généré par le back comme proposé ici, ou préférez-vous renvoyer les
   chiffres en JSON et laisser le front mettre en page le PDF lui-même ? On a une légère
   préférence pour « généré par le back » (cohérent avec `contrat_url`, un document
   financier auditable ne devrait pas dépendre d'une lib PDF côté navigateur), mais ça se
   discute si c'est plus lourd que prévu de votre côté.
