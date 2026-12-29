// Signalements des locataires depuis l'app mobile (front-changes.md §6 bis, nouveau).
export type TicketStatus = 'open' | 'in_progress' | 'resolved' | 'closed';

export type TicketCategory =
  | 'plumbing'
  | 'electrical'
  | 'air_conditioning'
  | 'carpentry'
  | 'locksmith'
  | 'painting'
  | 'other';

// Prestataire assigné à un ticket (vendor-workflow-delivery.md §2).
export interface ITicketVendor {
  id: number;
  nom: string;
  telephone: string;
  archived: boolean;
}

export interface ITicketInvoice {
  url: string;
  uploaded_at: string;
}

// pending = pas encore sur un relevé clôturé (retirable) ; closed = figure sur
// un relevé clôturé, avec statement_period (vendor-workflow-delivery.md §3).
export type TicketStatementStatus = 'pending' | 'closed';

export interface ITicketBilledToBailleur {
  adjustment_id: number;
  amount: number;
  bailleur: { id: number; full_name: string };
  statement_status: TicketStatementStatus;
  statement_period: string | null;
  billed_at: string;
}

export interface ITicket {
  id: number;
  titre: string;
  description: string;
  category: TicketCategory;
  category_label: string;
  status: TicketStatus;
  status_label: string;
  // Transitions possibles depuis le statut actuel : n'afficher que celles-là.
  next_statuses: TicketStatus[];
  images: string[];
  note_agence: string | null;
  resolved_at: string | null;
  vendor: ITicketVendor | null;
  cost: number | null;
  vendor_invoice: ITicketInvoice | null;
  billed_to_bailleur: ITicketBilledToBailleur | null;
  can_bill_landlord: boolean;
  // null si le locataire a depuis été retiré (le signalement reste pour l'historique).
  locataire: {
    id: number;
    full_name: string;
    telephone: string;
    email: string | null;
  } | null;
  unite_location: {
    id: number;
    unit_code: string;
    unit_number: string | null;
    property_id: number;
  };
  created_at: string;
  updated_at: string;
}

export interface TicketListResponse {
  success: boolean;
  data: ITicket[];
  meta: {
    current_page: number;
    last_page: number;
    per_page: number;
    total: number;
    open_count: number;
  };
}

export interface UpdateTicketPayload {
  status?: TicketStatus;
  note_agence?: string;
  cost?: number | null;
}
