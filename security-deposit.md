# Caution (dépôt de garantie)

La caution n'est **pas du loyer** : c'est de l'argent que l'agence garde pendant le bail
et règle à la fin. Elle est donc tenue **à part de l'échéancier** : un versement de
loyer ne règle jamais la caution, et la caution ne compte jamais comme loyer (sauf quand
l'agence l'impute sur des loyers impayés à la résiliation).

## Où elle est stockée

| Où | Quoi |
|---|---|
| `locations.caution` | le montant **convenu à la signature**, figé sur le bail (le `security_deposit` de l'unité peut changer ensuite ; il ne sert qu'à pré-remplir le formulaire) |
| `deposit_movements` | le **registre** de l'argent : une ligne par mouvement |

Types de mouvement (`DepositMovementType`) :

| `type` | Sens |
|---|---|
| `received` | versé par le locataire (à la signature ou plus tard) |
| `returned` | rendu au locataire |
| `withheld` | gardé par l'agence, **avec un motif** (`reason`) |
| `applied_to_rent` | imputé sur des loyers dus à la résiliation ; `payement_id` pointe le paiement de loyer créé |

**Aucun total n'est stocké** : reçu, rendu, retenu, détenu et reste à verser sont
toujours additionnés depuis les mouvements (`Domain\Deposit`, et
`Location::depositSummary()` pour l'API). Un total stocké finirait par diverger.

**Pourquoi pas dans `payements`** : tout le code du loyer lit cette table (répartition sur
les échéances, `montant_paye`, `financial_summary`, remboursements, numérotation des
quittances). Y mettre la caution obligerait à la filtrer partout, et le premier oubli
mélangerait caution et loyer.

## Le cycle

1. **Signature** (`POST /locations`) : `caution` (convenue, `0` = pas de caution) et
   `caution_recue` (versée maintenant, `0` permis) sont **obligatoires**. Recevoir plus
   que convenu est refusé (422).
2. **Versements suivants** (`POST /locations/{id}/deposit`, permission
   `paiements.create`) : `amount`, `method`, `paid_at`. Jamais plus que le reste à
   verser.
3. **Résiliation** (`DELETE /locations/{id}/terminate`) : **obligatoire** dès que
   l'agence détient de la caution. Le corps dit ce qu'elle devient :
   `caution_rendue`, `retenue` + `motif_retenue`, `imputation_loyers`. **Les trois
   ensemble doivent faire exactement la caution détenue** (`DepositSettlement`), sinon
   422 avec le montant détenu, et rien n'est modifié. Ainsi aucune caution n'est
   oubliée.
   - `imputation_loyers` ne peut pas dépasser ce qui reste dû une fois les échéances
     futures annulées (le mois en cours, les impayés). Il crée un **vrai paiement de
     loyer** (méthode `caution`), réparti sur les plus anciennes échéances, avec sa
     quittance `QUI-…`.
   - Une retenue exige un motif.
   - Le bail est clôturé **en dernier** : le paiement et les reçus ont encore besoin de lui.

Le renouvellement ne touche pas à la caution.

## Les documents

| Document | Numéro | Quand |
|---|---|---|
| Reçu de caution | `CAU-2026-00001` | chaque versement (`received`) |
| Restitution de caution | `RES-2026-00001` | la résiliation : **un seul** document pour tous les mouvements du règlement (ils partagent le numéro) |

Fichiers dans `storage/app/public/images/receipts` (comme les quittances), générés par
`Infrastructure/Pdf/DompdfDepositDocumentGenerator` (vues `pdfs.deposit_receipt` et
`pdfs.deposit_statement`). Numéros uniques sur **toutes les agences** (comptés sans le
filtre par agence), avec la même petite fenêtre de collision que les quittances (voir
[receipts.md](receipts.md)). Ces documents **ne sont pas envoyés** au locataire : l'agence
les imprime ou les télécharge (`receipt_url`) pour les lui remettre.

## Dans l'API

Chaque bail renvoie `caution` :

```json
{
  "amount": 2000000, "received": 1500000, "outstanding": 500000, "held": 1500000,
  "returned": 0, "withheld": 0, "applied_to_rent": 0, "status": "pending",
  "movements": [ { "id": 1, "type": "received", "amount": 1500000, "date": "2026-06-01",
                   "method": "cash", "reason": null, "receipt_number": "CAU-2026-00001",
                   "receipt_url": "…" } ]
}
```

`status` : `none` (pas de caution), `pending` (pas entièrement versée), `held` (l'agence
la détient), `settled` (réglée à la résiliation).

## Baux existants

La migration a mis `caution = 0` aux baux existants : on ne sait pas ce qui avait été
convenu ni versé. Une agence qui détient une caution pour un ancien bail ne pourra pas la
régler par la résiliation tant qu'elle n'est pas saisie.

## Tester

`tests/Unit/Leasing/DepositTest.php` et `TerminateLeaseHandlerTest.php` (règles, sans
base), `tests/Feature/Leasing/SecurityDepositTest.php` (API, PDF, numéros).
