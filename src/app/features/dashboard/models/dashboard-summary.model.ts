// Forme de GET /dashboard — voir dashboard-response.md (réponse du back à
// dashboard-requirements.md, la demande initiale du front).

export interface IRentCollectionSummary {
  period_label: string;
  expected: number;
  collected: number;
  overdue_amount: number;
  overdue_leases_count: number;
}

export interface ILeasesToHandleSummary {
  ended_count: number;
  ending_soon_count: number;
  // Baux dont la révision de loyer est due ou en retard (front-changes.md §7.5 bis).
  review_due_count?: number;
}

export interface IOccupancySummary {
  properties_count: number;
  total_units: number;
  rented: number;
  available: number;
  maintenance: number;
  reserved: number;
}

export interface IRevenueTrendPoint {
  month: string; // "2026-12"
  collected: number;
}

// unit_code = référence unique de l'unité (ex: LAM-APP-0001-05) ; unit_number = libellé
// choisi par l'agence, unique seulement dans son bien, donc ambigu sur une liste qui
// mélange plusieurs biens (dashboard-response.md §2.4).
export interface IRecentPaymentUnit {
  unit_number: string | null;
  unit_code: string | null;
}

export interface IRecentPayment {
  id: number;
  // Format QUI-2026-00512 (quittance), pas REC- ; peut être null pour un très ancien
  // paiement enregistré avant la numérotation — afficher tel quel, ne pas parser.
  receipt_number: string | null;
  amount: number;
  paid_at: string;
  locataire: { full_name: string };
  unite_location: IRecentPaymentUnit;
  property: { name: string };
}

// Jamais mélangées à rent_collection : une pénalité n'est pas un loyer
// (late-fee-response.md §7.6, late-fee-delivery.md §5).
export interface ILateFeesSummary {
  applied: number;
  collected: number;
  waived: number;
  outstanding: number;
}

export interface IRecentLease {
  id: number;
  reference: string;
  date_location: string;
  locataire: { full_name: string };
  property: { name: string };
  unite_location: IRecentPaymentUnit;
}

// Chaque bloc vaut null si le rôle de l'utilisateur n'a pas la permission qui donne
// accès à l'écran correspondant (dashboard-response.md §2.1) : null = pas autorisé à
// voir cette donnée, 0 = autorisé et il n'y a rien. Les 3 rôles de base voient tout.
export interface IDashboardSummary {
  as_of: string;
  rent_collection: IRentCollectionSummary | null; // invoices.index
  leases_to_handle: ILeasesToHandleSummary | null; // locations.index
  occupancy: IOccupancySummary | null; // units.index
  tickets_open_count: number | null; // tickets.index
  revenue_trend: IRevenueTrendPoint[] | null; // invoices.index
  recent_payments: IRecentPayment[] | null; // invoices.index
  recent_leases: IRecentLease[] | null; // locations.index
  late_fees: ILateFeesSummary | null; // late_fees.manage
}
