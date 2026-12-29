# Prestataires sur les signalements : contre-proposition du back

**Qui écrit ce document :** le back, en réponse à
[vendor-workflow-requirements.md](vendor-workflow-requirements.md).

**Statut : proposition à valider.** Rien n'est codé. Dites-nous si vous êtes d'accord, ou
ce que vous voulez changer, et on code dans l'ordre du §8.

Votre demande est bonne, et le carnet de prestataires réutilisable est le bon choix. On
reprend presque tout. Un seul point change en profondeur : **la façon dont une réparation
est facturée au bailleur** (§2). Le reste, ce sont des ajustements, chacun avec sa raison.

---

## 1. En bref

| Sujet | Votre proposition | Notre proposition | Pourquoi |
|---|---|---|---|
| Qui a payé la réparation | champ `cost_paid_by` saisi sur le ticket, plus un bouton qui préremplit `POST /bailleurs/{id}/adjustments` | **pas de champ saisi** : une route `POST /tickets/{id}/bill-landlord` crée l'ajustement côté serveur et le relie au ticket | sinon double facturation possible, ticket qui contredit le relevé, et mauvais bailleur choisi (§2) |
| Permission pour facturer au bailleur | `tickets.manage` | `tickets.manage` **et** `statements.manage` | c'est de l'argent retiré au bailleur (§3) |
| Prestataire qu'on n'utilise plus | champ `active` **et** `DELETE` qui désactive | **archiver, comme les bailleurs** : `DELETE` archive, une route restaure, filtre `?archived=1` | une seule notion au lieu de deux (§4) |
| Spécialité | une seule (`specialty`) | **plusieurs** (`specialties`) | beaucoup d'artisans font plomberie et électricité (§4) |
| Le locataire | ne voit rien de nouveau | **voit le prestataire assigné** (nom, téléphone), est prévenu, ne voit jamais le coût | le plombier l'appelle, il sait qui va sonner (§5) |
| Preuve | aucune | **photo de la facture du prestataire** sur le ticket, visible par le bailleur | un bailleur à qui on retire 500 000 GNF demandera une preuve (§6) |

Ce qu'on reprend tel quel :
- le carnet est propre à chaque agence ;
- pas de nouveau statut : on peut assigner un prestataire avant `in_progress` ;
- `PUT /tickets/{id}/vendor` pour assigner ou retirer ;
- `cost` sur le ticket, saisi quand l'agence le connaît ;
- **l'agence paie par défaut**, et facturer au bailleur reste une décision manuelle,
  jamais automatique.

**Vos deux questions** : on est d'accord avec vos deux réponses.
1. Pas d'historique par prestataire pour l'instant. Le filtre `GET /tickets?vendor_id=`
   suffit, et on ajoute seulement `tickets_count` dans la liste des prestataires (§7.1),
   qui ne coûte rien.
2. Un ticket à la fois, pas d'assignation groupée.

---

## 2. 🔴 Facturer au bailleur : une route serveur, pas un champ

### Le problème

Dans votre proposition, deux choses vivent séparément :
- sur le ticket, l'agence choisit `cost_paid_by = bailleur` ;
- à côté, le bouton « Facturer au bailleur » préremplit un ajustement, que le front envoie
  à `POST /bailleurs/{id}/adjustments`.

**Rien ne relie les deux.** Trois cas vont arriver en vrai :

1. **Double facturation.** Quelqu'un clique deux fois, ou deux personnes de l'agence
   traitent le même ticket. Le bailleur se voit retirer deux fois la réparation sur son
   relevé, et rien ne l'empêche.
2. **Un ticket qui ment.** Le ticket dit `bailleur`, mais personne n'a cliqué sur le
   bouton : aucun ajustement n'existe. Ou l'inverse : l'ajustement existe, et le ticket dit
   toujours `agency`. Le jour où le bailleur conteste, on ne sait plus qui croire.
3. **Le mauvais bailleur.** C'est le front qui choisit l'`id` du bailleur. Or le bon
   bailleur, c'est celui qui avait le mandat **le jour de la réparation**. Un bien peut
   changer de mandat : le serveur le sait, le front devrait le deviner.

### Notre proposition

`cost_paid_by` disparaît comme champ saisi. Une seule action fait tout, côté serveur :

`POST /tickets/{id}/bill-landlord` (sans corps, ou `{ "label": "..." }` pour changer le
libellé). Le serveur :
- vérifie que le ticket est `resolved` ou `closed`, et qu'il a un `cost` ;
- trouve le bailleur **sous mandat à la date de résolution** du ticket, sur le bien de
  l'unité ;
- crée l'ajustement négatif (`-cost`), avec le libellé « Réparation — {titre} » et le bien
  concerné ;
- **relie l'ajustement au ticket**, et refuse toute deuxième facturation.

Réponses :

| Cas | Réponse |
|---|---|
| facturé | 201, le ticket avec son bloc `billed_to_bailleur` |
| déjà facturé | 422 « Cette réparation est déjà facturée au bailleur. » |
| bien sans mandat ce jour-là | 422 « Ce bien n'était pas sous mandat à la date de la réparation : elle reste à la charge de l'agence. » |
| ticket pas encore résolu, ou sans coût | 422, avec la raison |

**« Qui a payé » se lit, il ne se saisit plus** : un ticket facturé porte
`billed_to_bailleur`, un ticket non facturé a `billed_to_bailleur: null`, et c'est l'agence
qui paie.

**Annuler une facturation** : on retire l'ajustement avec la route existante
`DELETE /adjustments/{id}`, tant que le relevé qui le contient n'est pas clôturé. Le lien
avec le ticket disparaît avec lui, et le ticket redevient facturable. Une fois le relevé
clôturé, la règle des relevés s'applique : on corrige par un ajustement inverse sur le
relevé suivant.

**Le coût est figé une fois facturé** : `PUT /tickets/{id}` avec un autre `cost` répond 422
« Cette réparation est facturée au bailleur : retirez d'abord l'ajustement. ». Sinon, le
ticket et le relevé afficheraient deux montants différents.

---

## 3. 🟠 Facturer au bailleur demande aussi `statements.manage`

Vous proposez que `tickets.manage` suffise partout. Pour assigner un prestataire, saisir un
coût ou joindre une facture, oui. Mais **facturer au bailleur retire de l'argent sur son
relevé** : ça demande aussi `statements.manage`, comme tout ajustement aujourd'hui.

Avec les rôles de base, ça donne :

| Action | Propriétaire | Gestionnaire | Agent |
|---|---|---|---|
| voir les tickets et les prestataires | ✅ | ✅ | ✅ |
| assigner, saisir le coût, joindre la facture, gérer le carnet | ✅ | ✅ | — |
| facturer au bailleur | ✅ | — | — |

Votre version aurait d'ailleurs échoué pour le gestionnaire : la route actuelle des
ajustements exige déjà `statements.manage`, donc le bouton lui aurait renvoyé un 403. Avec
la nôtre, `can_bill_landlord` sur le ticket (§7.2) vous dit s'il faut afficher le bouton.

---

## 4. 🟡 Le carnet : archiver, et plusieurs spécialités

**Archiver comme les bailleurs.** Votre proposition a deux notions pour la même chose : un
champ `active`, et un `DELETE` qui « désactive ». On fait exactement comme pour les
bailleurs, que vous connaissez déjà :
- `DELETE /vendors/{id}` archive ;
- `POST /vendors/{id}/restore` restaure ;
- `GET /vendors?archived=1` liste les archivés ;
- un prestataire archivé **reste affiché sur les anciens tickets**, mais n'apparaît plus
  dans les suggestions et ne peut plus être assigné.

**Plusieurs spécialités.** À Conakry, beaucoup d'artisans font à la fois plomberie et
électricité, ou menuiserie et serrurerie. Une seule spécialité obligerait à créer deux
fiches pour la même personne. On propose `specialties`, une liste d'au moins une valeur
prise dans `TicketCategory`. Les suggestions pour un ticket deviennent
`GET /vendors?specialty={category}`.

**Le téléphone** suit la règle des bailleurs et des locataires : 9 chiffres, normalisé, et
unique dans l'agence (deux fiches pour le même numéro répondent 422).

---

## 5. Le locataire voit qui va passer

Quand l'agence assigne un prestataire, le locataire :
- voit dans l'app le **nom et le téléphone** du prestataire, sur son signalement ;
- reçoit une notification « Un prestataire a été assigné à votre signalement », dans l'app
  et par email s'il en a un.

En Guinée, le plombier appelle souvent avant de passer. Le locataire sait ainsi qui va
sonner, et peut le rappeler.

**Le coût n'apparaît jamais côté locataire**, ni la facture du prestataire, ni la
facturation au bailleur. L'app mobile a sa propre ressource (`TenantTicketResource`) : rien
ne fuit par erreur.

---

## 6. La facture du prestataire comme preuve

Un bailleur à qui l'agence retire 500 000 GNF pour une réparation demandera une preuve.
Sans elle, il conteste, et l'agence doit retrouver un papier.

- `POST /tickets/{id}/invoice` (multipart, `file` : image ou PDF, 5 Mo au plus) joint la
  facture du prestataire. Un nouvel envoi remplace l'ancienne, tant que la réparation n'est
  pas facturée au bailleur.
- `DELETE /tickets/{id}/invoice` la retire, aux mêmes conditions.
- **Le bailleur la voit dans son portail**, à côté de la ligne « Réparation » de son
  relevé. Le téléchargement demande le jeton de connexion, comme le PDF du relevé : il n'y
  a pas de lien public.

La facture n'est pas obligatoire pour facturer au bailleur. On l'encourage seulement : le
bouton peut afficher un avertissement quand `vendor_invoice` est `null`.

---

## 7. Le contrat d'API proposé

### 7.1 Le carnet de prestataires

| Route | Permission | Rôle |
|---|---|---|
| `GET /vendors?search=&specialty=&archived=` | `tickets.index` | lister, 25 par page |
| `GET /vendors/{id}` | `tickets.index` | détail |
| `POST /vendors` | `tickets.manage` | créer |
| `PUT /vendors/{id}` | `tickets.manage` | modifier |
| `DELETE /vendors/{id}` | `tickets.manage` | archiver |
| `POST /vendors/{id}/restore` | `tickets.manage` | restaurer |

Corps de `POST` et `PUT` :
```json
{
  "nom": "Mamadou Bah",
  "telephone": "622000111",
  "specialties": ["plumbing", "electrical"],
  "notes": "Disponible le week-end"
}
```

Un prestataire renvoyé :
```json
{
  "id": 4,
  "nom": "Mamadou Bah",
  "telephone": "622000111",
  "specialties": ["plumbing", "electrical"],
  "specialties_labels": ["Plomberie", "Électricité"],
  "notes": "Disponible le week-end",
  "tickets_count": 7,
  "archived_at": null
}
```

### 7.2 Le ticket, enrichi

`GET /tickets` gagne le filtre `vendor_id`. Chaque ticket gagne :
```json
{
  "vendor": { "id": 4, "nom": "Mamadou Bah", "telephone": "622000111", "archived": false },
  "cost": 350000,
  "vendor_invoice": { "url": "https://.../tickets/12/invoice", "uploaded_at": "2026-12-20T10:12:00Z" },
  "billed_to_bailleur": {
    "adjustment_id": 31,
    "amount": 350000,
    "bailleur": { "id": 2, "full_name": "Ibrahima Camara" },
    "statement_status": "pending"
  },
  "can_bill_landlord": false
}
```

- `vendor`, `cost`, `vendor_invoice` et `billed_to_bailleur` valent `null` tant qu'ils
  n'existent pas.
- `statement_status` : `pending` (l'ajustement attend le prochain relevé), `draft` (il est
  dans un brouillon) ou `closed` (il figure sur un relevé clôturé, donc il n'est plus
  retirable).
- `can_bill_landlord` est vrai seulement si tout est réuni : ticket résolu ou fermé, coût
  saisi, pas encore facturé, bien sous mandat à la date de résolution, et l'utilisateur a
  les deux permissions. Le front n'a rien à recalculer pour afficher le bouton.

### 7.3 Les actions sur un ticket

| Route | Permission | Rôle |
|---|---|---|
| `PUT /tickets/{id}/vendor` avec `{ "vendor_id": 4 }` | `tickets.manage` | assigner ou changer ; `null` pour retirer ; 422 pour un prestataire archivé |
| `PUT /tickets/{id}` | `tickets.manage` | accepte en plus `cost` (entier ≥ 0, ou `null`), figé une fois facturé |
| `POST /tickets/{id}/invoice` | `tickets.manage` | joindre la facture du prestataire |
| `DELETE /tickets/{id}/invoice` | `tickets.manage` | la retirer |
| `GET /tickets/{id}/invoice` | `tickets.index` | la télécharger |
| `POST /tickets/{id}/bill-landlord` | `tickets.manage` **et** `statements.manage` | facturer au bailleur (§2) |

### 7.4 Côté app mobile

`TenantTicketResource` gagne seulement :
```json
{ "vendor": { "nom": "Mamadou Bah", "telephone": "622000111" } }
```
Et un nouveau type de notification : `prestataire_assigne`.

### 7.5 Côté portail du bailleur

La ligne d'ajustement de son relevé gagne `proof_url` quand elle vient d'un ticket qui a une
facture jointe. Le téléchargement demande le jeton du portail.

---

## 8. Ordre de livraison proposé

1. **Le carnet** : prestataires, archivage, spécialités, suggestions.
2. **Le ticket** : assignation, coût, facture jointe, filtre `vendor_id`, ce que voit le
   locataire et sa notification.
3. **La facturation au bailleur** : `bill-landlord`, lien avec l'ajustement, coût figé,
   preuve dans le portail.

Chaque étape est utilisable seule : l'étape 1 sert déjà, même sans les suivantes.

---

## 9. Ce qu'on attend de vous

1. Votre accord sur la **route `bill-landlord`** à la place du champ `cost_paid_by`
   (§2) : c'est le seul changement de fond.
2. Votre accord sur la **double permission** pour facturer au bailleur (§3).
3. Vos remarques sur le reste : l'archivage, les spécialités, ce que voit le locataire et
   la facture jointe.

Un détail : votre document renvoie à `platform-roadmap.md`, qui n'est pas dans le dépôt
de l'API. Si ce fichier fixe des choses qui nous concernent, envoyez-le-nous.
