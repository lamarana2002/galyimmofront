// models/location.model.ts

import { PropertyModel } from './property.model';
import { ILocationUnit } from './location-unit.model';
import { ILocataire } from '../../locataires/models/locataire.model';
import { LocationStatusEnum } from '../enums/location-status.enum';
import { Facture } from '../../payments/models/facture.model';
import { ILateFeeTerms } from '../../late-fee-settings/models/late-fee-settings.model';
import { IRentReviewSummary } from '../../rent-review-settings/models/rent-review-settings.model';

export interface ILocationFinancialSummary {
  expected_rent: number;
  total_paid: number;
  // Reste à payer total, échéances futures comprises.
  balance_due: number;
  // Montant réellement en retard à ce jour (échéances passées non payées) :
  // c'est la bonne valeur pour une alerte "en retard" (front-changes.md §7).
  overdue: number;
}

export type DepositMovementType = 'received' | 'returned' | 'withheld' | 'applied_to_rent';
export type DepositStatus = 'none' | 'pending' | 'held' | 'settled';

export interface IDepositMovement {
  id: number;
  type: DepositMovementType;
  amount: number;
  date: string;
  method: string | null;
  reason: string | null;
  receipt_number: string | null;
  receipt_url: string | null;
}

// La caution n'est jamais du loyer : à part de financial_summary (security-deposit.md).
export interface ILocationDeposit {
  amount: number;
  received: number;
  outstanding: number;
  held: number;
  returned: number;
  withheld: number;
  applied_to_rent: number;
  status: DepositStatus;
  movements: IDepositMovement[];
}

export interface ILocationModel {
  id: number;
  reference?: string;          // Ex: CTR-2026-00030
  locataire_id: number;
  property_id: number;
  unite_locations_id: number;
  description: string | null;
  status: LocationStatusEnum;
  date_location: string;      // Date de début
  // 🟢 Le loyer du bail en vigueur, par mois (par jour pour un meublé). À afficher
  // partout où le loyer d'un bail est montré — rent-review-response.md §2.1.
  rent_amount: number;
  // 🟢 Les charges mensuelles du bail en vigueur (0 si aucune).
  monthly_charges: number;
  // 🟢 Total du bail : la somme de ses échéances non annulées. Ne jamais le diviser
  // par la durée — faux dès qu'un renouvellement change la durée sans recalculer.
  montant: number;
  // Charges mensuelles convenues à la signature (0 si aucune) — gardé pour
  // compatibilité, préférer monthly_charges.
  charges?: number;
  interval: string | null;     // Date d'échéance/prochain renouvellement
  contrat_url: string | null;  // URL du contrat PDF
  payment_status?: string;              // Ex: "en retard", "a jour"
  jours_restants?: number;              // Jours restants avant échéance (négatif = en retard)
  financial_summary?: ILocationFinancialSummary;
  caution?: ILocationDeposit;
  // Les échéances du bail, même format qu'un objet Facture (front-changes.md §7.3 : "format en 8.1").
  factures?: Facture[];
  // ending_soon = date_fin à ≤30 jours, ended = date_fin dépassée (le bail
  // reste "rented" tant qu'il n'est ni renouvelé ni résilié — front-changes.md §7.3 bis).
  term?: 'running' | 'ending_soon' | 'ended';

  // Relations
  locataire?: ILocataire;
  property?: PropertyModel;
  unite_location?: ILocationUnit;

  // Timestamps
  created_at: string;
  updated_at: string;
  end_date?: string;   // Date de fin calculée (ancien nom)
  date_fin?: string;   // Date de fin calculée (nouveau nom, contrat enrichi)

  // Conditions de pénalité de retard copiées à la signature/au renouvellement,
  // imprimées sur le contrat. `null` = pas de pénalité sur ce bail (par exemple
  // tous les baux signés avant la mise en service) — late-fee-response.md §3.
  late_fee_terms?: ILateFeeTerms | null;

  // Cadence, prochaine date et dernière décision — rent-review-delivery.md §1.3 :
  // `null` pour un séjour à la journée (meublé), pas de révision sur ce bail.
  rent_review?: IRentReviewSummary | null;
}