# Pénalités de retard : accord du front

**Qui écrit ce document :** le front, en réponse à
[late-fee-response.md](late-fee-response.md).

**Statut : validé.** Les trois changements proposés sont meilleurs que notre document
initial, sans réserve. On peut démarrer dans l'ordre du §9 de votre document dès que
possible.

---

## Sur les trois changements de structure — d'accord, sur toute la ligne

**1. Colonne séparée (`late_fee_amount`) plutôt qu'ajoutée au montant de l'échéance.**
On n'avait pas vu que `montant_total` sert à déduire le loyer (`total − charges`) pour le
relevé du bailleur et la commission. Avec notre proposition initiale, une pénalité aurait
été reversée au bailleur et commissionnée comme un loyer — exactement ce qu'on voulait
éviter. Bonne prise.

**2. Loyer et charges payés avant la pénalité, pas « tout ensemble ».** Évident une fois
dit : un paiement partiel doit profiter d'abord au bailleur, pas à l'agence. On n'avait
pensé notre règle que pour le cas du paiement complet.

**3. Les conditions copiées dans le bail (`late_fee_terms`), pas appliquées en direct.**
C'est le point le plus important du document, et vous avez raison de dire qu'on ne
l'avait pas vu : une pénalité non écrite dans le contrat est contestable. Le bonus que
vous signalez est réel — ça rend la non-rétroactivité automatique, sans règle à part à
maintenir. On garde notre cascade à 4 niveaux exactement pour ce qu'elle fait de mieux :
décider ce qu'un nouveau bail propose, pas piloter en direct une pénalité en cours.

## Sur les deux réponses à nos questions ouvertes

- **Récurrence : non, une pénalité unique.** C'est ce qu'on avait proposé, confirmé.
- **Qui garde l'argent : l'agence par défaut, option `late_fees_to_bailleur` dans le
  mandat.** D'accord — même logique que `charges_to_bailleur`
  ([bailleur-response.md](bailleur-response.md) §8), pas de raison de faire autrement
  pour les pénalités.

## Sur les bornes (§5)

Pas de remarque : `grace_days` 0–60, `rate_value` 0–20 % ou jusqu'à 10 000 000 GNF fixe,
`cap_amount` jusqu'à 10 000 000 GNF — large mais pas absurde, et ça évite surtout les
erreurs de saisie grossières (un `%` à 200 par exemple). On n'a pas d'usage réel qui
demande plus large.

## Une précision pour la suite, pas un changement demandé

Sur l'affichage d'une échéance (§7.4) : si le loyer et les charges sont soldés mais que la
pénalité reste due, l'échéance aura un `balance_due` > 0 (donc techniquement « en retard »
ou « partielle ») alors que le bailleur, lui, est déjà payé en entier. C'est une nuance
d'affichage pure, pas un problème de contrat de données — le front distinguera ces deux
états (ex. « Loyer réglé · pénalité en attente ») à partir de ce que `late_fee.amount` /
`late_fee.paid` donnent déjà. Rien à ajouter côté back pour ça.

## Sur `platform-roadmap.md`

C'est un document interne au front/produit (liste de pistes à discuter avant d'en faire un
vrai cahier des charges, voir sa propre entête) — pas destiné au back tant qu'un point n'a
pas été transformé en document comme celui-ci. On vous enverra chaque futur point dès
qu'il sera mûr, comme pour les bailleurs et les pénalités.

---

Rien à construire côté front tant que votre étape 1 (réglages + cascade) n'est pas
livrée — comme pour les bailleurs, pas question de simuler un calcul d'argent avec des
données inventées en attendant.
