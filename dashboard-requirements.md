# Données nécessaires pour le dashboard — demande du front

**Qui écrit ce document :** le front (à l'inverse de `front-changes.md`, écrit par le
back). C'est une demande, pas une description de l'existant.

**Pourquoi :** le dashboard actuel est entièrement factice (chiffres et activités codés
en dur dans le front, jamais branchés sur l'API). On le refait pour qu'il réponde à des
questions concrètes qu'une agence se pose en ouvrant l'app, pas pour afficher des
chiffres décoratifs.

**Portée :** le dashboard d'une agence (propriétaire, gestionnaire, agent). Le dashboard
du super admin (vue plateforme : agences, plans, etc.) n'est pas traité ici — ce sera un
document séparé si besoin.

---

## Pourquoi un seul endpoint plutôt que plusieurs `/stats`

Des endpoints `/properties/stats`, `/units/stats`, `/locataires/stats` existent déjà et
pourraient couvrir une partie de ce qui suit. On préfère un seul `GET /dashboard` qui
agrège tout, pour une raison précise : si on combine plusieurs endpoints appelés à des
instants différents, le taux d'occupation et le total encaissé affichés peuvent ne pas
correspondre à la même seconde (une unité louée entre les deux appels, par exemple). Un
seul endpoint garantit une photo cohérente de l'agence à un instant T.

Si c'est plus simple à produire autrement côté back (réutiliser les `/stats` existants
plutôt qu'un nouvel endpoint dédié), dites-le — l'important pour le front, c'est la forme
des données ci-dessous, pas le découpage en routes.

---

## `GET /dashboard`

Scope : comme les autres endpoints (`/properties`, `/locations`…), limité à l'agence
connectée. Permission proposée : aucune au-delà de l'authentification (tout rôle d'une
agence peut voir son propre dashboard).

```json
{
  "success": true,
  "data": {
    "as_of": "2026-12-27T10:00:00Z",

    "rent_collection": {
      "period_label": "Décembre 2026",
      "expected": 25500000,
      "collected": 18400000,
      "overdue_amount": 4200000,
      "overdue_leases_count": 7
    },

    "leases_to_handle": {
      "ended_count": 3,
      "ending_soon_count": 5
    },

    "occupancy": {
      "properties_count": 42,
      "total_units": 102,
      "rented": 85,
      "available": 12,
      "maintenance": 3,
      "reserved": 2
    },

    "tickets_open_count": 4,

    "revenue_trend": [
      { "month": "2026-07", "collected": 21000000 },
      { "month": "2026-08", "collected": 22500000 },
      { "month": "2026-09", "collected": 19800000 },
      { "month": "2026-10", "collected": 24100000 },
      { "month": "2026-11", "collected": 23600000 },
      { "month": "2026-12", "collected": 18400000 }
    ],

    "recent_payments": [
      {
        "id": 512,
        "receipt_number": "REC-2026-00512",
        "amount": 350000,
        "paid_at": "2026-12-26",
        "locataire": { "full_name": "Mariama Diallo" },
        "unite_location": { "unit_number": "APT-005" },
        "property": { "name": "Résidence Nongo Privilège" }
      }
    ],

    "recent_leases": [
      {
        "id": 30,
        "reference": "CTR-2026-00030",
        "date_location": "2026-12-20",
        "locataire": { "full_name": "Mariama Diallo" },
        "property": { "name": "Résidence Nongo Privilège" },
        "unite_location": { "unit_number": "APT-005" }
      }
    ]
  }
}
```

### Détail des champs

**`rent_collection`** — le mois civil en cours (aujourd'hui compris) :
- `expected` : total des échéances du mois (tous baux actifs), hors annulées.
- `collected` : total réellement payé sur les échéances de ce mois.
- `overdue_amount` : montant en retard **à ce jour**, tous baux confondus (équivalent de
  la somme des `financial_summary.overdue` de chaque bail — front-changes.md §7.3).
- `overdue_leases_count` : nombre de baux ayant au moins une échéance en retard.

**`leases_to_handle`** — équivalent des compteurs de `GET /locations?term=ended` et
`?term=ending_soon` (front-changes.md §7.3 bis), juste pour éviter deux appels
supplémentaires rien que pour un nombre.

**`occupancy`** — même vocabulaire que les statuts d'unité déjà en place (`available`,
`rented`, `maintenance`, `reserved`) pour rester cohérent avec le reste de l'API.

**`tickets_open_count`** — déjà disponible via `GET /tickets` (`meta.open_count`) ; inclus
ici uniquement pour éviter un appel séparé au chargement du dashboard.

**`revenue_trend`** — 6 derniers mois civils, y compris le mois en cours, triés du plus
ancien au plus récent. `collected` = même sens que dans `rent_collection`.

**`recent_payments`** — les 5 derniers versements validés (`status: validated`),
triés par `paid_at` décroissant. `locataire.full_name` et `unite_location.unit_number`
déjà pré-assemblés pour éviter d'enrichir côté front.

**`recent_leases`** — les 5 derniers baux signés (`date_location` décroissant).

### Ce qui n'est volontairement pas demandé

- Pas de pagination : les tableaux `recent_*` sont toujours limités à 5, pas de `page`/
  `per_page` sur cet endpoint — pour en voir plus, l'utilisateur va sur l'écran dédié
  (Paiements, Contrats).
- Pas de filtre de période configurable pour l'instant (toujours "ce mois-ci" / "6 derniers
  mois") : à revoir si le besoin apparaît.
