# API du site vitrine (front office)

Ce document s'adresse au développeur du **site vitrine**, le site public où les visiteurs
cherchent un logement. Le back-office Angular a son propre guide
([front-changes.md](front-changes.md)), et l'app mobile des locataires aussi ([front-mobile.md](front-mobile.md)).

Toutes les routes sont sous `/api/v1/public`, **sans connexion** (aucun jeton). Les réponses ont
la forme `{ "success": true, "data": … }`. Les marques 🟠 signalent ce qui a changé récemment.

---

## 1. Ce qui apparaît sur la vitrine

Une annonce (une unité) n'apparaît que si **les trois conditions** sont réunies :

1. l'unité est active et **publiée** par l'agence ;
2. son **bien** est actif et publié lui aussi ;
3. 🟠 l'**agence** est approuvée par GalyImmo.

Conséquences pour le site :

- 🟠 une agence en attente, refusée ou bloquée **disparaît** de la vitrine, et les liens directs
  vers ses annonces répondent **404**. Le site doit afficher une page « annonce introuvable »
  plutôt qu'une erreur ;
- 🟠 une unité **louée** n'apparaît jamais, même si on demande `status=rented` ;
- les images sont des URL complètes, prêtes à afficher.

---

## 2. Les annonces : `GET /public/units`

Filtres, tous facultatifs :

| Paramètre | Valeurs | Effet |
|---|---|---|
| `offer_type` | `rent`, `sale` | types de biens louables ou vendables |
| `property_type_id` | id d'un type (voir `/public/filters`) | |
| `city` | texte | recherche dans la ville du bien |
| `status` | `available` (défaut), `reserved` | 🟠 toute autre valeur revient à `available` |
| `min_price`, `max_price` | nombres (GNF) | sur le loyer |
| `min_surface`, `max_surface` | nombres (m²) | |
| `is_furnished` | `true` / `false` | meublé ou non |
| `min_rooms` | nombre | pièces au minimum |
| `sort` | `latest` (défaut), `price_asc`, `price_desc`, `surface_asc`, `surface_desc` | |
| `per_page` | 12 par défaut | 🟠 **50 au plus**, au-delà on reçoit 50 |
| `page` | numéro de page | |

Réponse : `data` est une page Laravel (`data.data` = la liste, `data.current_page`, `data.last_page`,
`data.per_page`, `data.total`), plus un bloc `meta` avec les mêmes compteurs.

Une annonce dans la liste :

| Champ | Sens |
|---|---|
| `id`, `unit_code`, `unit_number`, `status`, `floor` | |
| `surface`, `rooms`, `bedrooms`, `bathrooms`, `is_furnished` | |
| `rent_amount`, `monthly_charges`, `total_monthly` | loyer, charges (peut être `null`), loyer + charges |
| `security_deposit`, `sale_price` | caution, prix de vente |
| `description`, `amenities` (liste) | |
| `model_3d` | URL du modèle 3D (`.glb`) à charger dans la visionneuse, ou `null` |
| `property` | le bien : `id`, `name`, `code`, `cover_image`, `has_units`, `total_floors`, `adresse` (`square_area`, `repere`, `latitude`, `longitude`, `what3words`, `code_adresse`, `breadcrumb`) |
| `property_type` | `id`, `name`, `slug`, `icon`, `is_rentable`, `is_sellable` |
| `unit_type` | type de l'unité (appartement, bureau…) : `id`, `name`, `slug`, `icon`, ou `null` |
| `structure` | l'agence : `id`, `name`, `logo` |
| `gallery` | photos de l'unité, ou à défaut celles du bien : `[{ id, image }]` |

## 3. Le détail d'une annonce : `GET /public/units/{id}`

- `data` : la même annonce, avec en plus dans `property` : `description`, `total_surface`,
  `amenities`, `postal_code`.
- `related` : jusqu'à 6 autres unités disponibles **du même bien**, au même format que la liste.
- 🟠 **404** si l'annonce n'est plus visible (section 1).

## 4. Le détail d'un bien : `GET /public/properties/{id}`

Pour la page d'un immeuble ou d'une résidence :

- le bien : `id`, `code`, `name`, `has_units`, `adresse`, `total_surface`, `total_floors`,
  `description`, `amenities`, `cover_image`, `status`, `property_type`, `structure`, `gallery` ;
- `available_units` (nombre) et `units` : ses unités visibles et disponibles, triées par étage,
  chacune avec `unit_type` et `gallery`.
- 🟠 **404** si le bien n'est plus visible.

## 5. Les filtres : `GET /public/filters`

À appeler une fois pour construire le formulaire de recherche :

- `property_types` : types actifs (`id`, `name`, `slug`, `icon`, `is_rentable`, `is_sellable`, `can_have_units`) ;
- `cities` : villes où il existe un bien visible ;
- `ranges` : `min_price`, `max_price`, `min_surface`, `max_surface` des annonces visibles ;
- `stats` : `total_units`, `total_properties`. 🟠 Ils ne comptent que ce qui est visible.

## 6. Le contenu du site

| Route | `data` |
|---|---|
| `GET /public/faqs` | `[{ id, question, answer }]`, questions visibles |
| `GET /public/testimonials` | `[{ id, name, role, content, note, image }]`, `note` de 1 à 5 |
| `GET /public/teams` | `[{ id, name, role, description, image }]` |
| `GET /public/parameters` | un objet clé → valeur : `whatsapp`, `facebook`, `email`, `adresse`, `telephone` (une clé absente n'a pas été renseignée) |

Ce contenu est saisi dans le back-office par le super admin.

## 7. Le modèle 3D : `GET /public/serve-model/{fichier}`

Utiliser telle quelle l'URL donnée dans `model_3d`. Le fichier est servi avec le bon type
(`model/gltf-binary`) et les en-têtes CORS. Un fichier inconnu répond 404.

## 8. Les formulaires de contact (inchangés, à revoir)

Ces deux routes fonctionnent comme avant. Leur traitement côté agences sera revu plus tard.

- `POST /public/contact` : `name`, `email`, `subject`, `message` (≤ 5000) obligatoires, `phone`
  facultatif. Réponse `{ "success": true, "message": "Votre message a été envoyé avec succès…" }`.
- `POST /public/inquiry/{unitId}` : demande d'information sur une annonce. `name`, `email`, `phone`
  obligatoires, `message` facultatif. 404 si l'unité n'existe pas ou n'est pas publiée.

Les erreurs de saisie répondent **422** avec `errors` (champ → liste de messages).
