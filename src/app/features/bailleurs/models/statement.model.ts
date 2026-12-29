// Relevé mensuel d'un bailleur : compte l'argent réellement encaissé pendant le
// mois (pas les échéances dues), et se clôture pour devenir définitif
// (bailleur-response.md §3).
export type StatementStatus = 'draft' | 'closed' | 'paid';
export type PayoutMethod = 'cash' | 'bank_transfer' | 'orange_money' | 'mobile_money' | 'cheque';

export interface IStatementOpenItem {
  period: string;
  status: 'draft';
  can_close: boolean;
}

export interface IStatementClosedItem {
  period: string;
  status: 'closed' | 'paid';
  number: string;
  net: number;
  payable: number;
  closed_at: string;
  paid_at?: string | null;
}

export interface IStatementList {
  open: IStatementOpenItem[];
  closed: IStatementClosedItem[];
}

export interface IStatementPropertyLine {
  property: { id: number; name: string; code: string };
  commission_rate: number;
  charges_to_bailleur: boolean;
  due_this_month: number;
  unpaid: number;
  rent_collected: number;
  charges_collected: number;
  deposit_retained: number;
  commission: number;
  refunds: number;
  net: number;
}

export interface IStatementAdjustment {
  id: number;
  date: string;
  label: string;
  amount: number;
  property_id: number | null;
  // Présents quand l'ajustement vient d'une réparation facturée depuis un
  // signalement (vendor-workflow-delivery.md §4) ; ticket_id vaut null pour
  // un ajustement saisi à la main.
  ticket_id: number | null;
  proof_url: string | null;
}

export interface IStatementPaymentLine {
  paid_at: string;
  property_id: number;
  unit_code: string;
  tenant: string;
  due_date: string;
  amount: number;
  rent: number;
  charges: number;
  commission: number;
  receipt_number: string | null;
}

export interface IStatementRefundLine {
  paid_at?: string;
  property_id?: number;
  unit_code?: string;
  tenant?: string;
  amount: number;
}

export interface IStatementDepositRetainedLine {
  property_id?: number;
  unit_code?: string;
  tenant?: string;
  amount: number;
}

// Présente seulement si le mandat du bien a late_fees_to_bailleur, sinon vide
// et totals.late_fees_collected à 0 ; jamais de commission dessus
// (late-fee-response.md §6, late-fee-delivery.md §5).
export interface IStatementLateFeeLine {
  paid_at: string;
  property_id?: number;
  unit_code?: string;
  tenant?: string;
  amount: number;
  receipt_number: string | null;
}

export interface IStatementTotals {
  rent_collected: number;
  charges_collected: number;
  deposit_retained: number;
  commission: number;
  refunds: number;
  adjustments: number;
  carried_over: number;
  net: number;
  payable: number;
  late_fees_collected: number;
}

export interface IStatementPayout {
  paid_at: string;
  method: PayoutMethod;
  reference: string | null;
}

export interface IStatement {
  bailleur: { id: number; full_name: string };
  period: string;
  covers_from: string;
  covers_until: string;
  status: StatementStatus;
  number: string | null;
  closed_at: string | null;
  paid: IStatementPayout | null;
  properties: IStatementPropertyLine[];
  adjustments: IStatementAdjustment[];
  carried_over: number;
  totals: IStatementTotals;
  payments: IStatementPaymentLine[];
  refunds: IStatementRefundLine[];
  deposits_retained: IStatementDepositRetainedLine[];
  late_fees: IStatementLateFeeLine[];
  pdf_url: string | null;
}

export interface CreateAdjustmentPayload {
  amount: number;
  label: string;
  date?: string;
  property_id?: number | null;
}

export interface PayoutPayload {
  paid_at: string;
  method: PayoutMethod;
  reference?: string;
}
