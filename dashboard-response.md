# Réponse du back : `GET /dashboard`

Réponse à [dashboard-requirements.md](dashboard-requirements.md). **La route existe** et suit
votre demande presque à la lettre. Ce document dit ce qui est fait, ce qui diffère de votre
proposition, et **pourquoi**. Le contrat complet est en fin de document.

---

## 1. Ce qui est fait comme demandé

- **Un seul endpoint**, `GET /api/v1/dashboard`. Votre raison est la bonne : toutes les
  valeurs sont lues **dans une même transaction en base**, donc le taux d'occupation, les
  montants et les listes décrivent la même seconde.
- Limité à l'agence connectée, comme le reste de l'API.
- Les blocs `rent_collection`, `leases_to_handle`, `occupancy`, `tickets_open_count`,
  `revenue_trend`, `recent_payments`, `recent_leases`, avec vos noms de champs.
- Pas de pagination, 5 éléments dans les listes `recent_*`, pas de période configurable.

## 2. Ce qui diffère, et pourquoi

### 2.1 Un bloc peut valoir `null` (vous proposiez : aucune permission)

**Ce qui est fait :** la route est ouverte à tout le personnel d'une agence approuvée, mais
chaque bloc vaut `null` si le rôle de l'utilisateur ne permet pas de voir ces données
ailleurs dans le back-office :

| Bloc | Visible avec la permission | Écran qu'il résume |
|---|---|---|
| `rent_collection`, `revenue_trend`, `recent_payments` | `invoices.index` | Factures et paiements |
| `leases_to_handle`, `recent_leases` | `locations.index` | Baux |
| `occupancy` | `units.index` | Unités |
| `tickets_open_count` | `tickets.index` | Signalements |

**Pourquoi :** une agence peut créer ses propres rôles. Un « caissier » qui ne voit que les
factures n'a pas le droit d'ouvrir la liste des baux ; s'il voyait les baux sur le tableau
de bord, le tableau de bord deviendrait une porte dérobée vers des données qu'on lui a
volontairement retirées. Règle simple : **le tableau de bord ne montre jamais plus que les
écrans qu'il résume.**

**Ce que ça change pour vous :** les trois rôles de base (propriétaire, gestionnaire, agent)
voient **tous** les blocs. Pour les rôles créés par une agence, affichez chaque carte
seulement si son bloc n'est pas `null` (pas de carte vide, pas de zéro trompeur : `null`
veut dire « pas autorisé », `0` veut dire « rien »).

### 2.2 `revenue_trend` compte l'argent **le mois où il est entré**

Vous proposiez « même sens que `rent_collection` », c'est-à-dire l'argent affecté aux
échéances de chaque mois. **Nous avons gardé ce sens pour `rent_collection`, mais pas pour
`revenue_trend`.**

**Pourquoi :** les deux cartes ne répondent pas à la même question.

| Carte | Question | Calcul |
|---|---|---|
| `rent_collection` | « Les loyers de ce mois sont-ils payés ? » | échéances du mois, et ce qui a été payé **sur elles** |
| `revenue_trend` | « Combien est entré en caisse chaque mois ? » | paiements, par **date du paiement** |

Exemple : un locataire paie 3 mois d'avance le 1ᵉʳ décembre (décembre, janvier, février).
- Avec votre définition, la courbe montrerait 1 loyer en décembre, 1 en janvier, 1 en février :
  janvier et février sembleraient encaissés alors que l'argent est déjà dans la caisse depuis
  décembre, et décembre paraîtrait faible alors que l'agence a reçu 3 loyers ce jour-là.
- Avec la nôtre, décembre montre les 3 loyers reçus, ce qui est la réalité de la caisse.
  Et `rent_collection` de décembre montre bien que décembre est payé.

**Un détail volontaire :** un loyer réglé **en prélevant sur la caution** (`method: caution`,
à la résiliation) compte dans `rent_collection` (l'échéance est bien payée), mais **pas**
dans `revenue_trend` : cet argent est entré plus tôt, quand la caution a été versée. Le
compter une deuxième fois gonflerait le mois de la résiliation.

### 2.3 Le numéro de reçu s'écrit `QUI-…`, pas `REC-…`

Votre exemple montre `REC-2026-00512`. Le vrai format est `QUI-2026-00512` (quittance).
Il peut valoir `null` pour de très anciens paiements, enregistrés avant la numérotation.
Affichez-le tel quel, sans l'analyser.

### 2.4 `unite_location` contient aussi `unit_code`

Vous demandiez `unit_number` (« APT-005 »), le libellé choisi par l'agence. Nous ajoutons
`unit_code` (`LAM-APP-0001-05`), la **référence** de l'unité (voir front-changes.md, 5.1 bis).

**Pourquoi :** `unit_number` est libre et n'est unique que dans un bien (deux immeubles
peuvent avoir chacun un « APT-005 »). Sur une liste qui mélange plusieurs biens, seul
`unit_code` désigne l'unité sans ambiguïté. Affichez `unit_number` si vous voulez le
libellé familier, et `unit_code` en info-bulle ou en second.

### 2.5 Deux précisions sur les montants

- `expected` et `collected` comprennent les **charges** : une échéance vaut loyer + charges
  (front-changes.md, section 8).
- `overdue_amount` suit **exactement** la règle de `financial_summary.overdue` d'un bail : les
  échéances arrivées à date (aujourd'hui compris) et pas entièrement payées. Il inclut le
  mois en cours d'un bail résilié, qui reste dû (front-changes.md, 7.5).

### 2.6 Réservé aux agences

Le super admin (sans agence) et les locataires reçoivent **403**
`Le tableau de bord est celui d'une agence.` (ou le refus habituel pour un locataire).
Une agence en attente ou bloquée reçoit le 403 habituel avec `structure_status`.

## 3. Le contrat

`GET /api/v1/dashboard`, sans paramètre.

```json
{
  "success": true,
  "data": {
    "as_of": "2026-12-27T10:00:00+00:00",
    "rent_collection": {
      "period_label": "Décembre 2026",
      "expected": 25500000,
      "collected": 18400000,
      "overdue_amount": 4200000,
      "overdue_leases_count": 7
    },
    "leases_to_handle": { "ended_count": 3, "ending_soon_count": 5 },
    "occupancy": {
      "properties_count": 42, "total_units": 102,
      "rented": 85, "available": 12, "maintenance": 3, "reserved": 2
    },
    "tickets_open_count": 4,
    "revenue_trend": [
      { "month": "2026-07", "collected": 21000000 },
      { "month": "2026-12", "collected": 18400000 }
    ],
    "recent_payments": [
      {
        "id": 512, "receipt_number": "QUI-2026-00512", "amount": 350000, "paid_at": "2026-12-26",
        "locataire": { "full_name": "Mariama Diallo" },
        "unite_location": { "unit_number": "APT-005", "unit_code": "LAM-APP-0001-05" },
        "property": { "name": "Résidence Nongo Privilège" }
      }
    ],
    "recent_leases": [
      {
        "id": 30, "reference": "CTR-2026-00030", "date_location": "2026-12-20",
        "locataire": { "full_name": "Mariama Diallo" },
        "unite_location": { "unit_number": "APT-005", "unit_code": "LAM-APP-0001-05" },
        "property": { "name": "Résidence Nongo Privilège" }
      }
    ]
  }
}
```

| Champ | Sens |
|---|---|
| `as_of` | l'instant de la photo (ISO 8601) |
| `rent_collection.period_label` | le mois civil en cours, en français |
| `rent_collection.expected` | total des échéances du mois (loyer + charges), hors échéances annulées |
| `rent_collection.collected` | ce qui a été payé **sur ces échéances** (avances comprises) |
| `rent_collection.overdue_amount` | ce qui est en retard aujourd'hui, tous baux confondus |
| `rent_collection.overdue_leases_count` | nombre de baux avec au moins une échéance en retard |
| `leases_to_handle.ended_count` / `ending_soon_count` | mêmes comptes que `GET /locations?term=ended` / `?term=ending_soon` (7.3 bis) |
| `occupancy.*` | biens de l'agence, et ses unités par statut (`rented`, `available`, `maintenance`, `reserved`) |
| `tickets_open_count` | signalements ouverts ou en cours (= `meta.open_count` de `GET /tickets`) |
| `revenue_trend` | **toujours 6 mois**, du plus ancien au mois en cours, `0` pour un mois sans encaissement ; argent entré ce mois-là (2.2) |
| `recent_payments` | 5 derniers paiements validés, du plus récent au plus ancien (date du paiement) |
| `recent_leases` | 5 derniers baux en cours, par date de début décroissante |

Chaque bloc peut valoir `null` (2.1). Les montants sont des nombres en GNF.
