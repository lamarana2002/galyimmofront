export type ReminderSettingsSource = 'platform' | 'agency' | 'tenant';

export interface IReminderSettingsValues {
  enabled: boolean;
  days_before: number;
  days_after: number;
  repeat_every: number;
}

// `null` = hérite du niveau au-dessus (rent-reminders.md).
export interface IReminderSettingsOverrides {
  enabled: boolean | null;
  days_before: number | null;
  days_after: number | null;
  repeat_every: number | null;
}

export interface IReminderEffectiveField<T> {
  value: T;
  source: ReminderSettingsSource;
}

export interface IReminderSettingsEffective {
  enabled: IReminderEffectiveField<boolean>;
  days_before: IReminderEffectiveField<number>;
  days_after: IReminderEffectiveField<number>;
  repeat_every: IReminderEffectiveField<number>;
}

// Réponse d'une agence ou d'un locataire (pas la plateforme, qui n'a pas d'héritage).
export interface IReminderSettingsScoped {
  overrides: IReminderSettingsOverrides;
  effective: IReminderSettingsEffective;
}

export const REMINDER_SETTINGS_BOUNDS = {
  days_before: { min: 0, max: 15 },
  days_after: { min: 1, max: 30 },
  repeat_every: { min: 1, max: 30 },
} as const;
