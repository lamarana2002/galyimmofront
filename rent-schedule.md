# Échéancier, paiements et résiliation

Comment un bail devient une suite de factures, comment un paiement s'y répartit, et ce
que devient l'argent à la résiliation.

Code : `src/Leasing/Domain/` (règles, sans base de données) et
`src/Leasing/Infrastructure/Persistence/` (tables).

## Une facture par échéance, toutes créées à la signature

À la signature, `CreateLeaseHandler` crée **toutes** les échéances du bail d'un coup,
une ligne `factures` par échéance (`type = 'rent'`). Il n'y a pas de job qui génère
l'échéance du mois : elles existent déjà.

| Bail | Échéances |
|---|---|
| Mensuel (non meublé) | une par mois, **le jour de l'entrée** : bail commencé le 15 mars → dues les 15 avril, 15 mai… |
| Meublé à la journée | **une seule** pour tout le séjour, due à l'arrivée |

- **Fin de mois.** Un bail commencé le 31 tombe le 30 avril, le 28 ou 29 février, puis
  revient au 31 en mars (`RentSchedule::monthDay`). Le jour de référence reste toujours
  celui de l'entrée.
- **Pas de prorata.** Chaque mois coûte le loyer entier.
- **Les charges mensuelles sont dans l'échéance.** Chaque échéance mensuelle vaut
  **loyer + charges** (`montant_total`), et `factures.montant_charges` en garde la part de
  charges : le loyer est le reste. Il n'y a pas de table de charges à part : elles sont
  dues, payées et relancées exactement comme le loyer. Voir « Charges mensuelles » plus bas.
- **La date de fin du bail** suit le même calcul (`LeaseDuration::endDate`) : 31 janvier
  + 1 mois = 28 février.
- **Renouvellement.** `RenewLeaseHandler` ajoute les échéances qui suivent la durée
  actuelle (`RentSchedule::dues($start, …, from: durée actuelle, to: nouvelle durée)`).
  Les échéances existantes ne sont pas touchées.
- **Une échéance à 0** (bail signé sans loyer) est créée directement `paid`.

Statuts d'une facture :

| Statut | Sens |
|---|---|
| `unpaid` | rien payé |
| `partial` | en partie payée |
| `paid` | soldée |
| `cancelled` | annulée à la résiliation : elle ne compte plus dans les montants dus |

Seules `unpaid` et `partial` sont dites **ouvertes**, c'est-à-dire encore payables.

## Charges mensuelles

Les charges sont un **forfait fixe** par mois (eau, gardiennage, entretien des parties
communes…), payé avec le loyer.

| Où | Quoi |
|---|---|
| `unite_locations.monthly_charges` | le forfait de l'unité, pré-rempli à la signature |
| `locations.charges` | les charges **convenues à la signature**, figées sur le bail. Le champ `charges` de `POST /locations` les fixe ; absent = celles de l'unité |
| `factures.montant_charges` | la part de charges de **cette** échéance (`montant_total` = loyer + charges) |

- **Figées à la signature**, comme le loyer : changer `monthly_charges` sur l'unité ne
  touche pas les baux en cours.
- **Renouvellement** : les mois ajoutés prennent le loyer **et les charges actuels** de
  l'unité. `locations.charges` garde la valeur de la signature ; chaque échéance porte
  son propre découpage, c'est lui qui fait foi.
- **Meublé à la journée** : jamais de charges (le prix du séjour est tout compris).
- **Montant du bail** (`locations.montant`) = (loyer + charges) × durée.
- **Baux et échéances d'avant les charges** : `charges = 0`, `montant_charges = 0`. Ils
  étaient facturés au loyer seul et le restent ; `leasing:build-schedules` n'en ajoute pas.
- Pourquoi pas de table de charges : tant que les charges sont un forfait, une table
  dupliquerait la facturation, les paiements et les rappels. Elle n'aurait de sens que
  pour des charges **variables** (compteurs, régularisation annuelle).

## Un paiement est réparti sur les échéances

Un paiement correspond à **un versement réel** : un passage au guichet, un virement. Il
n'est pas rattaché à une seule facture : `PaymentAllocation::allocate` le répartit sur les
échéances ouvertes, **de la plus ancienne à la plus récente**.

```
Loyer 500 000, versement de 1 200 000 :
  janvier  → 500 000 (soldé)
  février  → 500 000 (soldé)
  mars     → 200 000 (partiel, reste 300 000)
```

Une avance paie donc simplement les mois suivants, et le rappel ne part que pour le
premier mois réellement impayé.

**À la signature et au renouvellement, `montant_recu` est obligatoire** (≥ 0) : c'est
l'argent réellement reçu, réparti de la même façon. `0` = rien versé, toutes les
échéances restent impayées. Il n'y a **pas** de valeur par défaut côté API : avant, un
`montant_recu` absent valait « tout le bail payé d'avance », et le back-office, qui ne
l'envoyait pas, enregistrait chaque bail comme soldé. (Le domaine garde ce défaut,
`amountReceived ?? amount`, mais la validation HTTP ne le laisse plus passer.)

**Tables :**

| Table | Rôle |
|---|---|
| `payements` | le versement : montant, méthode, date, reçu |
| `payment_allocations` | la répartition : `payement_id`, `facture_id`, `montant` |
| `factures` | l'échéance, avec `montant_paye` recalculé |

### Pièges

- **`payements.facture_id` ne désigne que la première échéance réglée.** Il est gardé
  pour la compatibilité avec l'ancienne API. La vérité est dans `payment_allocations`.
  Pour les paiements d'une facture, utilise `Facture::payements()`, qui passe par la
  table de répartition, avec le montant affecté dans `pivot->montant`.
- **`factures.montant_paye` est calculé, jamais saisi.** `Facture::updateMontantPaye()`
  le recalcule depuis les répartitions des paiements **validés**, puis en déduit le statut.
  Une facture `cancelled` garde son statut.
- **Changer le statut d'un paiement recalcule ses factures** (`Payement::updated`). Un
  paiement qui passe de `validated` à autre chose libère donc ses échéances.
- **Payer plus que le reste dû est refusé** (`PaymentExceedsBalance`, réponse 422). Il n'y
  a pas d'avoir.
- **Les dates de période envoyées par le front sont ignorées** sur
  `POST /factures` et `POST /locations/{id}/payments`. Seul le montant compte : la
  répartition décide des mois réglés.
- **Payer une facture précise** (`POST /factures/{id}/payments`, `PayInvoiceHandler`)
  ne règle que cette facture, sans répartition sur les suivantes. **Les échéances se
  règlent dans l'ordre** : elle n'est acceptée que si toutes les échéances plus anciennes
  du bail sont soldées (`PaymentAllocation::assertOldestFirst`), sinon 422 `OlderDueUnpaid`
  (« L'échéance du 10/02/2026 n'est pas encore soldée : réglez d'abord les échéances les
  plus anciennes. »). Les échéances annulées ne bloquent pas. Pourquoi : un mois impayé ne
  doit pas disparaître derrière des mois récents payés ; le versement sur le bail suit
  déjà cet ordre.

## Résiliation

`TerminateLeaseHandler`, avec la règle dans `Termination::on()` :

1. L'unité redevient disponible, et le bail est supprimé en douceur (`deleted_at`).
2. **Le mois en cours reste dû en entier**, sans prorata.
3. **Les échéances qui n'ont pas encore commencé** (date après aujourd'hui) passent en
   `cancelled`.
4. **Ce qui a été payé sur ces échéances est remboursé.** Le locataire et le personnel de
   l'agence sont prévenus (`NotificationRefundScheduler`).

Le remboursement porte donc sur l'argent réellement versé d'avance, pas sur « mois
restants × loyer ». Un locataire qui n'a rien payé d'avance n'a rien à recevoir.

Un bail résilié reste visible par son agence et par le locataire dans l'app, avec ses
factures et ses quittances : voir [agency-scoping.md](agency-scoping.md#détails-qui-surprennent).

## Convertir des baux existants

Les baux créés avant l'échéancier avaient une seule grosse facture. La commande suivante
les convertit :

```bash
docker compose exec app php artisan leasing:build-schedules --dry-run   # voir sans écrire
docker compose exec app php artisan leasing:build-schedules
```

Elle crée les échéances, répartit les paiements existants, archive les anciennes
factures (suppression douce) et signale les baux trop payés, dont l'excédent reste non
affecté. Un bail qui a déjà des échéances est ignoré : on peut la relancer sans risque.
**Faire une sauvegarde de la base avant.**
