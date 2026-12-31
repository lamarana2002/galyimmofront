// Un bien du bailleur, tel que renvoyé par GET /bailleur/properties
// (bailleur-response.md §6.4). Les unités vacantes sont incluses, avec leur
// seul statut (lease: null) ; aucune coordonnée du locataire n'est exposée.
// Dernière révision de loyer décidée sur ce bail, ou `null` si aucune encore
// (rent-review-delivery.md §1.9). Le bailleur concerné est celui du mandat à
// la date d'effet.
export interface IBailleurLastRevision {
  effective_from: string;
  old_rent_amount: number;
  new_rent_amount: number;
  decided_at: string;
}

export interface IBailleurUnitLease {
  tenant: string;
  rent: number;
  charges: number;
  starts_on: string;
  ends_on: string;
  last_revision?: IBailleurLastRevision | null;
}

export interface IBailleurUnit {
  id: number;
  unit_code: string;
  unit_number: string | null;
  type: string;
  status: string;
  lease: IBailleurUnitLease | null;
}

export interface IBailleurMandate {
  commission_rate: number;
  charges_to_bailleur: boolean;
  starts_on: string;
  ends_on: string | null;
}

export interface IBailleurProperty {
  property: {
    id: number;
    name: string;
    code: string;
    type: string;
    address: string | null;
  };
  mandate: IBailleurMandate;
  units: IBailleurUnit[];
}
