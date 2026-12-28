# Feuille de route — plus-value plateforme

**Pour qui :** vous deux, pour décider ensemble du prochain module. Ce n'est pas une
demande d'API comme [dashboard-requirements.md](dashboard-requirements.md) : rien n'est
encore tranché, aucun contrat de données n'est proposé. C'est une liste priorisée, à
discuter, avant d'en faire un vrai cahier des charges pour le point choisi.

**D'où ça vient :** ce que font les grosses plateformes de gestion locative
(AppFolio, Buildium, DoorLoop, Yardi Breeze), filtré par ce qui a du sens pour une agence
guinéenne — paiement mobile money plutôt que carte bancaire, par exemple — et par ce que
GalyImmo a déjà : échéances, rappels à 3 niveaux, caution, signalements, vitrine, dashboard.

---

## Tier 1 — le plus gros levier ici

### 1. Paiement mobile money (Orange Money / MTN MoMo)

Un lien de paiement envoyé au locataire au lieu de l'argent remis en main propre puis
saisi à la main par l'agence. C'est le « collect rent online » que toutes les grosses
plateformes poussent en premier ; ici c'est encore plus net, vu la part du cash dans les
loyers collectés aujourd'hui.

- **Pourquoi en premier** : c'est la seule proposition qui change le geste quotidien de
  l'agence, pas juste son tableau de bord.
- **Implique** : intégration d'un agrégateur de paiement mobile money, webhook de
  confirmation, réconciliation avec les factures existantes (`factures`, `payments`),
  gestion des paiements partiels/échoués.
- **Effort** : grand. Le plus gros morceau de cette liste — compte tierce partie,
  webhooks, cas d'échec à gérer des deux côtés.
- **Dépend de** : rien d'existant à casser, mais touche au cœur du module Factures.

### 2. Relevé mensuel du propriétaire bailleur (owner statement)

PDF auto-généré chaque mois : loyers collectés, charges, commission de l'agence, net à
reverser au propriétaire du bien. Pilier chez AppFolio/Buildium.

- **Pourquoi** : presque gratuit vu ce qui existe déjà (`financial_summary`,
  `rent_collection` du dashboard) — surtout un travail de mise en forme et de
  génération PDF, pas un nouveau modèle de données.
- **Implique** : un job planifié ou un bouton « Générer le relevé du mois », un template
  PDF, l'envoi par email.
- **Effort** : petit à moyen.

### 3. Portail « propriétaire bailleur »

Si l'agence gère des biens pour le compte de tiers (pas seulement les siens), leur donner
un accès en lecture seule à leurs biens et revenus — un quatrième type de compte, à côté
de super admin / personnel / locataire (`identity.md`).

- **Pourquoi** : aujourd'hui seuls l'agence et le locataire ont un compte ; le propriétaire
  qui a confié son bien à l'agence ne voit rien sans appeler.
- **Implique** : un nouveau type de compte côté back (`droit` ou équivalent), un scope de
  données (lecture seule sur « ses » biens), un écran dédié côté front.
- **Effort** : grand. Touche à l'identité et aux permissions, pas qu'à l'affichage.
- **Pré-requis réel** : vérifier d'abord si ce cas d'usage existe vraiment chez vous (agence
  qui gère pour des tiers) avant de le construire — sinon ce point ne sert à rien.

---

## Tier 2

### 4. Signature électronique du bail

Remplace le PDF imprimé et signé à la main par une signature en ligne, tracée.

- **Effort** : moyen à grand selon le prestataire de signature choisi (certains ont une
  API simple, d'autres sont plus lourds à intégrer).

### 5. Pénalités de retard automatiques

Barème configurable (ex : 2 % du loyer après 10 jours de retard), branché sur le système
de rappels à 3 niveaux déjà construit (`rent-reminders.md`).

- **Pourquoi c'est facile maintenant** : la cascade plateforme → agence → locataire et le
  calcul du retard existent déjà ; il « suffit » d'ajouter un montant qui se déclenche sur
  le même événement.
- **Effort** : moyen.

### 6. Workflow prestataires sur les signalements

Transforme les signalements (tickets) en vraie gestion de maintenance : assigner un
technicien, suivre le coût d'une réparation, clôturer avec un montant.

- **Effort** : moyen. Le module Signalements existe déjà, c'est une extension, pas un
  nouveau module.

### 7. Révision de loyer

Alerte quand un bail est éligible à une révision (anniversaire du bail, indexation),
pertinent vu l'inflation en GNF.

- **Effort** : moyen. Peut réutiliser le mécanisme d'alertes du dashboard
  (`leases_to_handle`).

---

## Tier 3 — plus loin

| Point | Pourquoi plus tard |
|---|---|
| Journal d'audit (qui a modifié quoi) | Utile pour la confiance multi-agence, mais pas bloquant tant qu'une seule équipe utilise chaque compte |
| Export comptable structuré | Utile pour l'expert-comptable de l'agence, mais aucune urgence tant que les relevés (Tier 1, point 2) n'existent pas encore |

---

## Recommandation

Commencer par le **point 2 (relevé propriétaire)** : le rapport effort/valeur le plus
favorable, rien à casser, construit sur des données qui existent déjà. Le **point 1
(paiement mobile money)** est la plus grosse plus-value réelle pour l'agence, mais c'est
aussi le plus gros chantier — à lancer seulement quand il y a le temps de le faire bien
(webhooks, réconciliation, cas d'échec), pas en à-côté d'autre chose.

Le **point 3 (portail propriétaire)** ne vaut la peine d'être construit que si le cas
d'usage existe vraiment chez vous — à confirmer avant d'y toucher.
