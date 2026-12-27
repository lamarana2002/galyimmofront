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
  locataire: {
    id: number;
    full_name: string;
    telephone: string;
    email: string | null;
  };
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
}
