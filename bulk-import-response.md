# Import en masse des biens et unités : contre-proposition du back

**Qui écrit ce document :** le back, en réponse à
[bulk-import-requirements.md](bulk-import-requirements.md).

**Statut : proposition à valider.** Rien n'est codé. Dites-nous ce qui vous convient, ce
qui ne vous convient pas, et répondez aux questions du §9 ; on code ensuite, dans l'ordre
du §8.

## En bref

| Sujet | Votre proposition | Notre proposition | Pourquoi, en une ligne |
|---|---|---|---|
| Le principe | `.xlsx`, feuilles Biens et Unités, validation à blanc puis confirmation | **repris** | c'est le bon déroulé |
| Réimporter un fichier corrigé | (non abordé) | **sans risque** : la `ref` est gardée sur le bien, ce qui existe déjà n'est pas recréé | sinon, renvoyer le fichier corrigé crée tout en double (§2) |
| Géographie | `commune` et `quartier` | `commune`, `quartier` **et `secteur`** | une adresse se rattache à un secteur (§3) |
| Nom inconnu | refuser et expliquer | **repris**, avec une suggestion du nom le plus proche | une faute d'orthographe ne doit pas créer un quartier |
| Unité sur un bien non divisible | ligne ignorée | ligne **en erreur** | ignorer en silence cache une erreur de saisie (§4) |
| Import partiel | importer les lignes valides | **repris**, bien par bien | rejouable sans doublon grâce au §2 |
| Confirmation | même fichier ou `import_id` | **`import_id`**, fichier gardé 24 h, **revalidé** à la confirmation | les données ont pu changer entre-temps |
| Risque d'une erreur en masse | permission dédiée ? | permission `properties.import` **et annulation d'un import** | seule l'annulation répare une erreur de colonnes sur 300 lignes (§6) |
| Limites | question ouverte | 1 000 lignes, 5 Mo | traité tout de suite, sans file d'attente |
| Doublons de nom | question ouverte | simple avertissement | deux biens peuvent porter le même nom |

---

## 1. Ce qu'on reprend tel quel

- **Un fichier `.xlsx` à deux feuilles**, Biens et Unités, reliées par une `ref` choisie
  par l'agence.
- **Les biens simples** (villa, studio…) portent les champs de leur unité principale sur
  leur ligne. **Les biens divisés** (immeuble, résidence…) ont leurs unités dans la
  feuille Unités.
- **Les mêmes règles que la création à la main.** L'import passe par les mêmes cas
  d'usage que `POST /properties` et `POST /units` : un terrain ne peut pas être « à
  louer », une unité n'est jamais `rented`, un `unit_number` est unique dans son bien.
  Les références GalyImmo (`code`, `unit_code`) sont générées comme d'habitude.
- **Le déroulé** : télécharger le modèle, valider sans rien écrire, lire le rapport,
  confirmer.
- **Ce qui n'est pas dans cette version** : locataires, baux, photos, export.

---

## 2. Un import qu'on peut rejouer sans risque

**Le problème :** votre scénario prévoit d'importer les 180 lignes valides sur 200, puis
de laisser l'agence corriger les 20 autres. Elle renverra alors **le même fichier
complet** : c'est ce que fera tout le monde. Les 180 biens déjà importés seraient créés
une deuxième fois.

**Ce qu'on propose :**
- **la `ref` du fichier est gardée sur le bien** (`import_ref`, unique dans l'agence) ;
- **un bien dont la `ref` existe déjà n'est ni recréé ni modifié** : il apparaît
  `existing` dans le rapport ;
- **ses unités qui n'existent pas encore**, reconnues par leur `unit_number`, sont
  ajoutées.

**Exemple :** un immeuble de 20 unités, dont 3 en erreur au premier import. L'immeuble et
ses 17 unités valides sont créés. L'agence corrige les 3 lignes et renvoie tout le
fichier : seules les 3 unités manquantes sont créées.

**Ce que l'import ne fait pas :** il ne **modifie** jamais un bien existant. Pour changer
un loyer ou un nom, on passe par l'écran du bien. Un import qui modifie en masse serait
une autre fonction, avec d'autres risques.

---

## 3. La géographie

### 3.1 Trois colonnes : commune, quartier, secteur

Une adresse se rattache à un **secteur** (`square_area`), qui appartient à un quartier,
lui-même dans une commune. Le fichier a donc trois colonnes : `commune`, `quartier`,
`secteur`.

### 3.2 La correspondance des noms

- Les majuscules, les accents et les espaces en trop sont ignorés : « lambanyi »,
  « LAMBANYI » et « Lambanyi » désignent la même commune.
- Un nom inconnu met la ligne **en erreur**, avec une suggestion quand un nom proche
  existe : « Commune "Lambandji" inconnue. Vouliez-vous dire "Lambanyi" ? ».
- **Un secteur inconnu est refusé aussi**, comme une commune ou un quartier : on ne crée
  jamais de géographie pendant un import.

### 3.3 Une adresse reste facultative

Comme pour `POST /properties` aujourd'hui, un bien peut être créé sans adresse. Si les
trois colonnes sont vides, le bien est créé sans adresse, avec un **avertissement**. Si
une seule est remplie, les trois doivent l'être.

### 3.4 Un préalable côté plateforme

Le découpage géographique n'est pas encore rempli : sans lui, presque toutes les lignes
seraient refusées. **La plateforme le chargera par un seeder avant la mise en service de
l'import**, à partir d'une liste de référence. Le modèle téléchargé liste les communes,
quartiers et secteurs connus, pour les copier sans faute.

---

## 4. Ce qu'on corrige dans votre proposition

- **Une unité rattachée à un bien non divisible est en erreur**, pas ignorée :
  « Le bien B001 (Villa) n'a pas d'unités à ajouter : ses informations vont sur sa ligne
  de la feuille Biens. »
- **Les champs d'unité principale remplis sur un bien divisé sont en erreur**, pour la
  même raison.
- **Une `ref` en double dans la feuille Biens, ou un `unit_number` en double dans un même
  bien, sont en erreur.**
- **Deux biens du même nom** : simple avertissement.

---

## 5. Le fichier

### 5.1 Le modèle

`GET /imports/properties/template` renvoie un `.xlsx` avec :
- la feuille **Biens** et la feuille **Unités**, avec leurs en-têtes et une ligne
  d'exemple ;
- des **listes déroulantes** pour le type, le statut, la commune, le quartier et le
  secteur ;
- une feuille **Codes** qui liste les types de biens actifs, les statuts et la
  géographie connue.

Les en-têtes sont en français, puisque c'est l'agence qui remplit le fichier. Le serveur
les reconnaît par leur nom, quel que soit l'ordre des colonnes.

### 5.2 Feuille Biens

| En-tête | Obligatoire | Correspond à |
|---|---|---|
| Référence | oui | `import_ref` : libre, unique dans le fichier et dans l'agence |
| Nom | oui | `name` |
| Type | oui | le code (`VIL`, `IMM`…) ou le nom (« Villa ») d'un type actif |
| Statut | oui | le code ou le libellé : `available` (Disponible), `for_rent` (À louer), `for_sale` (À vendre), `under_renovation` (En rénovation), `sold` (Vendu). Jamais `rented` |
| Commune, Quartier, Secteur | non, mais les trois ensemble | l'adresse (§3) |
| Repère | non | `repere` |
| Surface totale, Étages, Prix de vente, Charges de copropriété, Description | non | `total_surface`, `total_floors`, `sale_price`, `condo_fees`, `description` |
| Actif | non | `is_active`, oui par défaut |
| *Bien simple seulement* : Numéro d'unité, Loyer, Charges mensuelles, Caution, Surface, Pièces, Chambres, Salles de bain, Toilettes, Meublé | non | `primary_unit[...]` |

### 5.3 Feuille Unités

| En-tête | Obligatoire | Correspond à |
|---|---|---|
| Référence du bien | oui | la `Référence` d'une ligne de la feuille Biens, **ou** d'un bien déjà importé |
| Numéro d'unité | oui | `unit_number`, unique dans le bien |
| Type d'unité | non | code ou nom d'un type d'unité (non divisible) |
| Étage, Lot, Entrée, Surface, Pièces, Chambres, Salles de bain, Toilettes | non | identique |
| Loyer, Charges mensuelles, Caution, Prix de vente | non | identique |
| Meublé, Actif, Description | non | identique |
| Statut | non | `available` (défaut), `maintenance` ou `reserved` |

### 5.4 Les valeurs acceptées

- **Montants** : entiers en GNF. Les espaces sont acceptés (« 500 000 ») ; un texte comme
  « 500 000 GNF » est refusé, pour ne jamais deviner.
- **Oui/non** : `oui`, `non`, `1`, `0`, `vrai`, `faux`, `x` (oui), vide (non).
- **Limites** : 1 000 lignes en tout (biens et unités), 5 Mo. Au-delà, découpez le
  fichier : c'est sans risque grâce au §2.

---

## 6. Annuler un import

**Le risque que vous soulevez à la question 3** est réel : une colonne décalée peut créer
300 biens faux d'un coup. Une permission dédiée réduit le nombre de personnes qui peuvent
le faire, mais ne répare pas l'erreur. Une annulation, si.

- **Chaque import est enregistré** : qui, quand, le fichier, le rapport et ce qu'il a créé.
- **`DELETE /imports/properties/{id}`** supprime **tout** ce que cet import a créé.
- **C'est possible tant qu'aucun de ces biens ni aucune de ces unités n'a servi** : pas de
  bail, même terminé, pas de mandat, pas de document, pas de photo, pas de signalement.
  Sinon, 422 avec la liste de ce qui bloque.
- La suppression est **définitive**, pour que le fichier corrigé puisse être réimporté
  avec les mêmes références.

---

## 7. Le contrat d'API proposé

Toutes les routes demandent la permission **`properties.import`**, donnée au
**propriétaire** et au **gestionnaire**.

### 7.1 Télécharger le modèle

`GET /imports/properties/template` : le fichier `.xlsx` du §5.1.

### 7.2 Valider, sans rien écrire

`POST /imports/properties/validate`, en `multipart/form-data` avec le champ `file`.

Les erreurs qui concernent **tout le fichier** répondent 422 et aucune ligne n'est lue :
fichier qui n'est pas un `.xlsx`, trop gros, feuille ou colonne obligatoire absente, plus
de 1 000 lignes.

Sinon, 200 :

```json
{
  "data": {
    "import_id": 12,
    "expires_at": "2027-01-06T10:00:00Z",
    "summary": {
      "properties": { "new": 178, "existing": 0, "error": 2 },
      "units": { "new": 412, "existing": 0, "error": 18 },
      "warnings": 5
    },
    "properties": [
      { "row": 2, "ref": "B001", "status": "new", "errors": [], "warnings": [] },
      { "row": 7, "ref": "B006", "status": "error", "errors": ["Commune \"Lambandji\" inconnue. Vouliez-vous dire \"Lambanyi\" ?"], "warnings": [] }
    ],
    "units": [
      { "row": 3, "property_ref": "B002", "unit_number": "APT-002", "status": "error", "errors": ["Le loyer doit être un nombre entier."], "warnings": [] }
    ]
  }
}
```

- `status` vaut `new` (sera créé), `existing` (déjà importé, ignoré) ou `error`.
- Une unité dont le bien est en erreur est en erreur aussi : « Le bien B006 est en
  erreur ».
- `row` est le numéro de ligne dans Excel, pour que l'agence la retrouve.

### 7.3 Confirmer

`POST /imports/properties/confirm` avec `{ "import_id": 12 }`.

- Le fichier est **revalidé** : la géographie ou les biens ont pu changer depuis.
- Les lignes valides sont créées, **bien par bien** : un bien et ses unités valides sont
  créés ensemble ; une erreur sur un bien n'empêche pas les autres.
- 201, avec le même rapport complété par ce qui a été créé :

```json
{
  "data": {
    "import_id": 12,
    "status": "imported",
    "created": { "properties": 178, "units": 412 },
    "properties": [
      { "row": 2, "ref": "B001", "status": "created", "code": "LAM-VIL-0042", "errors": [], "warnings": [] }
    ],
    "units": [
      { "row": 4, "property_ref": "B002", "unit_number": "APT-001", "status": "created", "unit_code": "LAM-APP-0043-01", "errors": [], "warnings": [] }
    ]
  }
}
```

- Un `import_id` expiré (24 h) ou déjà confirmé : 422, avec les codes `import_expired`
  ou `import_already_confirmed`.

### 7.4 L'historique

- `GET /imports/properties` : les imports de l'agence, du plus récent au plus ancien
  (`id`, `status`, auteur, date, compteurs, `can_be_undone`).
- `GET /imports/properties/{id}` : un import et son rapport.

`status` vaut `validated` (pas encore confirmé), `imported`, `expired` ou `undone`.

### 7.5 Annuler

`DELETE /imports/properties/{id}` (§6). 200 avec ce qui a été supprimé, ou 422 avec le
code `import_in_use` et la liste des biens et unités qui ont servi.

---

## 8. L'ordre de livraison

| Étape | Contenu |
|---|---|
| 0. Géographie | le seeder du découpage (côté plateforme, à partir de la liste de référence) |
| 1. Modèle et validation | §7.1 et §7.2, la permission `properties.import` |
| 2. Confirmation et historique | §7.3 et §7.4 |
| 3. Annulation | §7.5 |

---

## 9. Ce qu'on attend de vous

1. **Votre accord sur l'import rejouable (§2)** : la `ref` gardée sur le bien, et un
   import qui crée sans jamais modifier.
2. **Les trois colonnes de géographie, et le refus d'un secteur inconnu (§3)** : ça vous
   va ?
3. **Les en-têtes en français dans le fichier (§5)** : ça vous convient, ou préférez-vous
   les noms techniques ?
4. **L'écran de rapport** : le format du §7.2 vous permet-il d'afficher ce que vous aviez
   prévu ?
