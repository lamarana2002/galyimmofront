// Formes calquées sur front-mobile.md (contrat déjà écrit pour l'app mobile,
// servant aussi le portail web — locataire-portal-response.md §2).

// GET/PUT /mobile/profile — forme à plat du locataire, différente du `user`
// imbriqué renvoyé à la connexion (voir LocatairePortalUser).
export interface ILocataireProfile {
  id: number;
  nom: string;
  prenom: string;
  full_name: string;
  telephone: string;
  email: string | null;
  sexe: 'homme' | 'femme';
  description: string | null;
  image: string | null;
  status: string;
}

export interface ILocataireUnit {
  id: number;
  unit_code: string;
  unit_number: string | null;
  floor: number | null;
  surface: number | null;
  rooms: number | null;
  bedrooms: number | null;
  bathrooms: number | null;
  toilets: number | null;
  rent_amount: number;
  monthly_charges: number | null;
  total_monthly: number;
  security_deposit: number;
  description: string | null;
  amenities: string[] | null;
  is_furnished: boolean;
  model_3d: string | null;
  property_name: string;
  property_type: string;
  address: ILocataireAddress | null;
  gallery: { id: number; image: string }[];
}

export interface ILocataireAddress {
  id: number;
  full_address: string;
  repere: string | null;
  photo_repere?: string | null;
  latitude: number | null;
  longitude: number | null;
  what3words: string | null;
  code_adresse: string;
  square_area?: string;
  quartier?: string;
  commune?: string;
  ville?: string;
}

export type LocataireContractStatus = 'active' | 'terminated';

export interface ILocataireContract {
  id: number;
  start_date: string;
  interval: number;
  description: string | null;
  amount: number;
  contrat_pdf: string | null;
  status: LocataireContractStatus;
  last_payment: ILocatairePayment | null;
  payments?: ILocatairePayment[];
  unit: ILocataireUnit;
}

export interface ILocatairePayment {
  id: number;
  montant: number;
  description: string | null;
  count_month: number;
  date_paiement: string; // JJ/MM/AAAA
  methode_payement: string;
  numero_quittance: string | null;
  quittance_url: string | null;
  has_quittance: boolean;
}

export interface ILocataireDocument {
  id: number;
  title: string;
  type: string;
  description: string | null;
  file_url: string;
  file_size: number | null;
  mime_type: string | null;
  created_at: string;
}

export type LocataireNotificationType =
  | 'rappel_loyer'
  | 'nouvelle_quittance'
  | 'fin_de_bail'
  | 'remboursement'
  | 'ticket_updated';

export interface ILocataireNotification {
  id: number;
  type: LocataireNotificationType;
  sujet: string;
  message: string;
  data: Record<string, unknown> | null;
  lu: boolean;
  lu_at: string | null;
  created_at: string;
}

export type LocataireTicketCategory =
  | 'plumbing'
  | 'electrical'
  | 'air_conditioning'
  | 'carpentry'
  | 'locksmith'
  | 'painting'
  | 'other';

export type LocataireTicketStatus = 'open' | 'in_progress' | 'resolved' | 'closed';

export interface ILocataireTicket {
  id: number;
  titre: string;
  description: string;
  category: LocataireTicketCategory;
  category_label: string;
  status: LocataireTicketStatus;
  status_label: string;
  images: string[];
  note_agence: string | null;
  is_resolved: boolean;
  resolved_at: string | null;
  created_at: string;
}

export interface ICreateTicketPayload {
  titre: string;
  description: string;
  category: LocataireTicketCategory;
  images?: File[];
}

export interface ILocataireDashboard {
  locataire: { full_name: string; avatar: string | null };
  next_rent: {
    amount: number;
    date: string;
    status: 'pending' | 'overdue';
    invoice_id: number;
    period: string;
  } | null;
  active_contract: ILocataireContract | null;
  unread_notifications_count: number;
  last_quittance: ILocatairePayment | null;
}

export interface IUpdateProfilePayload {
  nom: string;
  prenom: string;
  email: string | null;
  telephone: string;
}

export const TICKET_CATEGORIES: { value: LocataireTicketCategory; label: string }[] = [
  { value: 'plumbing', label: 'Plomberie' },
  { value: 'electrical', label: 'Électricité' },
  { value: 'air_conditioning', label: 'Climatisation' },
  { value: 'carpentry', label: 'Menuiserie' },
  { value: 'locksmith', label: 'Serrurerie' },
  { value: 'painting', label: 'Peinture' },
  { value: 'other', label: 'Autre' },
];
