// Corps de DELETE /locations/{id}/terminate, obligatoire uniquement si
// caution.held > 0 (security-deposit.md §3). Les 3 montants doivent
// sommer exactement à caution.held, sinon l'API renvoie 422.
export interface TerminateLocationPayload {
  caution_rendue: number;
  retenue: number;
  // Obligatoire si retenue > 0.
  motif_retenue?: string;
  // Crée un paiement de loyer (méthode "caution") imputé sur le solde du bail.
  imputation_loyers: number;
}
