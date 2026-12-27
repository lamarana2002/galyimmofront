// unpaid/partial/paid : avancement du paiement de l'échéance.
// cancelled : échéance annulée par une résiliation (voir front-changes.md §8.1).
export type FactureStatus = 'unpaid' | 'partial' | 'paid' | 'cancelled';

export type PaymentMethod = 'cash' | 'bank_transfer' | 'cheque' | 'mobile_money_manual';

export interface Facture {
  id: number;
  reference: string;
  contract_id: number;
  amount: number;
  // Part loyer et part charges de cette échéance (amount = les deux).
  // Les anciennes échéances ont charges_amount = 0 (front-changes.md §8.1).
  rent_amount?: number;
  charges_amount?: number;
  paid_amount: number;
  balance_due: number;
  date_echeance: string;
  period_start: string;
  period_end: string;
  status: FactureStatus;
  type: string;
  description: string | null;
  payments?: FacturePayment[];
  created_at: string;
  updated_at: string;
}

export interface FacturePayment {
  id: number;
  contract_id: number;
  facture_id: number;
  amount: number;
  // Part de ce paiement affectée à cette facture : un paiement peut régler
  // plusieurs échéances, auquel cas amount (total versé) > allocated_amount.
  allocated_amount: number;
  method: string;
  paid_at: string;
  status: 'validated' | 'pending' | 'rejected';
  receipt_number: string | null;
  receipt_url: string | null;
  notes: string | null;
  created_at: string;
  updated_at: string;
}

// Enregistrer un paiement de loyer : seul le montant compte, le back
// l'affecte automatiquement aux plus anciennes échéances impayées du bail.
export interface CreateRentPaymentPayload {
  contract_id: number;
  amount: number;
  method: PaymentMethod;
  paid_at?: string;
  notes?: string;
}

// Payer une échéance précise (front-changes.md §8.2 B) : va uniquement sur
// cette facture. Refusé (422) si une échéance plus ancienne du bail n'est
// pas encore soldée — n'autoriser que sur la plus ancienne échéance ouverte.
export interface CreateFacturePaymentPayload {
  amount: number;
  method: PaymentMethod;
  paid_at?: string;
  notes?: string;
}

export interface FactureListResponse {
  success: boolean;
  data: Facture[];
  meta: {
    current_page: number;
    last_page: number;
    total: number;
  };
}
