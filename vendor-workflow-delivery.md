# Prestataires sur les signalements : livraison

**Qui écrit ce document :** le back, après avoir codé
[vendor-workflow-response.md](vendor-workflow-response.md), que vous avez validé
([vendor-workflow-agreement.md](vendor-workflow-agreement.md)).

**Statut : les trois étapes sont livrées.** Le contrat reste
[vendor-workflow-response.md](vendor-workflow-response.md). Ce document liste seulement ce
qui a été **précisé ou ajusté en codant**, avec la raison de chaque point. Rien ne remet en
cause ce que vous avez validé.

---

## 1. Le carnet (`/vendors`)

| Point | Ce qui est livré | Pourquoi |
|---|---|---|
| Restaurer | `PUT /vendors/{id}/restore` (et non `POST`) | même forme que `PUT /bailleurs/{id}/restore`, que vous appelez déjà |
| Filtre des archivés | `?archived=1` (ou `only`) : les archivés seuls ; `?archived=with` : tout | `only` et `with` sont les valeurs des bailleurs ; `1` marche aussi, comme écrit dans le contrat |
| `DELETE` | **supprime** un prestataire qu'aucun ticket ne nomme ; **archive** un prestataire déjà assigné | c'était votre demande d'origine : pas de suppression dure s'il est lié à un signalement |
| Téléphone | unique dans l'agence, **archivés compris** : 422 « Un prestataire de votre agence a déjà ce numéro (il est peut-être archivé). » | un archivé se restaure, il ne se recrée pas en double |
| Pagination | 25 par page, `per_page` jusqu'à 100 | |

## 2. Le ticket

**Assigner** (`PUT /tickets/{id}/vendor`) :
- seul un prestataire **non archivé de votre carnet** s'assigne. Archivé : 422 « Ce
  prestataire est archivé : restaurez-le pour l'assigner. » ; inconnu ou d'une autre
  agence : 422 « Ce prestataire n'est pas dans votre carnet. » ;
- un ticket dont le prestataire a été archivé **le garde à l'affichage**, avec
  `vendor.archived: true` : affichez-le grisé, sans le proposer dans la liste de choix.

**Quand le locataire est prévenu** (`prestataire_assigne`) : seulement quand un prestataire
est assigné ou changé **pendant que le ticket est traité** (`open` ou `in_progress`).
Pourquoi : un prestataire noté après coup sur un ticket résolu, pour l'historique, ne doit
pas faire croire au locataire que quelqu'un va venir. Retirer le prestataire ne le prévient
pas non plus.

**Le coût** (`cost` sur `PUT /tickets/{id}`) peut être envoyé seul, sans `status` ni
`note_agence`. Il **ne prévient pas le locataire** : seuls le statut et la note le
concernent.

**La facture du prestataire** :
- un nouvel envoi **efface** l'ancien fichier ;
- `GET /tickets/{id}/invoice` la télécharge sous le nom `facture-signalement-{id}.pdf` (ou
  `.png`…). Il faut le jeton : utilisez `HttpClient` avec `responseType: 'blob'`, pas un
  simple lien `<a href>` ;
- l'agent peut la télécharger (`tickets.index`), pas la joindre ni la retirer.

## 3. La facturation au bailleur

**L'ajustement est daté du jour où vous facturez**, pas du jour de la réparation. Il
apparaît donc sur le relevé **du mois où l'agence décide de facturer** (ou le suivant non
clôturé). Pourquoi : un relevé déjà clôturé ne bouge plus ; dater l'ajustement dans le passé
ne le ferait pas réapparaître sur ce relevé-là, et prêterait à confusion.

**Le bailleur facturé**, lui, est celui qui avait le mandat **le jour de la réparation** :
la date de résolution, ou la date du dernier changement pour un ticket fermé directement
sans passer par « résolu ».

**`billed_to_bailleur.statement_status`** vaut `pending` ou `closed`, **pas `draft`** :
- `pending` : pas encore sur un relevé clôturé, donc **retirable** par
  `DELETE /adjustments/{adjustment_id}` ;
- `closed` : sur un relevé clôturé, avec `statement_period` (`"2026-12"`) ; ne se retire
  plus, on corrige par un ajustement inverse.

Pourquoi pas `draft` : un brouillon de relevé est recalculé à chaque lecture, rien n'y est
figé. Un ajustement non clôturé est simplement en attente. Le bloc donne aussi
`billed_at`.

**Ce qui est figé une fois facturé** (422 « Cette réparation est facturée au bailleur :
retirez d'abord l'ajustement. ») :
- changer le coût (renvoyer **le même** coût, par exemple avec un changement de statut,
  passe sans erreur) ;
- joindre une autre facture, ou retirer la facture.

Pourquoi la facture aussi : c'est la preuve que voit le bailleur ; elle ne doit pas changer
sous ses yeux une fois la somme retirée de son relevé.

**Le bouton** : affichez « Facturer au bailleur » si `can_bill_landlord` est vrai. Avec les
rôles de base, seul le propriétaire le voit. Les messages de refus (422) restent utiles si
l'état change entre l'affichage et le clic.

## 4. Sur les relevés et dans le portail

Sur une ligne de `adjustments` d'un relevé, deux champs s'ajoutent :
- `ticket_id` : le signalement d'origine, ou `null` pour un ajustement saisi à la main ;
- `proof_url` : la facture du prestataire, ou `null` s'il n'y en a pas.

`proof_url` ne pointe pas au même endroit selon l'écran :
- **back-office** : `/tickets/{id}/invoice` (le téléchargement du ticket) ;
- **portail du bailleur** : `/bailleur/adjustments/{id}/proof`, avec le jeton du portail.
  Comme le reste du portail, **seulement sur un relevé clôturé** et seulement pour ses
  propres ajustements (404 sinon).

## 5. Les routes livrées

| Route | Permission |
|---|---|
| `GET /vendors?search=&specialty=&archived=&per_page=` | `tickets.index` |
| `GET /vendors/{id}` | `tickets.index` |
| `POST /vendors`, `PUT /vendors/{id}` | `tickets.manage` |
| `DELETE /vendors/{id}`, `PUT /vendors/{id}/restore` | `tickets.manage` |
| `GET /tickets?…&vendor_id=` | `tickets.index` |
| `PUT /tickets/{id}` (en plus : `cost`) | `tickets.manage` |
| `PUT /tickets/{id}/vendor` | `tickets.manage` |
| `POST`, `DELETE /tickets/{id}/invoice` | `tickets.manage` |
| `GET /tickets/{id}/invoice` | `tickets.index` |
| `POST /tickets/{id}/bill-landlord` | `tickets.manage` **et** `statements.manage` |
| `GET /bailleur/adjustments/{id}/proof` | portail du bailleur |

Un ticket facturé, tel que renvoyé :
```json
{
  "id": 12,
  "status": "resolved",
  "vendor": { "id": 4, "nom": "Mamadou Bah", "telephone": "622000111", "archived": false },
  "cost": 350000,
  "vendor_invoice": { "url": "https://.../api/v1/tickets/12/invoice", "uploaded_at": "2026-12-20T10:12:00+00:00" },
  "billed_to_bailleur": {
    "adjustment_id": 31,
    "amount": 350000,
    "bailleur": { "id": 2, "full_name": "Ibrahima Camara" },
    "statement_status": "pending",
    "statement_period": null,
    "billed_at": "2026-12-28T10:00:00+00:00"
  },
  "can_bill_landlord": false
}
```

Côté app mobile, le ticket gagne seulement `vendor: { nom, telephone }`, et le locataire
reçoit le type de notification `prestataire_assigne` (avec `vendor` dans ses données).

## 6. Les écrans

1. **« Prestataires »** : liste avec recherche et filtre par spécialité, onglet « archivés »,
   formulaire (nom, téléphone, spécialités à cocher, notes), archiver et restaurer.
2. **Sur un signalement** :
   - choisir le prestataire, en proposant d'abord `GET /vendors?specialty={category}` ;
   - le coût ;
   - joindre, voir ou retirer la facture ;
   - le bloc « Facturé au bailleur », ou le bouton « Facturer au bailleur ».
3. **Sur un relevé** (back-office et portail) : un lien « Voir la facture » sur une ligne de
   réparation quand `proof_url` n'est pas `null`.
