# Portail web locataire : réponse du back

> **Réponse à [locataire-portal-requirements.md](locataire-portal-requirements.md).** Rien
> n'est codé. La partie 3 (les fichiers) est une correction de sécurité : nous la ferons
> de toute façon, et elle touche aussi le back-office et l'app mobile.

## 1. En bref

| Votre question | Notre réponse |
|---|---|
| Option A ou B ? | **Option A** : appelez `/mobile/*` tel quel, avec `device_name: "web"` |
| Les liens du contrat et des quittances acceptent-ils le jeton ? | **Non, et c'est un problème** : ce sont des fichiers publics, qui s'ouvrent **sans** jeton. Nous les protégeons (§3) |
| Date de fin, charges, caution sur le contrat ? | **Oui**, et on ajoute la **liste des échéances** (§4) |

---

## 2. Option A : `/mobile/*` sert aussi le navigateur

**Rien ne bloque un navigateur aujourd'hui.** `POST /mobile/login` ne vérifie que
l'identifiant, le mot de passe et le rôle `locataire`. `device_name` sert seulement à
nommer la session. CORS accepte déjà toutes les origines.

**Pourquoi pas un miroir `/locataire/*`** : ce seraient deux jeux de routes à garder
identiques, pour les mêmes données et le même compte. Le seul écart du web, l'absence de
notifications push, est déjà couvert : `device_token` est facultatif au login, et vous
n'appelez pas `PUT /mobile/profile/device-token`.

**Ce que ça veut dire pour vous :**
- remplacez votre préfixe `/locataire/*` par `/mobile/*` ;
- `POST /mobile/login` avec `device_name: "web"`, sans `device_token` ;
- les routes de votre tableau §2 existent toutes, avec les formes de
  [front-mobile.md](front-mobile.md). **Sauf les téléchargements**, qui changent (§3).

Le préfixe garde son nom `/mobile` pour ne pas casser l'app mobile ;
[front-mobile.md](front-mobile.md) précisera qu'il sert **l'espace locataire**, sur mobile
comme sur le web. Une session ouverte sur le web et une autre sur le téléphone coexistent,
comme aujourd'hui.

---

## 3. 🔴 Les contrats et les quittances deviennent privés

### 3.1 Le problème

Vous supposiez que `contrat_pdf` et `quittance_url` demandaient le jeton. **Ce n'est pas le
cas** :
- ce sont des liens vers des **fichiers publics**
  (`/storage/images/location/contrat_107_1798285395.pdf`) : un contrat s'ouvre **sans
  aucun jeton**, nous l'avons testé ;
- **les noms se devinent** : le type de document, le numéro du bail ou du paiement, puis
  l'heure de création. En essayant les numéros un par un, on finit par tomber dessus ;
- un contrat contient le nom du locataire, son adresse, son loyer et le nom du bailleur.

Le back-office utilise les mêmes liens (`contrat_url`, `receipt_url`, y compris pour les
reçus de caution). Les documents de l'immeuble, les relevés des bailleurs et les avenants
de révision sont, eux, déjà protégés.

### 3.2 La correction

Les fichiers passent sur un espace privé, **fichiers existants compris**, et se
téléchargent par des routes qui demandent le jeton et vérifient que le document
appartient à celui qui le demande.

**Les champs gardent leur nom.** Seule l'adresse qu'ils contiennent change : elle pointe
vers une de ces routes.

| Champ | Où | Nouvelle adresse |
|---|---|---|
| `contrat_pdf` | espace locataire, contrat | `/mobile/contracts/{id}/document` |
| `quittance_url` | espace locataire, paiement | `/mobile/payments/{id}/receipt` |
| `contrat_url` | back-office, bail | `/locations/{id}/contract` |
| `receipt_url` | back-office, paiement | `/payments/{id}/receipt` |
| `caution.movements[].receipt_url` | back-office, bail | `/deposit-movements/{id}/receipt` |

- **Espace locataire** : seulement les documents **de ses propres baux**. Un autre
  document répond 404, jamais 403, pour ne pas confirmer qu'il existe.
- **Back-office** : les documents des baux **de l'agence**, pour qui peut voir le bail.
- Un fichier introuvable répond 404 `Document introuvable.`

**Pour vous** : téléchargez ces fichiers en `blob`, avec l'en-tête
`Authorization: Bearer <token>`, comme vous le faites déjà pour les relevés du bailleur.
**Ne les ouvrez plus comme un simple lien**, ni dans le portail ni dans le back-office :
vous recevriez un 401. La réponse porte un nom de fichier lisible
(`Content-Disposition`), que vous pouvez reprendre pour l'enregistrement.

**Les emails ne changent pas** : la quittance et le contrat restent joints au message.

### 3.3 En plus : l'avenant de révision

Aujourd'hui, le locataire ne reçoit l'avenant d'une révision de loyer que par email. Il
devient téléchargeable dans son espace : `GET /mobile/rent-reviews/{id}/amendment`, avec le
même fonctionnement. La liste de ses révisions apparaît sur le contrat (§4).

---

## 4. Le contrat vu par le locataire

`GET /mobile/contracts/{id}` gagne ces champs. Aucun champ existant n'est retiré.

```json
{
  "id": 107,
  "start_date": "2026-03-01",
  "end_date": "2027-02-28",
  "term": "running",
  "rent_amount": 2500000,
  "monthly_charges": 150000,
  "deposit": { "paid": 5000000, "refunded": 0, "held": 5000000 },
  "dues": [
    {
      "id": 812,
      "period_start": "2026-12-01",
      "period_end": "2026-12-31",
      "due_date": "2026-12-01",
      "amount": 2650000,
      "paid_amount": 2650000,
      "balance_due": 0,
      "status": "paid",
      "late_fee": null
    }
  ],
  "rent_reviews": [
    { "id": 3, "effective_date": "2027-03-01", "old_rent": 2500000, "new_rent": 2750000, "amendment_url": "/api/v1/mobile/rent-reviews/3/amendment" }
  ],
  "contrat_pdf": "/api/v1/mobile/contracts/107/document"
}
```

- 🟠 **`amount` ne donne pas le loyer** : c'est le **total du bail**, toutes échéances
  confondues. Pour afficher le loyer, utilisez `rent_amount` (le loyer **du bail**, révisions
  comprises, pas le prix actuel du logement).
- `term` : `running`, `ending_soon` (30 jours ou moins) ou `ended`, comme dans le
  back-office.
- `dues` : toutes les échéances du bail, de la plus ancienne à la plus récente, sans les
  échéances annulées. `status` vaut `paid`, `partial` ou `unpaid` et ne porte que sur le
  loyer et les charges. Une pénalité de retard éventuelle est à part, dans `late_fee`
  (`amount`, `balance`), comme dans le back-office.
- `deposit` : la caution versée, rendue et encore détenue.

---

## 5. D'accord avec vous

- Pas de notifications push web pour cette première version.
- Pas de paiement en ligne.
- Les messages à l'agence (§8 de front-mobile.md) restent hors périmètre.

## 6. Ordre de livraison

1. **Les fichiers privés (§3)**, pour le back-office, l'app et le portail en même temps.
2. **Le contrat enrichi (§4)** et l'avenant téléchargeable (§3.3).

## 7. Ce qu'on attend de vous

1. Votre accord sur l'option A et le passage de `/locataire/*` à `/mobile/*`.
2. Le téléchargement en `blob` de tous les fichiers du §3.2, **dans le back-office aussi**.
3. Vos remarques sur les champs du contrat (§4).
