import { UserStatusEnum } from "../enums/user-status.enum";
import { PropertyModel } from "../../properties/models/property.model";
import { ILocationUnit } from "../../properties/models/location-unit.model";

// Résumé d'une location tel que renvoyé par GET /locataires/{id}.
// status reflète la vraie valeur de Location.status (LocationStatusEnum.ACTIVE),
// ou 'terminated' si le contrat est archivé.
export interface ILocataireLocationSummary {
  id: number;
  property_id: number;
  unite_locations_id: number;
  property?: PropertyModel;
  unite_location?: ILocationUnit;
  date_location: string;
  montant: number;
  status: string;
}

export interface ILocataire {
  id: number;
  nom: string;
  prenom: string;
  full_name: string;
  telephone: string;
  // Facultatif : sans email, le locataire se connecte à l'app mobile
  // avec son téléphone (front-changes.md §6).
  email: string | null;
  sexe: string | null;
  description: string | null;
  image: string;
  status: UserStatusEnum;

  // Relations
  locations?: ILocataireLocationSummary[];

  // Timestamps
  created_at: string;
  updated_at: string;
  deleted_at: string | null;
}