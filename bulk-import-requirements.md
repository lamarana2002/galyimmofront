# Import en masse des biens et unités

**Pour qui :** vous deux, c'est un cahier des charges à discuter et valider avant tout
code, comme [rent-review-requirements.md](rent-review-requirements.md) en son temps —
rien n'est encore livré, c'est une proposition de contrat de données à confirmer ou
corriger.

**D'où ça vient :** pas un point du [platform-roadmap.md](platform-roadmap.md) initial —
remonté en direct : une agence qui migre vers GalyImmo a déjà un parc entier (souvent
suivi sur Excel) ; lui demander de recréer chaque bien et chaque unité à la main, un par
un, dans l'interface est le premier obstacle à l'adoption, avant même de parler de
pénalités ou de révision de loyer.

**Portée de cette v1** : biens et unités seulement. Pas les locataires ni les baux en
cours — une fois le parc importé, l'agence rattache les contrats en cours à son rythme,
via l'écran de création de bail déjà existant.

---

## 1. Le principe

Un fichier Excel (`.xlsx`) à deux feuilles : **Biens** et **Unités**, reliées par une
référence choisie par l'agence dans le fichier (pas un ID qui n'existe pas encore).

- Feuille **Biens** : une ligne par bien, y compris les biens simples (type non divisible
  — villa, studio…), avec les champs de leur unité principale directement dans la même
  ligne (comme le fait déjà `POST /properties` avec `primary_unit[...]`, 5.3).
- Feuille **Unités** : une ligne par unité, **seulement pour les biens divisés** (type
  divisible — immeuble, résidence…), avec une colonne `bien_ref` qui pointe vers la ligne
  correspondante de la feuille Biens.

```
Biens
| ref   | name              | property_type | commune | quartier | ... | rent_amount (si simple) |
|-------|-------------------|----------------|---------|----------|-----|--------------------------|
| B001  | Villa Kinifi 12   | VIL            | Lambanyi| Wariah   | ... | 500000                   |
| B002  | Résidence Nongo   | IMM            | ...     | ...      | ... | (vide, divisé)           |

Unités
| bien_ref | unit_number | unit_type | floor | rent_amount | ... |
|----------|-------------|-----------|-------|-------------|-----|
| B002     | APT-001     | APP       | 0     | 450000      | ... |
| B002     | APT-002     | APP       | 0     | 480000      | ... |
```

## 2. Les champs

**Feuille Biens** — mêmes champs et mêmes règles que `POST /properties` (5.3), avec le
type et le statut en texte plutôt qu'en ID :

| Colonne | Oui/Non | Correspond à |
|---|---|---|
| `ref` | oui | identifiant libre, unique dans le fichier (sert aux lignes Unités) |
| `name` | oui | `name` |
| `property_type` | oui | `property_types.code` (`APP`, `VIL`, `IMM`…) ou son `name` |
| `status` | oui | `status` (5.4) |
| `commune`, `quartier` | oui | résolus vers `square_area_id` (6 ter) — voir question 1 |
| `repere` | non | `repere` |
| `total_surface`, `total_floors`, `sale_price`, `condo_fees`, `description` | non | identique |
| `is_active` | non | identique, défaut `true` |
| *si le type n'est pas divisible* : `rent_amount`, `monthly_charges`, `security_deposit`, `unit_number`, `surface`, `rooms`, `bedrooms`, `bathrooms`, `toilets`, `is_furnished` | non | `primary_unit[...]` |

**Feuille Unités** (lignes ignorées si le bien `bien_ref` n'est pas divisible) — mêmes
champs que `POST /units` (5.6) :

| Colonne | Oui/Non | Correspond à |
|---|---|---|
| `bien_ref` | oui | la ligne de la feuille Biens |
| `unit_number` | oui | `unit_number` (unique dans le bien, 5.1 bis) |
| `unit_type` | non | `property_types.code`, filtré `for_units` |
| `floor`, `lot_number`, `entrance`, `surface`, `rooms`, `bedrooms`, `bathrooms`, `toilets` | non | identique |
| `rent_amount`, `monthly_charges`, `security_deposit`, `sale_price` | non | identique |
| `is_furnished`, `is_active`, `description` | non | identique |
| `status` | non | `available`/`maintenance`/`reserved` (jamais `rented` — pas de bail dans cette v1) |

## 3. Le déroulé en deux temps

1. **Télécharger le modèle** : `GET /imports/properties/template` → un `.xlsx` avec les
   deux feuilles, les en-têtes, une ligne d'exemple, et un onglet annexe listant les
   codes de types de biens actifs (pour copier-coller sans faute).
2. **Valider (dry-run), sans rien écrire** : `POST /imports/properties/validate`
   (`multipart/form-data`, le fichier). Réponse : un rapport ligne par ligne, biens et
   unités séparément — `{ row, ref, status: "ok"|"error", errors: [...] }` — plus un
   résumé (`{ properties: { ok, error }, units: { ok, error } }`). Rien n'est créé à cette
   étape, même pour les lignes valides.
3. **Le front affiche le rapport** : les lignes en erreur avec leur message, les lignes
   valides en résumé. L'agence corrige son fichier et revalide, ou confirme l'import des
   lignes valides telles quelles.
4. **Confirmer** : `POST /imports/properties/confirm`, soit en renvoyant le même fichier
   (le back revalide et importe en une passe), soit via un `import_id` retourné à l'étape
   2 qui fait le lien avec le fichier déjà analysé — au choix du back, à voir avec le
   stockage temporaire déjà en place ou non.
5. **Résultat** : nombre de biens et d'unités créés, avec leurs références GalyImmo
   générées (`code`/`unit_code`, 5.1 bis), et le même rapport d'erreurs pour les lignes
   ignorées.

## 4. Questions ouvertes pour le back

1. **Résolution commune/quartier** : le fichier donne des noms, pas des `square_area_id`.
   Si une commune ou un quartier n'existe pas encore dans la géographie (6 ter), le back
   le crée automatiquement à l'import, ou refuse la ligne en erreur en demandant de
   créer le quartier/secteur manquant d'abord (écran Géographie, super admin ou
   `geo.manage.sectors`) ? On penche pour **refuser et expliquer**, plutôt que créer des
   quartiers en silence sur un nom mal orthographié.
2. **Import partiel ou tout-ou-rien** : si 180 lignes sur 200 sont valides, on importe les
   180 et on signale les 20 en erreur, ou on bloque tout tant que le fichier entier n'est
   pas propre ? On penche pour **importer les lignes valides**, vu la taille probable
   d'un parc migré — redemander de tout refaire pour 20 lignes sur 200 est pénible.
3. **Permission** : `properties.create` suffit, ou une permission dédiée
   (`properties.import`) vu le risque différent d'une création en masse (une erreur de
   mapping peut créer des centaines de lignes d'un coup) ?
4. **Limites** : nombre de lignes max par fichier, et taille max du fichier ?
5. **Doublons** : si deux lignes de la feuille Biens ont le même `name` (ou la même
   adresse), on bloque, on avertit sans bloquer, ou on laisse passer (deux biens peuvent
   légitimement porter le même nom) ?

---

## 5. Pas dans cette v1 (noté pour plus tard)

- Import des locataires et des baux en cours (demande plus de validations croisées :
  dates, montants déjà versés, cohérence avec les échéances déjà écoulées).
- Import de la galerie photo (une image par ligne de spreadsheet n'a pas de sens ; à
  traiter séparément si le besoin se confirme).
- Export inverse (reprendre le parc actuel en `.xlsx`) — utile en miroir, mais pas demandé
  ici.
