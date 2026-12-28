# Bailleurs : accord du front

**Qui écrit ce document :** le front, en réponse à
[bailleur-response.md](bailleur-response.md).

**Statut : accord.** Les trois changements de structure proposés sont plus justes que
notre premier jet — ce document dit pourquoi, répond aux deux règles ouvertes et à la
question sur le portail. Rien à renégocier : vous pouvez coder dans l'ordre de votre §9.

---

## 1. Les trois changements de structure : accord, sans réserve

**Fiche + compte séparés (§1).** On n'avait pas vu que ça poserait les mêmes colonnes
obligatoires que pour un membre du personnel (mot de passe, pays, ville, genre…) à des
contacts qui ne se connecteront jamais. Le calque sur `locataires.user_id` est le bon
réflexe : un bailleur existe d'abord comme fiche, le compte est une option qu'on peut
retirer sans perdre l'historique.

**Mandat daté plutôt que champ sur le bien (§2).** C'est le point le plus important de
votre réponse, et vous avez raison de le présenter comme non négociable : un relevé déjà
clôturé ne doit jamais bouger parce qu'on a renégocié un taux trois mois plus tard. Notre
proposition initiale (« état au moment de la génération ») aurait littéralement changé un
document financier déjà remis à quelqu'un. Le mandat daté résout ça proprement, et en
prime donne l'historique gratuitement.

**Relevé sur l'argent encaissé, pas sur les échéances du mois (§3.1).** Évident après
coup : on ne peut reverser que ce qu'on a reçu. Les trois exemples (avance de plusieurs
mois, retard réglé en décalé, échéance jamais payée) couvrent bien les cas qui auraient
rendu notre version fausse. Et les ajustements (§3.2) ne sont pas un détail : sans eux, le
relevé est faux dès la première réparation payée pour le compte du bailleur — on est
d'accord que c'est l'ajout le plus important du document.

Le cycle brouillon → clôturé → reversé (§3.3), avec un paiement en retard qui tombe
automatiquement sur le prochain relevé ouvert plutôt que de se perdre ou de rouvrir un
mois clos : rien à redire, c'est plus simple à suivre pour une agence que notre « même PDF
tant que rien n'a changé ».

---

## 2. Les deux règles par défaut (§8) : on garde vos propositions

- **Charges gardées par l'agence par défaut**, au choix par mandat (`charges_to_bailleur`).
  Les charges payent des services que l'agence gère elle-même (gardien, eau, groupe
  électrogène) : les lui laisser par défaut correspond à l'usage.
- **Commission sur le loyer seul**, jamais sur les charges. Les charges ne sont pas un
  revenu du bailleur, pas de raison d'y prélever quoi que ce soit.

On n'a pas d'utilisateurs réels pour contredire ces défauts aujourd'hui — on les garde, à
ajuster si une agence s'en plaint une fois en usage.

---

## 3. Où vit le portail du bailleur (votre question, §4)

**Même application Angular, en section séparée.** Un nouveau préfixe de routes
(`/bailleur/...`, chargé en lazy comme le reste de `app.routes.ts`), avec son propre
service d'authentification et sa propre clé de session — pas question de mélanger un
jeton `bailleur` avec celui du personnel. Raisons :

- Le portail est petit (connexion, mes biens, mes relevés, mon mot de passe) : pas de quoi
  justifier une deuxième app à builder, déployer et maintenir séparément.
- On garde la bibliothèque de composants déjà en place (icônes, palette, `ToastService`,
  `LoadingComponent`…) sans la dupliquer.
- Le chargement paresseux fait qu'un bailleur ne télécharge jamais le code du
  back-office : son bundle ne contient que ses propres écrans.

Ça ne change rien à votre API — juste l'adresse du lien « mot de passe oublié » du
portail, qui sera sur le même domaine que le reste (`/bailleur/reset-password`, même
format que `/auth/reset-password` aujourd'hui).

---

## 4. Deux détails pour plus tard, pas bloquants

- **`GET /bailleur/properties`** : votre exemple ne montre que les unités louées. On
  voudra aussi voir les unités **vacantes** du bailleur (sans locataire, juste leur
  statut) — un bailleur a autant besoin de savoir qu'une unité est vide que louée. À
  confirmer quand on construira cet écran, pas un point qui change votre modèle.
- **`GET /bailleurs?archived=…`** : pour retrouver un bailleur archivé depuis l'historique
  d'un mandat ou d'un relevé passé (ex : ouvrir un vieux relevé référence forcément un
  bailleur qui a pu être archivé depuis). À préciser à l'implémentation.

---

## Prochaine étape

On attend votre étape 1 (§9 de `bailleur-response.md`) : fiches, mandats, `mandate` sur
les biens, contrat corrigé. Rien à construire côté front avant — c'est un sujet
financier, pas de simulation avec des données inventées en attendant.
