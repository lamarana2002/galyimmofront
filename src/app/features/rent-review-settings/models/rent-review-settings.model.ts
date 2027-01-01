export type RentReviewSettingsSource = 'platform' | 'agency';

export interface IRentReviewSettingsValues {
  cadence_months: number;
}

// `null` = hérite du niveau au-dessus (rent-review-delivery.md §1.1).
export interface IRentReviewSettingsOverrides {
  cadence_months: number | null;
}

export interface IRentReviewEffectiveField<T> {
  value: T;
  source: RentReviewSettingsSource;
}

export interface IRentReviewSettingsEffective {
  cadence_months: IRentReviewEffectiveField<number>;
}

// Réponse d'une agence (pas la plateforme, qui n'a pas d'héritage).
export interface IRentReviewSettingsScoped {
  overrides: IRentReviewSettingsOverrides;
  effective: IRentReviewSettingsEffective;
}

export const RENT_REVIEW_SETTINGS_BOUNDS = {
  cadence_months: { min: 6, max: 60 },
} as const;

// ── Côté bail (rent-review-delivery.md §1) ──────────────────────────

export type RentReviewStatus = 'not_due' | 'due_soon' | 'overdue';
export type RentReviewDecision = 'revise' | 'skip';

export interface IRentReviewLastReview {
  id: number;
  decision: RentReviewDecision;
  cycle_date: string;
  decided_at: string;
}

// Bloc rent_review d'un bail (GET /locations/{id}) : `null` pour un séjour à la
// journée (meublé), pas de révision possible sur ce bail.
export interface IRentReviewSummary {
  cadence_months: number;
  // `null` quand le bail se termine avant la prochaine date prévue.
  next_review_on: string | null;
  status: RentReviewStatus;
  last_review: IRentReviewLastReview | null;
}

// Une ligne de GET /locations/{id}/rent-reviews. Pour une décision "skip", les
// champs de loyer, effective_from et amendment_url valent null.
export interface IRentReviewHistoryEntry {
  id: number;
  decision: RentReviewDecision;
  cycle_date: string;
  decided_at: string;
  decided_by: { id: number; name: string };
  old_rent_amount: number | null;
  new_rent_amount: number | null;
  old_monthly_charges: number | null;
  new_monthly_charges: number | null;
  increase_percent: number | null;
  effective_from: string | null;
  repriced_dues: number | null;
  kept_dues: number | null;
  note: string | null;
  amendment_url: string | null;
}
