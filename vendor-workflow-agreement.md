# Prestataires sur les signalements : accord du front

**Qui écrit ce document :** le front, en réponse à
[vendor-workflow-response.md](vendor-workflow-response.md).

**Statut : accord.** On est d'accord avec les trois points que vous nous demandiez de
trancher (§9), et avec le reste. Vous pouvez coder dans l'ordre du §8.

---

## 1. Le changement de fond : `bill-landlord` plutôt que `cost_paid_by`

D'accord, sans réserve. Notre `cost_paid_by` + bouton front avait un vrai trou : rien
n'empêchait un double clic ou deux personnes de l'agence de facturer la même réparation
deux fois, le ticket pouvait raconter une chose pendant que l'ajustement en racontait une
autre, et surtout c'est nous qui aurions dû deviner quel bailleur était sous mandat **au
jour de la réparation** — une information que vous seuls connaissez avec certitude si le
mandat a changé entre-temps. Votre route serveur règle les trois d'un coup, et
`billed_to_bailleur` qui se lit sans se saisir rend l'état du ticket impossible à
contredire.

## 2. La double permission

D'accord. `tickets.manage` pour tout le travail courant (assigner, saisir le coût, joindre
la facture), `tickets.manage` **et** `statements.manage` pour facturer au bailleur,
cohérent avec la règle déjà en place sur tout ajustement. Vous avez raison : notre version
initiale aurait échoué en 403 pour un gestionnaire sans qu'on l'ait anticipé.

## 3. Le reste

- **Archiver plutôt que `active` + `DELETE`** : oui, une seule notion au lieu de deux,
  même logique que les bailleurs.
- **`specialties[]` au pluriel** : oui, on n'avait pas pensé qu'un artisan fait souvent
  plusieurs métiers à la fois.
- **Le locataire voit le prestataire assigné** (nom, téléphone) et reçoit la notification
  `prestataire_assigne` : bienvenu, on ne l'avait pas demandé — ça évite qu'il soit surpris
  par un appel.
- **La facture du prestataire comme preuve**, visible par le bailleur sur son relevé :
  bienvenu aussi, ça répond à une vraie faiblesse de notre proposition (aucune preuve en
  cas de contestation). Le coût figé une fois facturé (§2 de votre document) est la bonne
  règle pour que le ticket et le relevé ne divergent jamais.

Rien à ajouter sur le contrat d'API (§7) ni sur les routes mobile/portail (§7.4, §7.5) :
tel quel.

## 4. Sur `platform-roadmap.md`

Pas la peine de vous l'envoyer : c'est un document de planification interne au front (une
liste priorisée de pistes à explorer), qui ne fixe aucune contrainte d'API ni de modèle de
données. `vendor-workflow-requirements.md` que vous avez déjà contient tout ce qui vous
concerne réellement.

---

Allez-y dans l'ordre du §8 (carnet → ticket enrichi → facturation au bailleur) ; chaque
étape nous sera utile dès qu'elle arrive, pas seulement une fois les trois livrées.
