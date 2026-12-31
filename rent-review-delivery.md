# Révision de loyer : livraison

**Qui écrit ce document :** le back, après avoir codé les 3 étapes validées dans
[rent-review-agreement.md](rent-review-agreement.md).

**Statut : livré.** Le contrat reste [rent-review-response.md](rent-review-response.md).
Ce document liste seulement **ce qui a été précisé en codant**, avec la raison, puis
l'ordre des écrans. Le détail des routes est aussi dans
[front-changes.md](front-changes.md) §7.3, §7.4 et §7.5 bis.

---

## 1. Ce qui a été précisé en codant

### 1.1 La réponse des réglages suit celle des rappels et des pénalités

Le §7.1 proposait `{ own, effective, sources }`. La réponse réelle reprend le format que
vous utilisez déjà pour les rappels et les pénalités :

```json
{
  "data": {
    "overrides": { "cadence_months": null },
    "effective": { "cadence_months": { "value": 12, "source": "platform" } }
  }
}
```

**Pourquoi :** un seul composant d'écran « réglage hérité » pour les trois fonctions.
`GET /admin/rent-review-settings` renvoie simplement `{ "cadence_months": 12 }`.

### 1.2 `last_review` sur un bail est un résumé

Dans le bloc `rent_review` d'un bail, `last_review` ne contient que `id`, `decision`,
`cycle_date` et `decided_at`. Le détail (loyers, date d'effet, avenant) est dans
l'historique, `GET /locations/{id}/rent-reviews`.

**Pourquoi :** le bloc apparaît sur chaque bail de la liste ; l'historique complet n'y a
pas sa place.

### 1.3 Un bail qui se termine avant sa prochaine révision

`next_review_on` vaut `null` et `status` vaut `not_due`. C'est le cas juste après une
décision sur un bail qui finit avant le cycle suivant : la date réapparaît après un
renouvellement.

### 1.4 Les refus ont un `code` stable

Chaque refus métier est un 422 avec `message` (en français, à afficher) et `code` (à
tester) :

| `code` | Quand |
|---|---|
| `rent_review_not_due` | aucune alerte en cours sur le bail : plus de 30 jours avant la date, ou un séjour à la journée |
| `effective_date_in_the_past` | date d'effet passée |
| `effective_date_not_a_period_start` | date d'effet au milieu d'une période ; le message donne la prochaine date possible |
| `no_due_from_effective_date` | aucune échéance du bail ne commence à cette date : renouvelez d'abord, puis révisez |
| `large_increase_unconfirmed` | hausse de plus de 20 % sans `confirm_large_increase: true` ; le message donne le pourcentage |

Les erreurs de saisie (champ manquant, `skip` avec un loyer) restent au format habituel,
dans `errors`.

### 1.5 La date d'effet est le premier jour d'une échéance existante

Pour proposer les dates dans le formulaire, prenez les `date_echeance` des `factures` du
bail qui sont aujourd'hui ou plus tard. Toute autre date est refusée.

### 1.6 Les charges ne changent que si vous les envoyez

Sans `new_monthly_charges`, les charges restent celles du bail. Envoyez `0` pour les
supprimer.

### 1.7 La réponse d'une décision contient le bail à jour

`POST /locations/{id}/rent-review` répond 201 avec `data` (la ligne d'historique) **et**
`lease` (le bail avec son nouveau `rent_amount` et son nouveau bloc `rent_review`). Pas
besoin de recharger le bail.

### 1.8 L'avenant se télécharge avec le jeton

`amendment_url` pointe vers `GET /api/v1/rent-reviews/{id}/amendment`, une route
authentifiée (permission `locations.show`). Ce n'est pas un lien public : l'avenant montre
le loyer d'un locataire. Téléchargez-le avec le jeton, comme le PDF d'un relevé.

Le locataire le reçoit en pièce jointe de son email. L'app mobile affiche la
notification et les échéances à jour, mais ne propose pas encore de téléchargement : on
l'ajoutera quand on reprendra l'app.

### 1.9 Le portail du bailleur : `last_revision`

Sur le bail d'une unité louée, le portail renvoie `last_revision` : `effective_from`,
`old_rent_amount`, `new_rent_amount`, `decided_at`, ou `null`. Le bailleur concerné est
celui du mandat **à la date d'effet**.

### 1.10 Les baux existants

À la mise en place, chaque bail au mois existant a reçu la cadence de la plateforme
(12 mois) à partir de son début. Un bail commencé il y a plus d'un an peut donc
apparaître tout de suite en `overdue` : c'est voulu, l'agence décide ou passe ce cycle.

---

## 2. Les notifications

| `type` | Pour qui | Données utiles |
|---|---|---|
| `revision_loyer_due` | propriétaire et gestionnaire, une fois par cycle | `location_id`, `next_review_on` |
| `loyer_revise` | le locataire | `location_id`, `rent_review_id`, `old_rent_amount`, `new_rent_amount`, `effective_from` |
| `loyer_revise_bailleur` | le bailleur d'un bien sous mandat | les mêmes |

Rien n'est envoyé pour une décision « ne pas réviser ».

---

## 3. Par où commencer

1. **Le loyer du bail partout** : affichez `rent_amount` et `monthly_charges`, plus
   jamais `montant` divisé par la durée. Sur l'écran de renouvellement, le montant vient
   du bail.
2. **Le réglage de la cadence** de l'agence.
3. **La fiche du bail** : badge « Révision due le … » à partir de `rent_review`, et
   l'historique.
4. **Le formulaire de décision**, avec la confirmation au-delà de +20 % sur le code
   `large_increase_unconfirmed`.
5. **L'écran Contrats** (`?review=due`) et le **tableau de bord** (`review_due_count`).
6. **Le portail du bailleur** : `last_revision`.
