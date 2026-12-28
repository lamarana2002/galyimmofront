import { ILandlord } from '../models/landlord.model';

export interface LandlordCredentials {
  login: string;
  password: string;
}

export interface CreateLandlordPayload {
  prenom: string;
  nom: string;
  telephone: string;
  // Facultatif : obligatoire seulement pour donner un accès au portail (§4).
  email?: string | null;
  adresse?: string | null;
  default_commission_rate?: number | null;
  notes?: string | null;
}

export interface UpdateLandlordPayload extends CreateLandlordPayload {
  id: number;
}

export function emptyLandlordForm(): CreateLandlordPayload {
  return {
    prenom: '',
    nom: '',
    telephone: '',
    email: '',
    adresse: '',
    default_commission_rate: null,
    notes: '',
  };
}

export function landlordToUpdatePayload(l: ILandlord): CreateLandlordPayload {
  return {
    prenom: l.prenom,
    nom: l.nom,
    telephone: l.telephone,
    email: l.email ?? '',
    adresse: l.adresse ?? '',
    default_commission_rate: l.default_commission_rate,
    notes: l.notes ?? '',
  };
}
