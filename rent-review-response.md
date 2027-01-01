# Révision de loyer : contre-proposition du back

**Qui écrit ce document :** le back, en réponse à
[rent-review-requirements.md](rent-review-requirements.md).

**Statut : validé** ([rent-review-agreement.md](rent-review-agreement.md)). Ce document
est maintenant le contrat. Ce qui a été précisé en codant est dans
[rent-review-delivery.md](rent-review-delivery.md). Avancement :

| Étape (§9) | État |
|---|---|
| 1. Le loyer du bail | ✅ **livrée** : `rent_amount` et `monthly_charges` sur le bail, `montant` juste, renouvellement au loyer du bail, baux existants corrigés |
| 2. La cadence et l'alerte | ✅ **livrée** : réglages, cadence copiée dans le bail, bloc `rent_review`, `?review=due`, `review_due_count`, notification `revision_loyer_due` |
| 3. La décision | ✅ **livrée** : `POST rent-review`, prix des échéances, historique, avenant PDF, notifications du locataire et du bailleur, portail |

## En bref

| Sujet | Votre proposition | Notre proposition | Pourquoi, en une ligne |
|---|---|---|---|
| L'idée | une alerte, l'agence décide | **repris tel quel** | aucune hausse automatique |
| Le loyer d'un bail | (supposé connu) | **stocké sur le bail**, avec son historique | aujourd'hui le bail ne connaît que son total, et ce total est déjà faux après un renouvellement (§2.1) |
| Le renouvellement | (non abordé) | **garde le loyer du bail** | aujourd'hui il prend le prix de l'unité : c'est une hausse cachée (§2.2) |
| La cascade | « 2 niveaux » | plateforme → agence → **copie dans le bail** | c'est en fait ce que vous décrivez : 3 niveaux, dont le dernier est une clause du contrat |
| Les échéances déjà générées | question ouverte | une **date d'effet** ; seules les échéances pas du tout payées à partir de cette date changent de prix | toutes les échéances sont créées dès la signature (§3) |
| Le prochain cycle | repart d'aujourd'hui | repart de la **date prévue du cycle** | sinon chaque retard de décision décale tous les cycles suivants (§4) |
| Le locataire | (non abordé) | **prévenu**, avec un **avenant PDF** | c'est lui qui paie la hausse (§5) |
| Le bailleur | question ouverte | prévenu, et la révision visible dans son portail | ses relevés suivent tout seuls |
| Le garde-fou | question ouverte | pas de plafond, mais une **confirmation au-delà de +20 %** | éviter un zéro de trop sans brider l'agence (§6) |

---

## 1. Ce qu'on reprend tel quel

- **Une alerte, jamais une hausse automatique.** Aucun indice, aucun pourcentage calculé
  par le serveur : l'agence saisit le nouveau loyer.
- **Deux décisions possibles à chaque cycle** : réviser, ou ne pas réviser cette fois-ci.
  Les deux sont gardées dans l'historique, pour qu'un cycle sauté ne disparaisse pas.
- **La cadence copiée dans le bail**, comme `late_fee_terms` : une clause du contrat, pas
  une valeur relue en direct. Modifiable ensuite sur un bail en cours.
- **L'alerte sur le tableau de bord, la fiche du bail et l'écran Contrats**, sur le modèle
  de « se termine bientôt ».
- **Le point d'ancrage** : le début du bail, puis le dernier cycle traité.

---

## 2. Deux défauts existants à corriger d'abord

On les a trouvés en préparant cette réponse. Ils existent déjà, et une révision les
rendrait bien pires.

### 2.1 Un bail ne connaît pas son propre loyer

**Aujourd'hui**, un bail ne stocke qu'un total, `montant` = (loyer + charges) × durée. Le
loyer mensuel est recalculé par division, dans le contrat PDF et dans le portail du
bailleur.

**Le problème :** un renouvellement allonge la durée sans mettre ce total à jour. La
division donne alors un loyer faux. Sur notre base de développement, un bail affiche un
total de 1 500 000 GNF alors que ses échéances font 8 700 000 GNF ; un autre affiche la
moitié de ce qui est facturé. Son contrat et le portail de son bailleur montrent donc un
mauvais loyer.

Avec une révision, ce serait pire : le loyer n'est plus le même sur toute la durée du
bail, et **aucune division ne peut plus donner le bon chiffre**.

**Ce qu'on fait :**
- le bail stocke **son loyer et ses charges en vigueur** : `rent_amount` et
  `monthly_charges` ;
- chaque révision garde l'ancien et le nouveau loyer dans un **historique** (§7.4) ;
- `montant` devient la somme des échéances du bail, toujours juste ;
- une migration remplit le loyer des baux existants à partir de leur première échéance,
  ce qui corrige au passage les baux déjà faux.

**Ce que ça change pour vous :** affichez le loyer d'un bail avec `rent_amount` et
`monthly_charges`, plus jamais en divisant `montant`.

### 2.2 Le renouvellement est une hausse cachée

**Aujourd'hui**, un renouvellement facture les nouveaux mois **au prix actuel de l'unité**,
pas au loyer du bail. Deux conséquences :
- **une hausse sans décision.** Si l'agence monte le prix affiché d'un appartement pour
  trouver le prochain locataire, le locataire en place le paie dès son renouvellement. Rien
  ne le dit, ni à l'agence, ni au locataire ;
- **des charges perdues.** Si des charges différentes avaient été négociées à la
  signature, le renouvellement les remplace par celles de l'unité.

**Ce qu'on fait :** un renouvellement **garde le loyer et les charges du bail**. Le prix de
l'unité devient le prix pour **le prochain** locataire. Toute hausse pour le locataire en
place passe par une révision, tracée.

**Ce que ça change pour vous :** sur l'écran de renouvellement, le montant affiché vient
du bail (`rent_amount` + `monthly_charges`), pas de l'unité.

---

## 3. La date d'effet, et les échéances déjà générées

C'est votre question 2, et sa réponse est obligatoire : **toutes les échéances d'un bail
sont créées dès la signature, pour toute sa durée**. Certains baux en ont 24 ou 28. Une
révision qui ne toucherait que les échéances créées ensuite ne changerait rien avant le
prochain renouvellement.

**Ce qu'on propose :**
- l'agence choisit une **date d'effet** (`effective_from`). Elle ne peut pas être dans le
  passé, et doit être **le début d'une période** du bail, pour ne jamais couper un mois en
  deux ;
- **les échéances qui commencent à cette date ou après, et qui ne sont pas du tout
  payées, prennent le nouveau prix** ;
- **une échéance déjà payée d'avance, même en partie, garde l'ancien prix.**

**Pourquoi le dernier point :** le locataire a payé ce qu'on lui demandait à ce moment-là.
Lui réclamer un complément après coup serait injuste, et compliquerait tous les reçus déjà
remis.

**Exemple :** un bail à 2 000 000 GNF par mois. Le locataire a payé d'avance jusqu'à
février. L'agence révise à 2 200 000 GNF à partir du 1er février. Février reste à
2 000 000 (déjà payé) ; mars et les mois suivants passent à 2 200 000. La réponse le dit :
`repriced_dues: 10`, `kept_dues: 1`.

Si plus aucune échéance du bail ne commence après la date d'effet, la révision est
refusée : le nouveau loyer s'appliquera au renouvellement, qui garde le loyer du bail
(§2.2). Il suffit de réviser juste avant de renouveler.

---

## 4. Le prochain cycle repart de la date prévue

**Votre proposition :** après une décision, la prochaine révision repart d'aujourd'hui.

**Le problème :** si l'agence traite l'alerte avec 3 semaines de retard, le cycle suivant
glisse de 3 semaines. L'année d'après, encore. Au bout de quelques années, la date de
révision n'a plus rien à voir avec l'anniversaire du bail.

**Ce qu'on propose :** la prochaine révision = **la date prévue du cycle traité + la
cadence**, quel que soit le jour de la décision. L'alerte disparaît quand même, puisque la
nouvelle date tombe un cycle plus loin.

**Exemple :** un bail qui commence le 1er mars 2026, cadence de 12 mois. La révision est
prévue le 1er mars 2027. L'agence décide le 20 mars. La suivante est prévue le
1er mars 2028, pas le 20 mars 2028.

---

## 5. Le locataire, et l'avenant

Votre demande ne parle pas du locataire. C'est pourtant lui qui paie la hausse.

**Ce qu'on propose, pour une révision :**
- une **notification et un email au locataire**, avec l'ancien loyer, le nouveau et la
  date d'effet ;
- ses échéances à jour dans l'app mobile ;
- un **avenant PDF**, généré à chaque révision : parties, bail concerné, ancien et nouveau
  loyer, date d'effet. Il est joint à l'email et téléchargeable depuis l'historique.

**Pourquoi l'avenant :** pour les pénalités, on avait écrit « l'avenant reste à la charge
de l'agence ». Pour un changement de loyer, c'est trop important pour le laisser hors de
l'outil.

Une décision « ne pas réviser » ne prévient personne : rien ne change pour le locataire.

---

## 6. Le garde-fou : une confirmation au-delà de +20 %

- **Pas de plafond bloquant** : on ne connaît pas de règle d'indexation qui s'imposerait à
  toutes les agences, et l'agence reste responsable de son contrat.
- **Au-delà de +20 %**, le serveur demande une confirmation explicite
  (`confirm_large_increase: true`). Sans elle, il répond 422 avec le code
  `large_increase_unconfirmed`. Ça évite surtout les fautes de frappe : un zéro de trop
  multiplie le loyer par 10.
- **Une baisse est permise.** Le loyer reste strictement positif.

---

## 7. Le contrat d'API proposé

### 7.1 Les réglages

| Route | Qui |
|---|---|
| `GET` / `PUT /admin/rent-review-settings` | super admin : la plateforme |
| `GET` / `PUT /rent-review-settings` | l'agence, permission `rent_reviews.manage` |

Un seul réglage : `cadence_months`, de 6 à 60. La plateforme démarre à `12` et ne peut pas
être vide. Pour l'agence, `null` veut dire « j'hérite ».

Comme pour les rappels et les pénalités, chaque `GET` renvoie la valeur appliquée et d'où
elle vient :

```json
{
  "data": {
    "own": { "cadence_months": null },
    "effective": { "cadence_months": 12 },
    "sources": { "cadence_months": "platform" }
  }
}
```

La fenêtre d'alerte est fixe : **30 jours** avant la date prévue, comme « se termine
bientôt ».

### 7.2 Ce que renvoie un bail

Deux nouveaux champs et un nouveau bloc :

```json
{
  "rent_amount": 2200000,
  "monthly_charges": 150000,
  "rent_review": {
    "cadence_months": 12,
    "next_review_on": "2028-03-01",
    "status": "not_due",
    "last_review": {
      "id": 4,
      "decision": "revise",
      "cycle_date": "2027-03-01",
      "decided_at": "2027-03-20T10:12:00Z"
    }
  }
}
```

- `status` vaut `not_due`, `due_soon` (moins de 30 jours) ou `overdue` (date passée, pas
  encore de décision). L'alerte reste affichée tant qu'aucune décision n'est prise.
- `next_review_on` vaut `null` quand le bail se termine avant : il n'y a pas de révision
  dans ce bail. La date réapparaît après un renouvellement.
- `rent_review` vaut `null` pour un bail à la journée (meublé) : pas de révision.
- `montant` reste présent, mais vaut désormais la somme des échéances (§2.1).

### 7.3 Changer la cadence d'un bail

`PUT /locations/{id}/review-settings` avec `{ "cadence_months": 24 }`. Permission
`rent_reviews.manage`.

- La prochaine date se recalcule à partir du dernier cycle traité (ou du début du bail).
- Le contrat PDF n'est **pas** régénéré.
- Un renouvellement **ne change pas** la cadence ni le point d'ancrage du bail.

### 7.4 Enregistrer une décision

`POST /locations/{id}/rent-review`, permission `rent_reviews.manage`.

Réviser :

```json
{
  "decision": "revise",
  "new_rent_amount": 2200000,
  "new_monthly_charges": 150000,
  "effective_from": "2027-04-01",
  "confirm_large_increase": false,
  "note": "Accord du locataire le 18/03"
}
```

Ne pas réviser :

```json
{ "decision": "skip", "note": "Locataire fidèle, on garde le loyer" }
```

**Règles :**
- une décision n'est possible que si le bail a une alerte en cours (`due_soon` ou
  `overdue`). Sinon : 422 ;
- `new_monthly_charges` est facultatif : sans lui, les charges ne changent pas ;
- `effective_from` est obligatoire pour réviser (§3) ;
- au-delà de +20 % sans `confirm_large_increase`, 422 avec le code
  `large_increase_unconfirmed` (§6).

**Réponse (201) :** la révision enregistrée, au format de l'historique ci-dessous.

### 7.5 L'historique

`GET /locations/{id}/rent-reviews`, permission `locations.show`. Du plus récent au plus
ancien :

```json
{
  "data": [
    {
      "id": 4,
      "decision": "revise",
      "cycle_date": "2027-03-01",
      "decided_at": "2027-03-20T10:12:00Z",
      "decided_by": { "id": 3, "name": "Aïssatou Barry" },
      "old_rent_amount": 2000000,
      "new_rent_amount": 2200000,
      "old_monthly_charges": 150000,
      "new_monthly_charges": 150000,
      "increase_percent": 10,
      "effective_from": "2027-04-01",
      "repriced_dues": 10,
      "kept_dues": 1,
      "note": "Accord du locataire le 18/03",
      "amendment_url": "https://…/rent-reviews/4/amendment"
    }
  ]
}
```

Pour une décision `skip`, les champs du nouveau loyer, `effective_from` et
`amendment_url` valent `null`.

### 7.6 Le tableau de bord et l'écran Contrats

- `leases_to_handle` gagne `review_due_count` : les baux en `due_soon` ou `overdue`.
- La liste des baux accepte `?review=due`, sur le modèle de `?term=ending_soon`.

### 7.7 Les notifications

| Type | Pour qui | Quand |
|---|---|---|
| `revision_loyer_due` | l'agence (`rent_reviews.manage`) | quand un bail passe en `due_soon` |
| `loyer_revise` | le locataire, par email et dans l'app | à chaque révision, avec l'avenant |
| `loyer_revise_bailleur` | le bailleur, si le bien est sous mandat | à chaque révision |

### 7.8 Le portail du bailleur

Pour chaque unité louée, le portail montre le loyer en vigueur et la dernière révision
(date, ancien et nouveau loyer, date d'effet). Pas l'avenant : c'est un document entre
l'agence et le locataire.

### 7.9 La permission

`rent_reviews.manage`, donnée au **propriétaire** et au **gestionnaire**, comme
`late_fees.manage`. L'agent voit l'alerte et l'historique avec `locations.show`, mais ne
décide pas.

---

## 8. Les écrans à prévoir

1. **Réglages de l'agence** : la cadence, avec la valeur héritée affichée.
2. **Fiche du bail** : le loyer en vigueur, le badge « Révision due le … », et
   l'historique.
3. **Le formulaire de décision** : réviser ou non, nouveau loyer, nouvelles charges, date
   d'effet (seulement les débuts de période proposés), note. Au-delà de +20 %, une
   confirmation.
4. **Écran Contrats** : le filtre « révision à faire ».
5. **Tableau de bord** : le compteur `review_due_count`.
6. **Renouvellement** : le montant affiché vient du bail, plus de l'unité (§2.2).
7. **Portail du bailleur** : la dernière révision sur chaque unité.

---

## 9. L'ordre de livraison

| Étape | Contenu | Visible pour vous |
|---|---|---|
| 1. Le loyer du bail | `rent_amount` et `monthly_charges` sur le bail, `montant` juste, le renouvellement qui garde le loyer du bail, la migration des baux existants | les nouveaux champs ; l'écran de renouvellement |
| 2. La cadence et l'alerte | réglages, cadence copiée dans le bail, bloc `rent_review`, tableau de bord, filtre, notification à l'agence | écrans 1, 2 (badge), 4, 5 |
| 3. La décision | `POST rent-review`, prix des échéances, historique, avenant PDF, notifications du locataire et du bailleur, portail | écrans 2 (historique), 3, 7 |

---

## 10. Ce qu'on attend de vous

1. **Votre accord sur les deux corrections du §2**, surtout le renouvellement qui garde le
   loyer du bail : c'est un changement de comportement.
2. **La date d'effet et l'ancien prix gardé pour les mois déjà payés** (§3) : ça vous va ?
3. **Faut-il pouvoir réviser en dehors d'un cycle** (un accord trouvé avec le locataire en
   cours d'année) ? Nous proposons non pour la première version : une décision n'est
   possible que pendant une alerte.
4. **Les bornes de la cadence** (6 à 60 mois) et la **fenêtre fixe de 30 jours** vous
   conviennent-elles ?
