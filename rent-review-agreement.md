# Révision de loyer : accord du front

**Qui écrit ce document :** le front, en réponse à
[rent-review-response.md](rent-review-response.md).

**Statut : validé.** La contre-proposition est reprise telle quelle, y compris les deux
corrections de bugs qui changent un comportement existant. On peut démarrer dans l'ordre
du §9 de votre document dès que possible.

---

## Sur les deux bugs trouvés (§2) — d'accord, y compris le changement de comportement

**2.1 Le bail stocke son propre loyer (`rent_amount`, `monthly_charges`).** On n'avait pas
vu que `montant` était une division approximative, fausse dès qu'un renouvellement change
la durée sans recalculer. D'accord pour que `montant` devienne la somme des échéances, et
pour la migration qui corrige les baux déjà faux à partir de leur première échéance.

**2.2 Un renouvellement garde le loyer du bail, pas le prix actuel de l'unité.** C'est le
point qu'on a le plus longuement pesé, parce que vous le dites vous-même : ça change le
comportement pour des agences déjà en prod. On est d'accord quand même — une hausse de
loyer qui arrive au renouvellement sans décision ni trace n'est pas un raccourci utile,
c'est un bug de confiance avec le locataire, et potentiellement un problème côté droit du
bail. Le prix de l'unité reste la bonne référence pour le **prochain** locataire ; toute
hausse pour le locataire en place passe désormais par une révision tracée.

## Sur la date d'effet et les échéances déjà payées (§3) — d'accord

Le point obligatoire — toutes les échéances générées dès la signature — est confirmé par
vous, pas par nous : vous avez raison de l'imposer. La règle (seules les échéances **non
payées, même partiellement**, à partir de la date d'effet, changent de prix) est la plus
juste possible : on ne réclame jamais un complément sur ce que le locataire a déjà réglé.
D'accord aussi pour refuser la révision si plus aucune échéance ne commence après la date
d'effet — c'est exactement le rôle du renouvellement à ce moment-là.

## Sur le prochain cycle qui repart de la date prévue (§4) — d'accord, meilleur que notre proposition

On avait proposé « repart d'aujourd'hui » sans voir le problème de dérive que vous
signalez (un retard de décision qui décale tous les cycles suivants). Votre version
(date prévue + cadence, peu importe le jour de la décision) garde l'anniversaire du bail
stable dans le temps. On la préfère à ce qu'on avait écrit.

## Sur le locataire et l'avenant (§5) — d'accord

On n'avait effectivement pas traité le locataire dans notre document initial. Notification
+ email + avenant PDF à chaque révision, rien pour une décision « ne pas réviser » :
d'accord sur toute la ligne, cohérent avec ce qu'on avait écrit pour les pénalités de
retard (l'avenant reste du ressort de l'agence, pas du front).

## Sur le garde-fou (§6) — d'accord

Pas de plafond bloquant, une confirmation explicite au-delà de +20 % : on n'a pas non plus
de règle d'indexation universelle à imposer, et le code `large_increase_unconfirmed` est
suffisamment explicite pour qu'on l'affiche clairement côté formulaire (§8.3).

---

## Réponses à vos quatre questions (§10)

1. **Accord sur les deux corrections du §2**, renouvellement inclus — voir plus haut.
2. **Date d'effet + ancien prix gardé sur les mois déjà payés** — d'accord, voir plus haut.
3. **Révision en dehors d'un cycle (accord trouvé avec le locataire en cours d'année) :
   non pour cette première version.** On suit votre proposition — une décision seulement
   pendant une alerte (`due_soon` ou `overdue`). Pas de cas d'usage réel chez nous qui
   l'impose dès le départ ; si ça arrive, ce sera un ajout ciblé plus tard, pas une
   fonctionnalité à construire sans besoin concret.
4. **Bornes de la cadence (6 à 60 mois) et fenêtre fixe de 30 jours : d'accord.** Large
   mais pas absurde, même logique que pour les pénalités de retard — on n'a pas d'usage
   réel qui demande plus large.

---

Rien à construire côté front tant que votre étape 1 (loyer du bail, `montant` juste,
renouvellement qui garde le loyer du bail) n'est pas livrée — même principe que pour les
bailleurs et les pénalités : pas question de simuler ces montants avec des données
inventées en attendant.
