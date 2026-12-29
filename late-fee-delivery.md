# Pénalités de retard : livraison

**Qui écrit ce document :** le back, pour le front, après
[late-fee-agreement.md](late-fee-agreement.md).

**Statut : les 4 étapes sont livrées.** Le contrat reste
[late-fee-response.md](late-fee-response.md), mis à jour. Ce document dit ce qui a été
**précisé ou corrigé en codant**, avec les raisons, puis donne la liste des écrans. Lisez
d'abord le §1 : il corrige une erreur de notre contrat que vous avez déjà validé.

---

## 1. ⚠️ Correction : une pénalité n'est jamais un retard de loyer

Votre remarque sur l'affichage (« loyer réglé · pénalité en attente ») nous a fait trouver
une erreur dans notre propre contrat. Tel qu'écrit, une pénalité restée due laissait
l'échéance ouverte. Or tout s'appuie sur ce statut : l'ordre des paiements, les retards du
tableau de bord, les rappels et les impayés du relevé bailleur.

Exemple : janvier a son loyer réglé et 10 000 GNF de pénalité en attente. Le locataire paie
500 000 GNF pour février. 10 000 GNF partaient sur la pénalité de janvier, et **février
restait en retard** alors que le locataire avait payé son loyer.

**Ce qui est livré :**
- **le `status` et le `balance_due` d'une échéance ne portent que sur le loyer et les
  charges.** Une échéance dont seule la pénalité reste due est `paid` ;
- la pénalité a son propre solde, `late_fee.balance` ;
- l'échéance gagne `total_due` = `balance_due + late_fee.balance`.

Votre affichage devient direct : `status: "paid"` et `late_fee.balance > 0` donnent
« Loyer réglé · pénalité en attente ».

---

## 2. L'ordre d'un paiement : trois étapes, pas deux

Le contrat disait « loyers et charges d'abord, pénalités ensuite ». En codant, on a vu que
ce n'était pas suffisant : **tout le calendrier d'un bail est créé dès la signature.** Un
bail de 12 mois a 12 échéances ouvertes. Avec « tous les loyers d'abord », un versement en
trop partait sur les mois futurs, et une pénalité n'était payée qu'une fois toute l'année
réglée.

**L'ordre livré**, à chaque étape de la plus ancienne à la plus récente :

1. les loyers et charges des échéances **déjà échues** à la date du paiement ;
2. **les pénalités** ;
3. les loyers **à venir** (l'avance).

Exemple au 12 février, avec 600 000 GNF versés : février (500 000, échu) → pénalité de
janvier (10 000) → 90 000 d'avance sur mars.

Une échéance dont seule la pénalité reste due ne bloque jamais le paiement d'une échéance
plus récente (`POST /factures/{id}/payments`).

**Côté écran :** un même paiement peut régler le loyer **et** la pénalité d'une même
échéance. Dans la liste des paiements d'une échéance, il apparaît alors deux fois, avec
`allocated_to` à `due` ou `late_fee`.

---

## 3. Les réglages : deux règles de saisie

- **`rate_type` et `rate_value` s'envoient ensemble**, ou les deux à `null` pour hériter.
  Sinon 422. Raison : une agence qui passe en `fixed` hériterait du `2` de la plateforme,
  pensé comme 2 %, et appliquerait 2 GNF de pénalité.
- **`cap_amount: 0` veut dire « pas de plafond »**, `null` veut dire « j'hérite ». Dans
  `effective`, l'absence de plafond est renvoyée `null`.

Le `GET` d'un locataire renvoie aussi `via_property` : le bien de son bail en cours, par
lequel passe la cascade (`null` sans bail en cours).

Au départ, la plateforme a `enabled: false` : rien ne change tant qu'une agence n'active
pas les pénalités.

---

## 4. Les conditions du bail : `since`

`late_fee_terms` a un champ de plus que dans le contrat : **`since`**, la date de la
première échéance couverte. Une échéance antérieure ne reçoit jamais de pénalité.

| Moment | `since` |
|---|---|
| Création du bail | le début du bail |
| Renouvellement | inchangé ; pour un bail qui n'avait pas de conditions, la première nouvelle échéance |
| `PUT /locations/{id}/late-fee-terms` | inchangé ; pour un bail qui n'en avait pas, **aujourd'hui** |

Raison : une agence qui ajoute des conditions à un bail en cours ne doit pas pénaliser une
échéance déjà en retard. C'est la règle « pas de rétroactivité », rendue explicite.

Deux précisions :
- un `PUT` sur un bail en cours **ne régénère pas le contrat PDF** : l'avenant papier reste
  à la charge de l'agence. Dites-le dans l'écran ;
- le contrat écrit « plus de N jours après la date d'échéance » : la pénalité s'applique le
  matin du jour `échéance + grace_days + 1`. Avec `grace_days = 0`, dès le lendemain.

---

## 5. Le reste, livré tel que le contrat le décrit

- **Le job** passe chaque jour à 7h30, avant les rappels de 8h. Une seule pénalité par
  échéance, jamais recalculée.
- **L'annulation** : `PUT /factures/{id}/late-fee/waive`. 422 sans pénalité, si déjà
  annulée, ou si une partie est déjà payée.
- **La notification** `penalite_retard` au locataire, dans l'app et par email
  (`facture_id`, `location_id`, `montant`).
- **Les rappels de loyer** gagnent `penalites_dues` (et une ligne dans le mail) quand des
  pénalités restent dues sur le bail. Ils ne parlent jamais de « retard » pour une simple
  pénalité.
- **Le reçu** affiche une ligne « Pénalité de retard » pour la part qui la règle.
- **Le tableau de bord** gagne `late_fees` : `applied`, `collected`, `waived` du mois, et
  `outstanding`. À savoir : `revenue_trend` compte l'argent entré en caisse, il inclut donc
  les pénalités payées ; `rent_collection` ne les compte jamais.
- **Le mandat** gagne `late_fees_to_bailleur` (`false` par défaut). Comme
  `charges_to_bailleur`, il ne se corrige plus une fois un relevé clôturé sur ce mandat.
- **Le relevé** gagne `totals.late_fees_collected` et la liste `late_fees`, à 0 et vide sauf
  si le mandat a l'option. Les pénalités n'y portent jamais de commission.

---

## 6. Toutes les routes

| Route | Permission |
|---|---|
| `GET/PUT /admin/late-fee-settings` | super admin |
| `GET/PUT /late-fee-settings` | `late_fees.manage` |
| `GET/PUT/DELETE /properties/{id}/late-fee-settings` | `late_fees.manage` |
| `GET/PUT/DELETE /locataires/{id}/late-fee-settings` | `late_fees.manage` |
| `PUT/DELETE /locations/{id}/late-fee-terms` | `late_fees.manage` |
| `PUT /factures/{id}/late-fee/waive` | `late_fees.manage` |

`late_fees.manage` : propriétaire et gestionnaire. Un agent voit les pénalités sur les
échéances, mais ne règle ni n'annule rien.

Une échéance avec une pénalité :

```json
{
  "id": 412,
  "amount": 500000,
  "balance_due": 0,
  "status": "paid",
  "late_fee": {
    "amount": 10000,
    "applied_at": "2026-01-16 07:30:00",
    "waived_at": null,
    "waived_by": null,
    "paid": 0,
    "balance": 10000
  },
  "total_due": 10000
}
```

---

## 7. Les écrans à faire

1. **Réglages** : plateforme (super admin), agence, fiche d'un bien, fiche d'un locataire.
   Les mêmes que pour les rappels, avec le niveau « bien » en plus et les deux règles du §3.
2. **Formulaire de bail** : l'aperçu des conditions qui seront copiées
   (`GET /locataires/{id}/late-fee-settings`, bloc `effective`).
3. **Fiche d'un bail** : `late_fee_terms`, et les boutons « modifier » et « retirer », avec
   l'avertissement sur l'avenant (§4).
4. **Échéance** : la pénalité, son solde, et le bouton « annuler la pénalité » ; la liste
   des paiements avec `allocated_to`.
5. **Mandat** : la case `late_fees_to_bailleur`.
6. **Relevé bailleur** : la ligne `late_fees_collected` et la liste `late_fees`.
7. **Tableau de bord** : le bloc `late_fees`.
8. **Notifications** : le type `penalite_retard`.
