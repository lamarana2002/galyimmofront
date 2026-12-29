# Workflow prestataires sur les signalements

**Pour qui :** vous deux, c'est un cahier des charges à discuter et valider avant tout
code, comme [late-fee-requirements.md](late-fee-requirements.md) en son temps — rien
n'est encore livré, c'est une proposition de contrat de données à confirmer ou corriger.

**D'où ça vient :** point 6 de [platform-roadmap.md](platform-roadmap.md). Le module
Signalements existe déjà (`tickets`, voir `front-changes.md` §6 bis) : un locataire
signale un problème, l'agence change son statut `open → in_progress → resolved → closed`
et laisse une note. Ce qui manque pour que ce soit une vraie gestion de maintenance : qui
est intervenu, et combien ça a coûté.

---

## 1. Le carnet de prestataires

Une agence travaille en général avec les mêmes plombiers, électriciens, etc. Plutôt que de
retaper un nom et un numéro à chaque signalement, un carnet réutilisable par agence :

| Champ | Rôle |
|---|---|
| `nom` | obligatoire |
| `telephone` | obligatoire |
| `specialty` | même énumération que `TicketCategory` (`plumbing`, `electrical`,
  `air_conditioning`, `carpentry`, `locksmith`, `painting`, `other`) — le prestataire
  suggéré pour un signalement devient celui dont la spécialité correspond à la catégorie
  du ticket |
| `notes` | facultatif, texte libre |
| `active` | un prestataire qu'on ne veut plus proposer reste visible sur l'historique des
  signalements passés mais disparaît des suggestions pour les nouveaux |

Scopé à l'agence (`structure_id`), comme les bailleurs. CRUD classique :

| Route | Rôle |
|---|---|
| `GET/POST /vendors` | lister / créer |
| `PUT/DELETE /vendors/{id}` | modifier / désactiver (pas de suppression dure s'il est
  déjà lié à un signalement — même logique que la suppression d'un bailleur) |

## 2. Le signalement, enrichi

Sur `ITicket`, trois champs de plus :

| Champ | Rôle |
|---|---|
| `vendor_id` / `vendor` | le prestataire assigné, `null` tant qu'aucun n'est choisi |
| `cost` | le montant de la réparation, renseigné à la clôture (ou avant, si l'agence a un
  devis) |
| `cost_paid_by` | `agency` ou `bailleur` (voir §3) — pertinent seulement si le bien du
  signalement est sous mandat |

Pas de nouveau statut : `in_progress` reste le signal qu'un prestataire est en train
d'intervenir. Assigner un prestataire est une action séparée du changement de statut, pas
un nouveau statut en soi — on peut assigner quelqu'un avant de passer en `in_progress`.

| Route | Rôle |
|---|---|
| `PUT /tickets/{id}/vendor` avec `{ "vendor_id" }` | assigne ou change le prestataire,
  `null` pour retirer |
| `PUT /tickets/{id}` existant, étendu | `cost` et `cost_paid_by` s'ajoutent à `status` et
  `note_agence` déjà acceptés |

## 3. Qui paie : agence par défaut

Même logique que les pénalités de retard et les charges (`bailleur-response.md` §8) :
l'agence absorbe le coût d'une réparation par défaut, même sur un bien sous mandat — ce
n'est pas automatique, à la différence du loyer encaissé.

Si l'agence veut refacturer une réparation au bailleur au cas par cas (et seulement dans
ce cas), le mécanisme existe déjà : `POST /bailleurs/{id}/adjustments` crée un ajustement
négatif sur son prochain relevé (`bailleur-response.md` §9, déjà en production). Pas de
nouvelle plomberie à construire pour ça — juste, côté front, un bouton "Facturer au
bailleur" sur un signalement clôturé avec un coût, qui pré-remplit cet ajustement
(montant, libellé "Réparation — {titre du signalement}", bien concerné) plutôt que
d'obliger l'agence à ressaisir l'ajustement à la main depuis la fiche du bailleur.

## 4. Permission

Pas de nouvelle permission : `tickets.manage` suffit pour assigner un prestataire et
renseigner un coût, comme pour changer le statut aujourd'hui. Gérer le carnet de
prestataires (`/vendors`) utilise la même permission.

---

## Deux questions ouvertes

1. **Un historique des interventions d'un prestataire donné** (combien de signalements
   traités, coût total) est-il utile dès maintenant, ou seulement si le besoin se
   confirme plus tard ? Proposé : pas construit dans cette première version — une simple
   recherche par `vendor_id` sur `/tickets` suffit en attendant.
2. **Peut-on assigner un prestataire à plusieurs signalements à la fois** (ex. une tournée
   groupée) ? Proposé : non pour l'instant, un signalement à la fois — à revoir si ça
   s'avère pénible en usage réel.

## Recommandation

Carnet de prestataires réutilisable plutôt que du texte libre : le coût de construction
est à peine plus élevé (un CRUD de plus, sur le modèle exact des bailleurs) et ça évite de
perdre l'information au fil du temps. Le lien avec les relevés bailleur reste volontaire
et manuel (bouton "Facturer au bailleur"), jamais automatique — une agence qui gère un
bien pour un tiers ne doit pas voir une réparation imputée à son client sans l'avoir
décidé.
