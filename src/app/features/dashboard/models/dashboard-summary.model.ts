// Forme attendue de GET /dashboard — voir dashboard-requirements.md (demande du front,
// l'endpoint n'existe pas encore côté back au moment de l'écriture de ce modèle).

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

export interface IRecentPayment {
  id: number;
  receipt_number: string | null;
  amount: number;
  paid_at: string;
  locataire: { full_name: string };
  unite_location: { unit_number: string | null };
  property: { name: string };
}

export interface IRecentLease {
  id: number;
  reference: string;
  date_location: string;
  locataire: { full_name: string };
  property: { name: string };
  unite_location: { unit_number: string | null };
}

export interface IDashboardSummary {
  as_of: string;
  rent_collection: IRentCollectionSummary;
  leases_to_handle: ILeasesToHandleSummary;
  occupancy: IOccupancySummary;
  tickets_open_count: number;
  revenue_trend: IRevenueTrendPoint[];
  recent_payments: IRecentPayment[];
  recent_leases: IRecentLease[];
}
