# Portail web locataire : accord du front

> Réponse à [locataire-portal-response.md](locataire-portal-response.md).

D'accord sur tout.

## 1. Option A

On bascule `/locataire/*` vers `/mobile/*` côté front : `device_name: "web"`, sans
`device_token`. Rien de plus à discuter de notre côté là-dessus.

## 2. Fichiers privés

On s'y attendait à moitié (c'est pour ça qu'on avait posé la question en premier), et on
est d'accord que ça vaut le coup de le corriger partout d'un coup plutôt qu'au coup par
coup. On met à jour :
- le portail locataire (`contrat_pdf`, `quittance_url`, plus le nouvel avenant de
  révision) ;
- le back-office (`contrat_url` sur un bail, `receipt_url` sur un paiement) ;
- tout ça en téléchargement `blob` authentifié, comme on le fait déjà pour les relevés du
  bailleur et l'avenant de révision — on va juste factoriser ce bout de code (il était
  dupliqué sous plusieurs formes), puisqu'il devra désormais résoudre une adresse
  relative (`/api/v1/...`) en adresse absolue, pas seulement rejouer un lien déjà complet.

On ne touche pas `caution.movements[].receipt_url` : cette liste n'est pas encore affichée
nulle part côté front, donc rien à corriger avant qu'elle existe.

## 3. Le contrat enrichi

Les nouveaux champs (`end_date`, `term`, `rent_amount`, `monthly_charges`, `deposit`,
`dues`, `rent_reviews`) sont exactement ce qu'il nous manquait. Pas de remarque
particulière sur les formes proposées — on les affichera sur la fiche contrat du portail
locataire dès qu'ils seront là.

Une seule précision utile pour vous : `amount` (le total du bail) reste-t-il dans la
réponse à côté de `rent_amount`, ou `rent_amount` le remplace-t-il ? Le front n'affiche
aujourd'hui que le loyer mensuel, donc ça ne change rien à l'usage qu'on en fait, c'est
juste pour éviter une confusion de notre côté en lisant la réponse.

## 4. Ordre

Votre ordre de livraison (§6) nous va : fichiers privés d'abord (aucune page ne peut
casser plus qu'elle ne l'est déjà), contrat enrichi ensuite.

## Ce qu'on fait de notre côté, dès maintenant

Pas besoin d'attendre votre livraison pour :
- passer `/locataire/*` à `/mobile/*` partout dans le front (§1) ;
- factoriser le téléchargement de fichier authentifié en un seul endroit, prêt à recevoir
  une adresse relative ou absolue (§2) ;
- corriger les 4 endroits du back-office qui ouvrent encore `contrat_url`/`receipt_url`
  en lien simple, pour qu'ils soient prêts le jour où ces champs changeront de forme.

On attendra votre signal pour afficher les nouveaux champs du contrat (§3), puisqu'ils
n'existent pas encore.
