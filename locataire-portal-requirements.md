# Portail web locataire — demande du front

**Qui écrit ce document :** le front (comme [bailleur-requirements.md](bailleur-requirements.md),
[bulk-import-requirements.md](bulk-import-requirements.md), etc.). C'est une proposition à
discuter, pas une description de l'existant.

**D'où ça vient :** pour l'instant, héberger une app mobile (stores, signature, distribution)
coûte plus cher que l'agence ne peut se permettre, alors qu'un serveur web, si. Le locataire aura
donc, pour commencer, un **portail web** plutôt qu'une app mobile — les deux pourront coexister
plus tard si le budget le permet.

**Ce qu'on a déjà fait de notre côté** : tout le front du portail (connexion, accueil, logement,
contrats, paiements/quittances, documents, notifications, signalements, profil) est construit et
tourne sur des données statiques en attendant ce document. On s'est calqués le plus possible sur
[front-mobile.md](front-mobile.md), qui documente déjà presque tout ce dont on a besoin pour l'app
mobile — ce qui nous manque, c'est l'équivalent **accessible depuis un navigateur**.

---

## 1. La vraie question : comment ouvrir l'accès web ?

`front-mobile.md` documente déjà la quasi-totalité des données qu'il nous faut. Le point bloquant
n'est pas « quelles données », mais « comment un navigateur peut les obtenir ». Deux façons de
faire, à vous de trancher :

**Option A — ouvrir `/mobile/*` tel quel.** Si rien ne distingue aujourd'hui un appel web d'un
appel mobile (`device_name` est une simple chaîne, pas une preuve), alors il n'y a peut-être rien
à faire côté route : on peut appeler `/mobile/login` avec `device_name: "web"` et tout le reste
suit. Dans ce cas dites-le-nous simplement, et ce document s'arrête là pour les routes déjà
couvertes par `front-mobile.md`.

**Option B — un miroir `/locataire/*`.** Si `/mobile/*` est (ou doit rester) réservé à l'app
mobile — par ex. pour garder `device_token`/notifications push propres au vrai téléphone, ou parce
qu'une vérification explicite du client existe déjà ou est prévue — alors il faut un second
préfixe, sur le même modèle que `/bailleur/*` à côté du back-office :

| Compte | `droit` | Connexion |
|---|---|---|
| App mobile locataire | `locataire` | `POST /mobile/login` |
| 🆕 Portail web locataire | `locataire` | `POST /locataire/login` |

Même compte, même rôle, juste un second point d'entrée — comme le mobile et le web peuvent
coexister pour le même utilisateur (session par appareil, comme aujourd'hui).

**Notre préférence** : l'option qui vous demande le moins de travail. On a construit le front
contre un préfixe `/locataire/*` par défaut (par analogie avec `/bailleur/*`), mais c'est du pur
renommage d'URL côté front, pas un choix technique qui nous tient à cœur — si l'option A marche
tel quel, c'est encore plus simple pour tout le monde.

---

## 2. Les routes dont on a besoin

Toutes déjà décrites dans `front-mobile.md`. On ne redonne pas les formes de données (demande
un `<?> mobile` de votre côté, pas un `<?> web`), juste la liste de ce qui doit être accessible
par ce nouveau chemin — qu'il s'agisse de l'option A ou B ci-dessus.

| Besoin | Route mobile de référence | Notes |
|---|---|---|
| Connexion | `POST /mobile/login` (§2.1) | `device_name: "web"` suffit de notre côté |
| Déconnexion | `POST /mobile/logout` (§2.2) | |
| Mot de passe oublié (code) | `POST /mobile/forgot-password`, `POST /mobile/reset-password` (§2.3) | identique, le code arrive par email |
| Profil | `GET`/`PUT /mobile/profile` (§2.4) | identique, y compris la photo en `multipart/form-data` |
| Changer le mot de passe | `PUT /mobile/profile/password` (§2.4) | identique |
| Accueil | `GET /mobile/dashboard` (§3) | identique |
| Mon logement | `GET /mobile/unit` (§4.1) | identique |
| Mon adresse | `GET /mobile/address` (§4.2) | pas encore utilisée par le front, mais autant l'ouvrir en même temps |
| Mes contrats | `GET /mobile/contracts`, `GET /mobile/contracts/{id}` (§4.3) | identique |
| Paiements et quittances | `GET /mobile/contracts/{id}/payments` (§4.4) | identique ; `quittance_url` doit rester accessible au navigateur avec le jeton (voir §3) |
| Documents de l'immeuble | `GET /mobile/documents`, `GET /mobile/documents/{id}/download` (§5) | identique |
| Notifications | `GET /mobile/notifications`, `PUT .../{id}/read`, `PUT .../read-all` (§6) | identique |
| Signalements | `GET /mobile/tickets`, `GET /mobile/tickets/{id}`, `POST /mobile/tickets` (§7) | identique, y compris les photos |

**Pas besoin pour le web** : `PUT /mobile/profile/device-token` (§2.5) — pas de notifications push
dans un navigateur pour cette première version. Et §8 (messages à l'agence) reste hors périmètre,
comme indiqué dans `front-mobile.md` lui-même (« à revoir »).

---

## 3. Téléchargements authentifiés (contrat PDF, quittances, documents)

`front-mobile.md` (§5) est clair : ces fichiers ne doivent jamais s'ouvrir par une simple URL, il
faut le jeton dans l'en-tête `Authorization`. Sur mobile c'est facile (l'app contrôle toutes ses
requêtes) ; sur le web, un clic sur un lien classique ne peut pas poser cet en-tête.

Le front gère déjà ça pour le portail bailleur (même contrainte sur les relevés PDF) en
téléchargeant le fichier en `blob` via une requête authentifiée puis en l'ouvrant localement —
donc pas besoin de changer votre façon de servir ces fichiers, tant que `contrat_pdf` et
`quittance_url` restent des URLs qui acceptent `Authorization: Bearer <token>` comme aujourd'hui.

À confirmer simplement : ces deux URLs (contrat, quittance) fonctionnent-elles déjà de cette façon
pour un appel authentifié classique, ou sont-elles pensées uniquement pour un navigateur mobile
intégré (WebView) qui partagerait la session autrement ?

---

## 4. Ce qu'on ne demande pas (pour l'instant)

- **Pas de notifications push web** (voir §2) — l'utilisateur verra ses notifications en se
  connectant, comme pour `/bailleur/*` aujourd'hui.
- **Pas de paiement en ligne** : le locataire continue de payer l'agence directement,
  `platform-roadmap.md` (point 1) couvrira le mobile money séparément le jour venu.
- **Pas de changement de `front-mobile.md`** : ce document ne demande de changer aucune route ni
  aucune forme de donnée existante, seulement de les rendre accessibles par un second chemin.

## Questions ouvertes pour vous

1. Option A ou B (section 1) — et si A, y a-t-il vraiment aujourd'hui une vérification qui bloque
   un client non-mobile sur `/mobile/login`, ou peut-on déjà l'appeler tel quel ?
2. Les URLs de `contrat_pdf` et `quittance_url` acceptent-elles déjà une requête authentifiée
   classique (section 3), ou faut-il adapter quelque chose pour un navigateur de bureau ?
3. `front-mobile.md` §9 note que l'API n'expose pas encore, sur un contrat, sa date de fin, ses
   charges convenues ni sa caution (seul le logement les montre, avec les valeurs *actuelles*, pas
   forcément celles du bail signé). Pas bloquant pour démarrer, mais utile si ça peut être ajouté
   en même temps que le reste de ce chantier.
