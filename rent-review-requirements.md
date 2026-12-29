# Révision de loyer

**Pour qui :** vous deux, c'est un cahier des charges à discuter et valider avant tout
code, comme [late-fee-requirements.md](late-fee-requirements.md) en son temps — rien
n'est encore livré, c'est une proposition de contrat de données à confirmer ou corriger.

**D'où ça vient :** point 7 de [platform-roadmap.md](platform-roadmap.md). Contrairement
aux pénalités de retard, le roadmap décrit ce point simplement comme « une alerte quand un
bail est éligible à une révision » — on propose donc ici une cascade à 2 niveaux
(plateforme → bail), plus simple que les 4 niveaux des pénalités, puisque la cadence de
révision est une clause du contrat lui-même, pas une politique qui varie par bien ou par
locataire. À confirmer : dites si vous voulez plus de granularité.

---

## 1. L'idée

Après N mois, un bail « vieillit » : le loyer fixé à la signature ne suit plus
l'inflation, mais personne ne le remarque tant que rien ne le signale. On propose une
alerte, pas une augmentation automatique — c'est l'agence qui décide, à chaque échéance,
si elle augmente le loyer, et de combien.

## 2. La cadence de révision

- **La plateforme** fixe une cadence par défaut en mois (ex. `12`), qui ne peut pas être
  vide.
- **Une agence** peut la changer pour elle-même. `null` = elle hérite de la plateforme.
- **Un bail**, à la signature ou au renouvellement, reçoit sa propre cadence copiée
  (même principe que `late_fee_terms` : une clause du contrat, pas une valeur relue en
  direct). Modifiable ensuite sur un bail déjà en cours, avec le même avertissement que
  pour les pénalités : **ça ne régénère pas le PDF du contrat**, un avenant reste à la
  charge de l'agence.

Le point d'ancrage est `date_location` (date de début du bail) ou, si une révision a déjà
eu lieu, la date de la dernière révision — pas la date de signature initiale à chaque
fois, sinon un bail vieux de 3 ans sans révision afficherait une date de révision dans le
passé lointain au lieu de la prochaine échéance réelle.

## 3. L'alerte

Un bail devient « éligible » quand sa prochaine date de révision tombe dans une fenêtre
proche (même convention que `ending_soon` sur le terme du bail — ex. ≤30 jours).

- **Dashboard** : une nouvelle entrée dans les baux à traiter (`leases_to_handle`), à
  côté de « se termine bientôt » et « signalements ouverts ».
- **Fiche d'un bail / d'une unité louée** : un badge « Révision due le JJ/MM/AAAA ».
- **Écran Contrats** : un filtre dédié, comme pour `term=ending_soon`
  ([front-changes.md](front-changes.md) §7.3 bis).

## 4. L'action : enregistrer une décision

Deux issues possibles à chaque échéance de révision, toutes deux à tracer dans un
historique (pour qu'un cycle sauté ne disparaisse pas silencieusement) :

- **Réviser** : un nouveau `rent_amount` (et, si besoin, `monthly_charges`) est enregistré,
  la prochaine date de révision repart d'aujourd'hui. Même avertissement avenant que
  pour les pénalités.
- **Ne pas réviser ce cycle-ci** : le loyer ne change pas, mais la date de prochaine
  révision repart quand même d'aujourd'hui — sinon l'alerte resterait affichée en
  continu après une décision déjà prise.

Proposition de routes :

| Route | Effet |
|---|---|
| `PUT /locations/{id}/review-settings` | changer la cadence propre à ce bail |
| `POST /locations/{id}/rent-review` | enregistrer une décision (`new_rent_amount` optionnel) |
| `GET /locations/{id}/rent-reviews` | historique des révisions passées sur ce bail |

Aucun calcul automatique de pourcentage ou d'indexation proposé ici — ce n'est pas au
front de deviner un indice d'inflation, et l'agence garde la main sur chaque décision.

## 5. Questions ouvertes pour le back

1. La cascade à 2 niveaux (plateforme → bail) suffit-elle, ou préférez-vous une politique
   par agence en plus (comme pour les pénalités) ?
2. Une révision doit-elle affecter les échéances déjà générées mais pas encore facturées,
   ou seulement celles générées après la révision ?
3. Le bailleur doit-il être informé (notification, ou simple visibilité dans son portail)
   qu'un loyer sous son mandat vient d'être révisé ?
4. Faut-il un garde-fou côté serveur (ex. plafond de hausse par révision), ou est-ce
   entièrement laissé au jugement de l'agence ?
