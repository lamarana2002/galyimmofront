// Données statiques pour le mode mock — voir locataire-mock.flag.ts.
import { LocatairePortalUser } from '../../../core/locataire-auth/interfaces/locataire-auth-user.interface';
import { NotificationsResponse } from '../services/locataire-portal.service';
import {
  ILocataireContract,
  ILocataireDashboard,
  ILocataireDocument,
  ILocataireTicket,
  ILocataireUnit,
} from '../models/locataire-portal.model';

export const MOCK_LOCATAIRE_USER: LocatairePortalUser = {
  id: 7,
  nom: 'Diallo',
  prenom: 'Mamadou Lamarana',
  email: 'lamarana.diallo.2002.2021@gmail.com',
  telephone: '624201651',
  avatar: null,
  structure_id: 1,
  locataire: {
    id: 7,
    nom: 'Diallo',
    prenom: 'Mamadou Lamarana',
    full_name: 'Mamadou Lamarana Diallo',
    telephone: '624201651',
    email: 'lamarana.diallo.2002.2021@gmail.com',
    sexe: 'homme',
    image: null,
  },
};

const MOCK_UNIT: ILocataireUnit = {
  id: 100,
  unit_code: 'LAM-VIL-0002-01',
  unit_number: 'Principal',
  floor: 0,
  surface: 180,
  rooms: 5,
  bedrooms: 3,
  bathrooms: 2,
  toilets: 2,
  rent_amount: 2500000,
  monthly_charges: 150000,
  total_monthly: 2650000,
  security_deposit: 5000000,
  description: "Villa de plain-pied avec jardin privatif, proche de l'école française.",
  amenities: ['Climatisation', 'Eau courante', 'Groupe électrogène', 'Parking privé'],
  is_furnished: false,
  model_3d: null,
  property_name: 'Villa Lambanyi 02',
  property_type: 'Villa',
  address: {
    id: 12,
    full_address: 'Lambanyi, Conakry',
    repere: "À côté de l'église",
    latitude: 9.6412,
    longitude: -13.5784,
    what3words: null,
    code_adresse: 'GI-BAS-CON-LAM-WAR-kinifi73bc13',
  },
  gallery: [],
};

const MOCK_CONTRACT: ILocataireContract = {
  id: 30,
  start_date: '2026-06-17',
  interval: 1,
  description: 'Contrat actif - villa Lambanyi 02',
  amount: 2650000,
  contrat_pdf: null,
  status: 'active',
  last_payment: {
    id: 500,
    montant: 2650000,
    description: 'Loyer décembre 2026',
    count_month: 1,
    date_paiement: '31/12/2026',
    methode_payement: 'Mobile money',
    numero_quittance: 'QUI-2026-00500',
    quittance_url: null,
    has_quittance: true,
  },
  unit: MOCK_UNIT,
};

const MOCK_TERMINATED_CONTRACT: ILocataireContract = {
  id: 21,
  start_date: '2024-02-01',
  interval: 1,
  description: 'Ancien bail - studio Kinifi',
  amount: 500000,
  contrat_pdf: null,
  status: 'terminated',
  last_payment: null,
  unit: {
    ...MOCK_UNIT,
    id: 99,
    unit_code: 'LAM-STU-0013-01',
    unit_number: 'Principal',
    property_name: '224 Star Resid',
    property_type: 'Studio',
    rent_amount: 500000,
    monthly_charges: 100000,
    total_monthly: 600000,
  },
};

export const MOCK_DASHBOARD: ILocataireDashboard = {
  locataire: { full_name: 'Mamadou Lamarana Diallo', avatar: null },
  next_rent: {
    amount: 2650000,
    date: '2027-01-29',
    status: 'pending',
    invoice_id: 129,
    period: 'Janvier 2027',
  },
  active_contract: MOCK_CONTRACT,
  unread_notifications_count: 2,
  last_quittance: MOCK_CONTRACT.last_payment,
};

export const MOCK_UNIT_DETAIL = MOCK_UNIT;

export const MOCK_CONTRACTS: ILocataireContract[] = [MOCK_CONTRACT, MOCK_TERMINATED_CONTRACT];

export const MOCK_PAYMENTS = [
  MOCK_CONTRACT.last_payment!,
  {
    id: 499,
    montant: 2650000,
    description: 'Loyer novembre 2026',
    count_month: 1,
    date_paiement: '30/11/2026',
    methode_payement: 'Mobile money',
    numero_quittance: 'QUI-2026-00499',
    quittance_url: null,
    has_quittance: true,
  },
  {
    id: 498,
    montant: 2650000,
    description: 'Loyer octobre 2026',
    count_month: 1,
    date_paiement: '31/10/2026',
    methode_payement: 'Espèces',
    numero_quittance: 'QUI-2026-00498',
    quittance_url: null,
    has_quittance: true,
  },
];

export const MOCK_DOCUMENTS: ILocataireDocument[] = [
  {
    id: 1,
    title: 'Règlement intérieur',
    type: 'Règlement',
    description: 'Règles de vie de la résidence',
    file_url: '#',
    file_size: 245_000,
    mime_type: 'application/pdf',
    created_at: '2026-06-17T09:00:00.000000Z',
  },
  {
    id: 2,
    title: "État des lieux d'entrée",
    type: 'État des lieux',
    description: null,
    file_url: '#',
    file_size: 1_200_000,
    mime_type: 'application/pdf',
    created_at: '2026-06-17T09:30:00.000000Z',
  },
];

export const MOCK_NOTIFICATIONS: NotificationsResponse = {
  success: true,
  non_lues: 2,
  data: [
    {
      id: 1,
      type: 'rappel_loyer',
      sujet: 'Loyer de janvier bientôt exigible',
      message: "Votre loyer de 2 650 000 GNF est à régler avant le 29/01/2027.",
      data: null,
      lu: false,
      lu_at: null,
      created_at: '2027-01-01T08:00:00.000000Z',
    },
    {
      id: 2,
      type: 'ticket_updated',
      sujet: 'Signalement mis à jour',
      message: "Votre signalement \"Climatiseur en panne\" est en cours de traitement.",
      data: null,
      lu: false,
      lu_at: null,
      created_at: '2026-12-29T10:00:00.000000Z',
    },
    {
      id: 3,
      type: 'nouvelle_quittance',
      sujet: 'Nouvelle quittance disponible',
      message: 'La quittance QUI-2026-00500 est disponible.',
      data: null,
      lu: true,
      lu_at: '2026-12-31T18:00:00.000000Z',
      created_at: '2026-12-31T17:30:00.000000Z',
    },
  ],
  meta: { current_page: 1, last_page: 1, per_page: 20, total: 3 },
};

export const MOCK_TICKETS: ILocataireTicket[] = [
  {
    id: 2,
    titre: 'Climatiseur en panne',
    description: 'Le climatiseur de la chambre ne refroidit plus.',
    category: 'air_conditioning',
    category_label: 'Climatisation',
    status: 'in_progress',
    status_label: 'En cours de traitement',
    images: [],
    note_agence: 'Le technicien passe cette semaine.',
    is_resolved: false,
    resolved_at: null,
    created_at: '2026-12-29T07:49:40.000000Z',
  },
  {
    id: 1,
    titre: "Fuite sous l'évier",
    description: "L'eau coule sous l'évier de la cuisine depuis deux jours.",
    category: 'plumbing',
    category_label: 'Plomberie',
    status: 'resolved',
    status_label: 'Résolu',
    images: [],
    note_agence: null,
    is_resolved: true,
    resolved_at: '2026-12-24T07:49:40.000000Z',
    created_at: '2026-12-20T07:49:40.000000Z',
  },
];
