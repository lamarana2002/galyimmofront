import { TicketCategory } from '../../tickets/models/ticket.model';

// Carnet de prestataires par agence (vendor-workflow-response.md §4,
// vendor-workflow-delivery.md §1). Archivé plutôt que supprimé dès qu'il est
// assigné à au moins un signalement ; sinon DELETE le supprime vraiment.
export interface IVendor {
  id: number;
  nom: string;
  telephone: string;
  specialties: TicketCategory[];
  specialties_labels: string[];
  notes: string | null;
  tickets_count: number;
  archived_at: string | null;
}

export interface CreateVendorPayload {
  nom: string;
  telephone: string;
  specialties: TicketCategory[];
  notes?: string | null;
}

export interface UpdateVendorPayload extends CreateVendorPayload {
  id: number;
}

export function emptyVendorForm(): CreateVendorPayload {
  return { nom: '', telephone: '', specialties: [], notes: null };
}

export function vendorToUpdatePayload(v: IVendor): CreateVendorPayload {
  return { nom: v.nom, telephone: v.telephone, specialties: [...v.specialties], notes: v.notes };
}
