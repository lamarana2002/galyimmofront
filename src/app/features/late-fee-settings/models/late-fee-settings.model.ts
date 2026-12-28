export type LateFeeSettingsSource = 'platform' | 'agency' | 'property' | 'tenant';
export type LateFeeRateType = 'percentage' | 'fixed';

export interface ILateFeeSettingsValues {
  enabled: boolean;
  grace_days: number;
  rate_type: LateFeeRateType;
  rate_value: number;
  // Montant max de la pénalité. `null` = pas de plafond.
  cap_amount: number | null;
}

// `null` = hérite du niveau au-dessus (late-fee-response.md §7.1).
// `rate_type`/`rate_value` se personnalisent toujours ensemble : l'un à `null`
// et l'autre renseigné n'a pas de sens.
// `cap_amount` : `0` = "pas de plafond" explicitement personnalisé, `null` = hérite.
export interface ILateFeeSettingsOverrides {
  enabled: boolean | null;
  grace_days: number | null;
  rate_type: LateFeeRateType | null;
  rate_value: number | null;
  cap_amount: number | null;
}

export interface ILateFeeEffectiveField<T> {
  value: T;
  source: LateFeeSettingsSource;
}

export interface ILateFeeSettingsEffective {
  enabled: ILateFeeEffectiveField<boolean>;
  grace_days: ILateFeeEffectiveField<number>;
  rate_type: ILateFeeEffectiveField<LateFeeRateType>;
  rate_value: ILateFeeEffectiveField<number>;
  // `value: null` = pas de plafond, quel que soit le niveau d'où ça vient.
  cap_amount: ILateFeeEffectiveField<number | null>;
}

// Réponse d'une agence, d'un bien ou d'un locataire (pas la plateforme, qui n'a
// pas d'héritage).
export interface ILateFeeSettingsScoped {
  overrides: ILateFeeSettingsOverrides;
  effective: ILateFeeSettingsEffective;
  // Uniquement sur la réponse d'un locataire : le bien de son bail en cours, par
  // lequel passe la cascade. `null` s'il n'a pas de bail en cours.
  via_property?: { id: number; name: string } | null;
}

// Conditions copiées sur un bail à sa signature ou son renouvellement
// (late-fee-response.md §3, late-fee-delivery.md §4) : figées, imprimées sur le
// contrat, jamais recalculées depuis la cascade une fois le bail signé.
export interface ILateFeeTerms {
  enabled: boolean;
  grace_days: number;
  rate_type: LateFeeRateType;
  rate_value: number;
  cap_amount: number | null;
  // Première échéance couverte : une échéance antérieure n'est jamais pénalisée.
  since: string;
}

export const LATE_FEE_SETTINGS_BOUNDS = {
  grace_days: { min: 0, max: 60 },
  rate_value_percentage: { min: 0, max: 20 },
  rate_value_fixed: { min: 0, max: 10_000_000 },
  cap_amount: { min: 0, max: 10_000_000 },
} as const;
