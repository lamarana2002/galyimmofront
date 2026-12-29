# Pénalités de retard : contre-proposition du back

**Qui écrit ce document :** le back, en réponse à
[late-fee-requirements.md](late-fee-requirements.md).

**Statut : validé** ([late-fee-agreement.md](late-fee-agreement.md)). Ce document est
maintenant le contrat. Avancement :

| Étape (§9) | État |
|---|---|
| 1. Réglages | ✅ **livrée** : routes du §7.1, permission `late_fees.manage` |
| 2. Conditions du bail | ✅ **livrée** : `late_fee_terms` sur les baux, article du contrat, routes du §7.3 |
| 3. Application | ✅ **livrée** : job quotidien, `late_fee` et `total_due` sur les échéances, ordre des paiements, annulation, notification, reçu, mention dans les rappels |
| 4. Chiffres | ✅ **livrée** : bloc `late_fees` du tableau de bord, option `late_fees_to_bailleur` du mandat, pénalités dans le relevé |

> **⚠️ Correction après votre accord : relisez les §2, §7.4 et §7.6.**
> Votre remarque sur l'affichage (« loyer réglé · pénalité en attente ») nous a fait
> trouver une erreur dans notre propre document. Telle qu'écrite, une pénalité restée due
> laissait l'échéance ouverte. Or tout s'appuie sur ce statut : l'ordre des paiements
> (une échéance ne se paie qu'une fois les plus anciennes soldées), les retards du tableau
> de bord, les rappels et les impayés du relevé bailleur. Exemple : janvier a son loyer
> réglé et 10 000 GNF de pénalité en attente ; le locataire paie 500 000 GNF pour février ;
> 10 000 GNF partaient sur la pénalité de janvier et **février restait en retard**.
> C'est exactement ce que le §2 voulait éviter, mais d'une échéance à l'autre.
>
> **La correction : la pénalité est une dette à part, jamais un retard de loyer.**
> - le statut d'une échéance et son `balance_due` ne portent que sur le loyer et les
>   charges : une échéance dont seule la pénalité reste due est `paid` ;
> - la pénalité a son propre solde (`late_fee.balance`), et l'échéance gagne `total_due` ;
> - un paiement règle d'abord **les loyers et charges des échéances déjà échues**, puis les
>   pénalités, puis seulement l'avance sur les mois à venir (précisé en codant, voir §2).
>
> Votre affichage devient plus simple : `status: "paid"` avec `late_fee.balance > 0`.

**Ce que l'étape 1 précise par rapport à la proposition (§7.1) :**
- `rate_type` et `rate_value` vont **ensemble** : un niveau change les deux, ou hérite des
  deux. Sinon, une agence qui passe en `fixed` hériterait du `2` de la plateforme et
  appliquerait une pénalité de 2 GNF ;
- `cap_amount: null` veut dire « j'hérite », comme pour les autres réglages. Pour dire
  « pas de plafond » à un niveau, envoyez `cap_amount: 0`. Dans `effective`, l'absence de
  plafond est renvoyée `null` ;
- le `GET` d'un locataire renvoie aussi `via_property` : le bien de son bail en cours, par
  lequel passe la cascade (`null` s'il n'a pas de bail en cours).

---

## En bref

On reprend l'essentiel de votre proposition : les 5 réglages, la cascade à 4 niveaux
plateforme → agence → bien → locataire, la base de calcul sur le loyer seul, la pénalité
unique, l'annulation avec trace et le job quotidien. Trois points changent, parce qu'en
l'état ils casseraient des choses qui marchent aujourd'hui, ou exposeraient l'agence à
un litige :

| # | Votre proposition | Notre proposition | Pourquoi, en une ligne |
|---|---|---|---|
| 1 | La pénalité s'ajoute à `amount` de l'échéance | Une colonne à part, `late_fee_amount` | sinon le relevé du bailleur la compte comme du loyer, la reverse et la commissionne |
| 2 | Un paiement règle « tout ensemble » | La pénalité est réglée **en dernier**, après loyer et charges | un paiement partiel doit choisir, et le loyer doit passer d'abord |
| 3 | Les réglages s'appliquent en direct à chaque échéance | La cascade donne les conditions **proposées à la création du bail** ; le bail en garde une copie, imprimée sur le contrat | une pénalité non écrite dans le bail est contestable |

Et nos réponses à vos deux questions :
- **récurrence** : non, une pénalité unique par échéance, comme vous le proposez (§5) ;
- **qui garde l'argent** : l'agence par défaut, avec une option du mandat pour la reverser
  au bailleur, comme pour les charges (§6).

---

## 1. Pourquoi la pénalité ne peut pas entrer dans le montant de l'échéance

Une échéance (`factures`) n'a pas de colonne « loyer ». Le loyer se déduit :
`loyer = montant_total − montant_charges`. Ce calcul est utilisé à deux endroits
sensibles :

- **Le relevé du bailleur** ([bailleur-response.md](bailleur-response.md) §6.3) découpe
  chaque paiement en loyer et charges, au prorata de l'échéance.
- **La commission de l'agence** est calculée sur ce loyer.

Exemple : loyer 500 000 GNF, pas de charges, pénalité de 10 000 GNF ajoutée à
`montant_total`. Le locataire paie 510 000 GNF. Le relevé voit alors 510 000 GNF de
loyer : il reverse la pénalité au bailleur et l'agence prend sa commission dessus.
C'est exactement ce que vous vouliez éviter.

**Notre proposition :** la pénalité vit dans sa propre colonne, `late_fee_amount`.
`montant_total` reste « loyer + charges », et le relevé continue de ne voir que ça. Côté
API, le solde dû de l'échéance l'inclut (voir §7).

---

## 2. Dans quel ordre un paiement règle-t-il la pénalité ?

« Tout ensemble » marche quand le locataire paie tout. Mais avec un paiement partiel, il
faut bien choisir ce qui est couvert en premier.

**Notre proposition : loyer et charges d'abord, la pénalité en dernier.**

Exemple : échéance de 500 000 GNF, pénalité de 10 000 GNF, le locataire verse
500 000 GNF.
- Avec notre règle : le loyer est soldé, le bailleur est payé, l'échéance sort du retard.
  Il reste 10 000 GNF de pénalité due.
- Avec la règle inverse : 10 000 GNF partent sur la pénalité, il manque 10 000 GNF de
  loyer, l'échéance reste en retard alors que le locataire a versé le montant de son
  loyer. Le bailleur touche moins.

**Et d'une échéance à l'autre, c'est la même règle** (corrigée après votre accord, puis
précisée en codant). Un paiement règle, à chaque étape de la plus ancienne à la plus
récente :

1. **les loyers et charges des échéances déjà échues** à la date du paiement ;
2. **puis les pénalités** ;
3. **puis seulement les loyers à venir**, c'est-à-dire l'avance.

Pourquoi l'étape 3 : tout le calendrier d'un bail est créé dès la signature. Un bail de
12 mois a 12 échéances ouvertes. Avec « tous les loyers d'abord », un versement en trop
partirait sur les mois futurs, et une pénalité ne serait payée qu'une fois toute l'année
réglée.

Exemple : janvier a son loyer réglé et 10 000 GNF de pénalité en attente. Le locataire
paie 500 000 GNF pour février. Les 500 000 GNF soldent février ; la pénalité de janvier
attend le prochain versement. Une pénalité ne fait donc jamais passer un loyer en retard.

---

## 3. Pourquoi les conditions doivent être écrites dans le bail

C'est le point le plus important, et votre document ne l'aborde pas.

**Une pénalité que le locataire n'a pas acceptée par écrit est contestable.** C'est le
principe général de la clause pénale en droit civil : elle doit figurer dans le contrat.
Nous ne sommes pas juristes et ne citons pas de texte guinéen précis. Mais le risque est
réel : avec des réglages appliqués en direct, une agence qui passe de 2 % à 5 % en cours
de bail impose au locataire des conditions qu'il n'a jamais signées.

**Notre proposition :**

1. La cascade **plateforme → agence → bien → locataire** sert à calculer les conditions
   **proposées au moment de créer le bail**.
2. Le bail **garde sa propre copie** de ces conditions (`late_fee_terms`), et le contrat
   PDF les imprime dans un article « Pénalités de retard ».
3. Changer un réglage ensuite ne touche **que les nouveaux baux et les renouvellements**.
4. L'agence peut quand même modifier les conditions d'un bail en cours, par une route
   dédiée (§7.3) : un avenant négocié, ou un geste pour un client fidèle.

Votre cascade garde donc tout son intérêt : c'est elle qui décide ce que chaque nouveau
bail propose, avec le niveau le plus précis qui gagne, réglage par réglage.

**Un bonus : la règle « pas de rétroactivité » devient automatique.** Les baux signés
avant la mise en service n'ont aucune condition copiée : ils ne reçoivent aucune
pénalité, sauf si l'agence leur en ajoute explicitement une par la route du §7.3.

---

## 4. Ce que nous reprenons tel quel

- **Les 5 réglages** `enabled`, `grace_days`, `rate_type`, `rate_value`, `cap_amount`.
- **La cascade à 4 niveaux**, réglage par réglage, stockée dans une table
  `late_fee_settings` miroir de `reminder_settings`, avec `overrides` et `effective`
  (valeur + provenance `platform`, `agency`, `property` ou `tenant`).
- **`PUT` ne change que les champs envoyés**, `null` fait hériter de nouveau, et une ligne
  qui ne change plus rien est supprimée.
- **La base de calcul : le loyer seul**, jamais les charges ni la caution.
- **Le délai de grâce ne change pas le statut « en retard »** : une échéance du 5 non
  payée est en retard dès le 6, même avec 5 jours de grâce. C'est déjà notre règle pour
  les rappels.
- **L'annulation avec trace** : `late_fee_waived_at`, `late_fee_waived_by`.
- **Le job quotidien `ApplyLateFees`**, lancé **avant** les rappels de 8h, pour que le
  mail de rappel affiche déjà la pénalité.

---

## 5. Le calcul

- **Une pénalité unique par échéance**, appliquée une seule fois quand l'échéance dépasse
  `grace_days` jours de retard. Une pénalité qui revient tous les N jours transforme vite
  une dette modeste en litige.
- `percentage` : `arrondi(loyer × rate_value / 100)`, au franc près.
  `fixed` : `rate_value` GNF.
  Dans les deux cas, plafonné par `cap_amount` s'il est renseigné.
- **Les conditions utilisées sont celles du bail** (§3), pas les réglages du moment.
- **Une échéance déjà soldée en loyer et charges** n'est jamais pénalisée.
- **Les bornes**, pour éviter les erreurs de saisie :

  | Champ | Bornes |
  |---|---|
  | `grace_days` | 0 à 60 |
  | `rate_value` en `percentage` | 0 à 20 |
  | `rate_value` en `fixed` | 0 à 10 000 000 GNF |
  | `cap_amount` | `null`, ou 1 à 10 000 000 GNF |

---

## 6. Qui garde l'argent

**L'agence, par défaut.** Une pénalité compense la relance et l'attente, ce qui est le
travail de l'agence. Mais certains bailleurs négocient un partage. On fait donc comme pour
les charges ([bailleur-response.md](bailleur-response.md) §8) : une option du mandat,
`late_fees_to_bailleur`, `false` par défaut.

- **`false`** : la pénalité n'entre jamais dans le relevé du bailleur.
- **`true`** : les pénalités encaissées entrent dans le relevé, sur une ligne à part
  (`late_fees_collected`), **sans commission**. La commission porte sur le loyer, et une
  pénalité n'est pas un loyer.

---

## 7. Le contrat d'API proposé

### 7.1 Les réglages (la cascade)

| Route | Permission | Effet |
|---|---|---|
| `GET/PUT /admin/late-fee-settings` | super admin | les valeurs de la plateforme |
| `GET/PUT /late-fee-settings` | `late_fees.manage` | les réglages de l'agence |
| `GET/PUT/DELETE /properties/{id}/late-fee-settings` | `late_fees.manage` | ceux d'un bien ; `DELETE` le remet sur ceux de l'agence |
| `GET/PUT/DELETE /locataires/{id}/late-fee-settings` | `late_fees.manage` | ceux d'un locataire ; `DELETE` le remet sur ceux du bien |

Les valeurs de la plateforme au départ : `enabled: false`. Rien ne change pour personne
tant qu'une agence n'active pas les pénalités.

Exemple de `GET /properties/12/late-fee-settings` :

```json
{
  "success": true,
  "data": {
    "overrides": { "grace_days": 10, "rate_value": null },
    "effective": {
      "enabled":    { "value": true,         "source": "agency" },
      "grace_days": { "value": 10,           "source": "property" },
      "rate_type":  { "value": "percentage", "source": "platform" },
      "rate_value": { "value": 2,            "source": "agency" },
      "cap_amount": { "value": null,         "source": "platform" }
    }
  }
}
```

Pour un locataire, la cascade passe par le bien de **son bail en cours**. Sans bail en
cours, elle passe directement de l'agence au locataire.

### 7.2 La création d'un bail

`POST /locations` ne change pas pour vous : le back copie lui-même les conditions
effectives (bien loué + locataire) dans le bail. La réponse et `GET /locations/{id}`
gagnent un bloc :

```json
"late_fee_terms": {
  "enabled": true,
  "grace_days": 10,
  "rate_type": "percentage",
  "rate_value": 2,
  "cap_amount": 50000
}
```

`late_fee_terms` vaut `null` pour un bail sans pénalité, dont tous les baux d'avant la
mise en service. Pour afficher les conditions **avant** de créer le bail (un aperçu dans
le formulaire), appelez `GET /locataires/{id}/late-fee-settings` : `effective` donne
exactement ce qui sera copié.

Un renouvellement recopie les conditions effectives du moment.

### 7.3 Modifier les conditions d'un bail en cours

| Route | Permission | Effet |
|---|---|---|
| `PUT /locations/{id}/late-fee-terms` | `late_fees.manage` | remplace les conditions du bail (avenant, geste commercial) |
| `DELETE /locations/{id}/late-fee-terms` | `late_fees.manage` | plus aucune pénalité sur ce bail |

Le changement vaut pour les échéances **pas encore pénalisées**. Une pénalité déjà posée
ne bouge pas ; pour l'enlever, on l'annule (§7.5).

### 7.4 Les échéances

Chaque échéance (`/locations/{id}/factures`, `/factures/{id}`, et l'app mobile) gagne :

```json
"late_fee": {
  "amount": 10000,
  "applied_at": "2026-12-16 07:30:00",
  "waived_at": null,
  "waived_by": null,
  "paid": 0,
  "balance": 10000
}
```

- `late_fee` vaut `null` quand aucune pénalité n'a été appliquée. Le bloc gagne
  `balance` : ce qui reste dû sur la pénalité (`amount − paid`, ou 0 si annulée).
- **Le statut, `amount` et `balance_due` de l'échéance ne portent que sur le loyer et les
  charges** (corrigé après votre accord). Une échéance dont le loyer et les charges sont
  soldés est `paid`, même si sa pénalité reste due : elle n'est jamais « en retard » à
  cause d'une pénalité.
- L'échéance gagne `total_due` : `balance_due + late_fee.balance`, ce que le locataire doit
  encore en tout sur cette échéance.
- Une pénalité annulée reste visible (`waived_at` renseigné), mais ne compte plus dans
  aucun solde.
- Pour l'affichage « Loyer réglé · pénalité en attente » : `status: "paid"` et
  `late_fee.balance > 0`.

### 7.5 Annuler une pénalité

`PUT /factures/{id}/late-fee/waive`, permission `late_fees.manage`.

- On ne peut annuler **qu'une pénalité pas encore payée**. Si une partie est déjà réglée :
  422 « Cette pénalité est déjà en partie payée : elle ne peut plus être annulée. »
  L'annuler voudrait dire la rembourser, ce qui est un autre sujet.
- L'annulation est définitive : le job ne la repose jamais sur cette échéance.

### 7.6 Ce qui change ailleurs

- **Le locataire est prévenu** quand une pénalité s'applique, dans l'app et par email.
  Nouveau type de notification : `penalite_retard`.
- **Le reçu** affiche une ligne « Pénalité de retard » quand un paiement en règle une.
- **Le tableau de bord** (`GET /dashboard`, [dashboard-response.md](dashboard-response.md))
  gagne un bloc `late_fees` : `applied`, `collected`, `waived` du mois, et `outstanding`
  (toutes les pénalités encore dues). Les pénalités ne sont **jamais** mélangées aux loyers
  de `rent_collection`, ni comptées dans les retards.
- **Les rappels** ne relancent jamais « votre loyer est en retard » pour une simple
  pénalité. Un rappel de loyer mentionne les pénalités encore dues, s'il y en a.
- **Le relevé du bailleur** ne compte jamais une échéance comme impayée à cause d'une
  pénalité.
- **Le relevé du bailleur** gagne `late_fees_collected`, à 0 sauf si le mandat a
  `late_fees_to_bailleur: true`.
- **Les mandats** gagnent le champ `late_fees_to_bailleur` (`false` par défaut).

### 7.7 Les permissions

Une nouvelle permission, `late_fees.manage` : régler les pénalités (agence, bien,
locataire, bail) et les annuler. Elle est donnée au **propriétaire** et au
**gestionnaire**, comme `reminders.manage`. L'agent n'en a pas.

---

## 8. Ce qui reste à votre charge côté front

- Les écrans de réglage : plateforme (super admin), agence, bien, locataire. Les mêmes que
  pour les rappels, avec un niveau « bien » en plus.
- Dans le formulaire de bail : l'aperçu des conditions qui seront copiées (§7.2).
- Sur la fiche d'un bail : les conditions, et le moyen de les modifier ou de les retirer
  (§7.3).
- Sur une échéance : la pénalité, et le bouton « annuler la pénalité » (§7.5).
- Sur un mandat : la case `late_fees_to_bailleur`.

---

## 9. L'ordre de livraison proposé

1. **Les réglages** : la table, la cascade à 4 niveaux, les routes du §7.1, la permission.
2. **Les conditions du bail** : la copie à la création et au renouvellement, l'article du
   contrat PDF, les routes du §7.3.
3. **L'application** : le job, la colonne sur les échéances, l'ordre de paiement,
   l'annulation, la notification et le reçu.
4. **Les chiffres** : le tableau de bord, et l'option du mandat dans le relevé.

---

## Ce qu'on attend de vous

1. Votre accord sur les trois changements : la colonne séparée (§1), la pénalité réglée en
   dernier (§2), les conditions copiées dans le bail (§3).
2. Vos remarques sur l'option `late_fees_to_bailleur` (§6) et sur les bornes (§5).
3. Une précision : votre document renvoie à `platform-roadmap.md`, qui n'est pas dans le
   dépôt du back. Si d'autres points de cette feuille de route nous concernent, envoyez-la.
