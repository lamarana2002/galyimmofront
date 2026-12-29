# Pénalités de retard

**Pour qui :** vous deux, c'est un cahier des charges à discuter et valider avant tout
code, comme [bailleur-requirements.md](bailleur-requirements.md) en son temps — rien
n'est encore livré, c'est une proposition de contrat de données à confirmer ou corriger.

**D'où ça vient :** point 5 de [platform-roadmap.md](platform-roadmap.md). Le calcul du
retard et la cascade de réglages à plusieurs niveaux existent déjà pour les rappels
([rent-reminders.md](rent-reminders.md)) — on reprend le même principe de cascade, en
l'étendant à un niveau que les rappels n'ont pas : **le bien**, en plus de l'agence et du
locataire. Demande explicite du front : ce point doit être vraiment configurable, pas une
valeur unique codée en dur.

---

## Les réglages, en cascade à 4 niveaux : plateforme → agence → bien → locataire

Quatre réglages, comme pour les rappels, mais sur un niveau de plus :

1. **La plateforme** (super admins) fixe les valeurs par défaut, qui ne peuvent pas être
   vides puisque tout le reste en hérite.
2. **Une agence** peut en changer certains. Une valeur `null` veut dire « j'hérite de la
   plateforme ».
3. **Un bien** peut à son tour changer certains réglages — utile si un bailleur (voir
   [bailleur-requirements.md](bailleur-requirements.md)) a ses propres conditions pour
   son immeuble, différentes de la politique générale de l'agence.
4. **Un locataire** peut changer les réglages en dernier recours (ex : un client fidèle à
   qui l'agence accorde plus de souplesse, quel que soit le bien qu'il loue). Ce qu'il ne
   change pas vient du bien loué, sinon de l'agence, sinon de la plateforme.

**Le niveau le plus précis gagne, réglage par réglage** — exactement la règle déjà
appliquée aux rappels, avec le bien inséré entre l'agence et le locataire.

Réglages concernés :

| Réglage | Rôle |
|---|---|
| `enabled` | pénalités actives ou non à ce niveau |
| `grace_days` | jours après l'échéance avant que la pénalité s'applique |
| `rate_type` | `percentage` ou `fixed` |
| `rate_value` | le taux (ex. `2` pour 2 %) ou le montant fixe en GNF |
| `cap_amount` | plafond en GNF de la pénalité sur une échéance, `null` = pas de plafond |

Stockage proposé, miroir de `reminder_settings` : une table `late_fee_settings` avec
`structure_id`, `property_id` et `locataire_id` tous nullables. La ligne sans aucun des
trois est la plateforme ; une ligne par niveau qui change quelque chose ; une ligne qui ne
change plus rien est supprimée — même logique que `ReminderSettingsBook`.

### Les routes

| Route | Qui | Effet |
|---|---|---|
| `GET/PUT /admin/late-fee-settings` | super admin | les valeurs de la plateforme |
| `GET/PUT /late-fee-settings` | `late_fees.manage` | les réglages de l'agence |
| `GET/PUT/DELETE /properties/{id}/late-fee-settings` | `late_fees.manage` | ceux d'un bien ; `DELETE` le remet sur ceux de l'agence |
| `GET/PUT/DELETE /locataires/{id}/late-fee-settings` | `late_fees.manage` | ceux d'un locataire ; `DELETE` le remet sur ceux du bien loué |

Comme pour les rappels : `PUT` ne change que les champs envoyés, `null` fait hériter de
nouveau, et un `GET` d'agence/bien/locataire renvoie `overrides` (ce que ce niveau change)
et `effective` (la valeur appliquée + sa provenance : `platform`, `agency`, `property` ou
`tenant`).

---

## Le calcul de la pénalité

**Proposition : une pénalité unique par échéance, pas récurrente.** Une échéance
franchit `grace_days` jours de retard → une seule pénalité s'ajoute, une fois, à cette
échéance. Pas de pénalité qui repart tous les `repeat_every` jours comme les rappels —
pour éviter qu'une dette modeste s'emballe indéfiniment. **Question ouverte au back** si
vous préférez une version récurrente (plafonnée par `cap_amount`), dites-le, ce n'est pas
tranché.

**Base de calcul proposée : `rent_amount` de l'échéance** (le loyer seul, jamais les
charges ni la caution — cohérent avec la convention déjà posée pour `financial_summary`
dans `front-changes.md`). Un `rate_type: percentage` à 2 % sur un `rent_amount` de
500 000 GNF ajoute 10 000 GNF, plafonnés par `cap_amount` si renseigné.

**Où elle atterrit** : un nouveau champ sur `factures`, par exemple `late_fee_amount`
(et `late_fee_applied_at` pour savoir quand). Elle s'ajoute au montant dû de l'échéance
(`amount`/`balance_due` augmentent d'autant) — un paiement sur cette échéance règle le
loyer, les charges et la pénalité ensemble, sans ligne séparée à gérer côté paiement.

**Annulation possible** : l'agence doit pouvoir annuler une pénalité déjà appliquée (ex.
litige, geste commercial) — `late_fee_waived_at` / `late_fee_waived_by`, qui retire le
montant du solde dû sans supprimer la trace qu'elle a existé.

---

## Comment ça tourne

Même mécanique que `SendRentReminders` : un job planifié quotidien (ex. `ApplyLateFees`),
qui regarde chaque échéance ouverte (`unpaid`/`partial`) d'un bail en cours, calcule les
réglages effectifs avec `$book->for($agencyId, $propertyId, $tenantId)`, et applique la
pénalité une fois le seuil `grace_days` franchi si elle ne l'a pas déjà été.

- **Pas de rétroactivité.** Une échéance déjà en retard avant la mise en place de cette
  fonctionnalité ne reçoit pas de pénalité rétroactive au jour 1 — seules les échéances
  qui franchissent le seuil *après* la mise en service sont concernées. Même principe que
  les rappels : rien n'est recalculé sur le passé.
- **Le retard lui-même ne change pas.** Comme pour les rappels, `grace_days` ne retarde
  jamais le statut `en retard` d'une échéance — seulement le moment où la pénalité
  s'ajoute. Les deux notions restent distinctes.
- **Changer un réglage s'applique aux échéances pas encore pénalisées**, jamais à une
  pénalité déjà posée sur une échéance.

---

## Point à trancher avec vous : qui garde l'argent de la pénalité ?

Une pénalité de retard n'est pas un loyer — c'est une compensation pour l'agence qui a dû
relancer et attendre. **Proposition du front : elle revient entièrement à l'agence**, elle
n'entre pas dans le calcul du relevé bailleur (`bailleur-response.md` §6.3) et n'est donc
jamais partagée avec la commission. Sinon il faudrait l'inclure dans `financial_summary`
du bailleur et dans les totaux du relevé — à confirmer avec vous si vous voyez les choses
autrement (ex. certains bailleurs négocient un partage des pénalités dans leur mandat).

---

## Résumé pour le back

| # | Quoi |
|---|---|
| 1 | Table `late_fee_settings` à 4 niveaux (`structure_id`, `property_id`, `locataire_id`), cascade plateforme → agence → bien → locataire |
| 2 | 4 routes GET/PUT(/DELETE) miroir de celles des rappels, avec `overrides`/`effective` |
| 3 | Champs `late_fee_amount`, `late_fee_applied_at`, `late_fee_waived_at`, `late_fee_waived_by` sur `factures` |
| 4 | Job quotidien `ApplyLateFees`, pénalité unique (pas récurrente), base = `rent_amount`, pas de rétroactivité |
| 5 | Permission `late_fees.manage` |
| 6 | Pénalité exclue des relevés bailleur — à confirmer |

Deux questions ouvertes à trancher ensemble avant que le back ne commence : récurrence
(oui/non) et partage de la pénalité avec le bailleur (jamais/parfois selon le mandat).
