import { IMandate } from './mandate.model';

// Fiche bailleur (propriétaire tiers) : un compte (user_id) seulement si un accès
// au portail lui a été donné (bailleur-response.md §1). Une fiche sans accès n'a
// pas de compte, et retirer l'accès ne supprime jamais la fiche ni son historique.
export interface ILandlord {
  id: number;
  prenom: string;
  nom: string;
  full_name: string;
  telephone: string;
  email: string | null;
  adresse: string | null;
  default_commission_rate: number | null;
  notes: string | null;
  has_access: boolean;
  active_mandates_count: number;
  balance_due: number;
  archived_at: string | null;
  // Présent uniquement dans le détail (GET /bailleurs/{id}).
  mandates?: IMandate[];
}
