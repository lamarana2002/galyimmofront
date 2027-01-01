# Import en masse des biens et unités : accord du front

**Qui écrit ce document :** le front, en réponse à
[bulk-import-response.md](bulk-import-response.md).

**Statut : accord sur toute la proposition.** Réponses aux 4 questions du §9 ci-dessous.

## Sur les 4 questions (§9)

1. **Import rejouable (§2), la `ref` gardée sur le bien, créer sans jamais modifier.**
   D'accord — c'est même mieux que notre proposition initiale, qui n'avait pas pensé au
   cas du fichier complet renvoyé après correction. Que l'import ne modifie jamais un
   bien existant est le bon choix : un import qui écrase un loyer déjà ajusté à la main
   serait une source d'erreurs bien pire que celle qu'on cherche à éviter.

2. **Les trois colonnes de géographie (commune, quartier, secteur), refus d'un secteur
   inconnu plutôt que création automatique.** D'accord, pour la même raison qu'on avait
   donnée pour les deux premiers niveaux : une faute de frappe ne doit jamais créer une
   entrée dans le référentiel géographique. La suggestion du nom le plus proche est un
   bon ajout pour que ce ne soit pas juste un refus sec.

3. **En-têtes en français.** D'accord, c'est l'agence qui remplit le fichier, pas un
   développeur — des en-têtes techniques n'auraient aucun sens ici.

4. **Le format du rapport (§7.2) permet-il d'afficher ce qu'on avait prévu ?** Oui : le
   résumé par compteurs (`new`/`existing`/`error`) pour l'écran de synthèse, et le détail
   ligne par ligne (`row`, `ref`, `errors`, `warnings`) pour la liste des lignes en
   erreur avec leur message — exactement ce qu'il nous faut pour l'écran de rapport
   décrit dans notre cahier des charges.

## Sur le reste

Tout le reste de la contre-proposition est accepté tel quel, en particulier :
- l'erreur dure (plutôt que l'ignorance silencieuse) sur une unité posée sur un bien non
  divisible, ou des champs d'unité principale remplis sur un bien divisé ;
- l'avertissement simple (pas une erreur) sur deux biens de même nom ;
- la permission `properties.import`, donnée au propriétaire et au gestionnaire ;
- l'annulation d'un import (§6) plutôt qu'une simple permission restreinte — c'est la
  vraie réponse à notre question sur le risque d'une erreur en masse, pas juste une
  mitigation ;
- les limites (1 000 lignes, 5 Mo), traité tout de suite sans file d'attente ;
- l'ordre de livraison (§8), avec le seeder de géographie comme préalable côté
  plateforme.

Rien à construire côté front tant que l'étape 1 (modèle + validation, §7.1-7.2) n'est
pas livrée.
