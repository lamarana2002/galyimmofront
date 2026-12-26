export interface CreateLocationPayload {
  locataire_id:       number;
  unite_locations_id: number;
  interval:           number;
  methode_payement:   string;
  date_location:      string;
  montant_recu:       number;
  // Caution convenue et caution versée à la signature (security-deposit.md §1).
  // 0 = pas de caution. caution_recue ne peut jamais dépasser caution.
  caution:             number;
  caution_recue:       number;
  description?:       string;
}
