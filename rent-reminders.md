# Rappels de loyer

Code : `src/Leasing/Domain/ReminderPolicy.php` (quand), `ReminderSettings`,
`ReminderOverrides` et `ReminderSettingsBook` (les réglages), `src/Leasing/Application/RemindRent/`
(quoi), `src/Leasing/Infrastructure/Jobs/SendRentReminders.php` et
`Infrastructure/Notification/LaravelRentReminderNotifier.php` (comment),
`Infrastructure/Http/ReminderSettingsController.php` (les routes des réglages).

## Le calendrier

Pour chaque échéance ouverte (`unpaid` ou `partial`) d'un bail en cours :

| Quand | Rappel | Réglage (valeur de la plateforme) |
|---|---|---|
| `days_before` jours avant l'échéance | « à venir » (`upcoming`) | 3 ; 0 = aucun rappel avant |
| `days_after` jours après l'échéance | « en retard » (`overdue`) | 1, le lendemain |
| Puis tous les `repeat_every` jours tant que ce n'est pas payé | « en retard » | 7 |

En plus, chaque agence reçoit **un seul récapitulatif par jour** des échéances en retard
rappelées ce jour-là, et non un mail par locataire.

## Les réglages, en cascade : plateforme → agence → locataire

Quatre réglages, `enabled`, `days_before`, `days_after` et `repeat_every`, existent à
trois niveaux. **Le niveau le plus précis gagne, réglage par réglage** :

1. **La plateforme** (les super admins) fixe les quatre valeurs, qui ne peuvent pas être
   vides puisque tout le reste en hérite.
2. **Une agence** peut en changer certains. Une valeur `null` veut dire « j'hérite de la
   plateforme ». Une agence qui ne change que `days_after` suit donc toujours la plateforme
   pour les trois autres, y compris si la plateforme les modifie plus tard.
3. **Un locataire** (par exemple un client fidèle) peut à son tour changer certains
   réglages. Ce qu'il ne change pas vient de son agence, sinon de la plateforme.

Stockage : une table `reminder_settings`. La ligne sans `structure_id` ni `locataire_id`
est la plateforme (créée par la migration, avec les valeurs d'avant les réglages). Une ligne
par agence (`structure_id`) ou par locataire (`locataire_id`) qui change quelque chose. Une
ligne qui ne change plus rien est supprimée. Le job lit tout une seule fois
(`ReminderSettingsBook`), puis calcule les réglages de chaque échéance avec
`$book->for($agencyId, $tenantId)`.

### Deux règles à connaître

- **`enabled = false` coupe les rappels du locataire, pas l'alerte de l'agence.** Ses
  retards apparaissent toujours dans le récapitulatif de l'agence, au même rythme
  (`days_after`, puis `repeat_every`) : c'est l'argent de l'agence, elle doit le savoir.
- **Les réglages ne changent que les rappels, jamais le retard.** Une échéance du 10 non
  payée est en retard dès le 11 partout (statut de paiement, fiche du bail, tableau de
  bord), même si l'agence ne relance qu'à partir du 15. Sinon, le même impayé serait vu
  différemment d'une agence à l'autre, et les chiffres dépendraient d'un réglage de
  confort. Un vrai délai de paiement serait une autre notion, à traiter à part.

### Les routes

| Route | Qui | Effet |
|---|---|---|
| `GET/PUT /admin/reminder-settings` | super admin | les valeurs de la plateforme |
| `GET/PUT /reminder-settings` | `reminders.manage` | les réglages de l'agence |
| `GET/PUT/DELETE /locataires/{id}/reminder-settings` | `reminders.manage` | ceux d'un locataire ; `DELETE` le remet sur ceux de l'agence |

`PUT` ne change que les champs envoyés ; `null` fait hériter de nouveau. Bornes :
`days_before` 0 à 15, `days_after` 1 à 30, `repeat_every` 1 à 30.

Un `GET` d'agence ou de locataire renvoie `overrides` (ce que ce niveau change, `null`
sinon) et `effective` (pour chaque réglage, la valeur appliquée et sa provenance :
`platform`, `agency` ou `tenant`).

## Comment ça tourne

- `routes/console.php` planifie `SendRentReminders` **chaque jour à 08:00**. L'application
  est en UTC, et Conakry aussi (UTC+0, sans heure d'été) : c'est donc 8h heure locale.
- Le planificateur tourne dans le conteneur `scheduler` (`schedule:work`). Le job part
  dans la file d'attente et c'est le conteneur `queue` qui l'exécute. **Sans ces deux
  conteneurs, aucun rappel ne part.**
- Le job tourne **sans agence** : il voit toutes les agences (voir
  [agency-scoping.md](agency-scoping.md)). Chaque rappel est adressé au locataire et à
  l'agence de l'échéance concernée.

## La mémoire du rappel : `factures.last_reminded_at`

`ReminderPolicy::reminderFor()` décide à partir de trois dates : l'échéance, aujourd'hui,
et le dernier rappel envoyé (`last_reminded_at`).

- **Jamais deux fois la même étape.** Une fois le rappel « à venir » envoyé, il ne repart pas.
- **Un jour manqué est rattrapé.** Si le job n'a pas tourné, le serveur étant éteint par
  exemple, le rappel part au passage suivant, sans en envoyer plusieurs.
- **L'échéance est marquée même si le locataire est injoignable** (pas de compte, pas
  d'email), ou s'il n'a pas de rappels (`enabled = false`). L'agence est prévenue, et
  l'étape suivante viendra `repeat_every` jours plus tard au lieu de tous les jours.
- **Changer un réglage s'applique dès le lendemain** aux échéances déjà ouvertes : le
  calendrier est recalculé chaque jour, rien n'est figé sur la facture.

Pour renvoyer un rappel à la main pendant un test, remets `last_reminded_at` à `NULL`.

## Les canaux

| Destinataire | Canaux |
|---|---|
| Locataire avec compte mobile | notification dans l'app (`database`), plus email s'il en a un |
| Locataire sans compte, avec email | email seul (`Notification::route('mail', …)`) |
| Locataire sans compte ni email | rien : seule l'agence le voit dans son récapitulatif |
| Personnel de l'agence | récapitulatif (`RappelLoyerAgenceNotification`) |

Les notifications **push** ne sont pas encore branchées : `FcmChannel` existe, mais
Firebase n'est pas configuré.

## Tester

```bash
docker compose exec app php artisan tinker --execute="dispatch_sync(new Galyimmo\Leasing\Infrastructure\Jobs\SendRentReminders)"
```

En dev, les emails arrivent dans Mailpit : http://localhost:8025.
