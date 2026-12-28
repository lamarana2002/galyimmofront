// Mandat de gestion : confie un bien à un bailleur, à un taux, pour une période donnée.
// Chaque paiement est rattaché au mandat en vigueur le jour où l'argent est entré
// (bailleur-response.md §2) : un relevé déjà clôturé ne bouge donc jamais rétroactivement.
export type MandateStatus = 'upcoming' | 'running' | 'ended';

export interface IMandateBailleur {
  id: number;
  full_name: string;
  telephone: string;
  archived_at: string | null;
}

export interface IMandateProperty {
  id: number;
  name: string;
  code: string;
}

export interface IMandate {
  id: number;
  property_id: number;
  commission_rate: number;
  starts_on: string;
  ends_on: string | null;
  status: MandateStatus;
  charges_to_bailleur: boolean;
  // Si vrai, les pénalités encaissées entrent dans le relevé sans commission
  // (late-fee-response.md §6). Faux par défaut : l'agence les garde.
  late_fees_to_bailleur: boolean;
  // Présent sur le bien (GET /properties, /properties/{id}) et dans l'historique.
  bailleur?: IMandateBailleur;
  // Présent uniquement dans l'historique d'un bien ou la fiche d'un bailleur.
  property?: IMandateProperty;
}

export interface CreateMandatePayload {
  bailleur_id: number;
  commission_rate?: number;
  starts_on?: string;
  charges_to_bailleur?: boolean;
  late_fees_to_bailleur?: boolean;
}
