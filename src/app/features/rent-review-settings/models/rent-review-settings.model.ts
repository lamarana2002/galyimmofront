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
