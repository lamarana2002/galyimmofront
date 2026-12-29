import { ChangeDetectionStrategy, Component, computed, effect, input, output, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { NgIconComponent, provideIcons } from '@ng-icons/core';
import { lucideRotateCcw } from '@ng-icons/lucide';

import {
  ILateFeeSettingsEffective,
  ILateFeeSettingsOverrides,
  LATE_FEE_SETTINGS_BOUNDS,
  LateFeeRateType,
} from '../../models/late-fee-settings.model';

const SOURCE_LABEL: Record<string, string> = {
  platform: 'valeur de la plateforme',
  agency: "réglage de l'agence",
  property: 'réglage du bien',
  tenant: 'réglage personnel',
};

const EMPTY_OVERRIDES: ILateFeeSettingsOverrides = {
  enabled: null,
  grace_days: null,
  rate_type: null,
  rate_value: null,
  cap_amount: null,
};

@Component({
  selector: 'app-late-fee-override-fields',
  standalone: true,
  imports: [FormsModule, NgIconComponent],
  templateUrl: './late-fee-override-fields.html',
  viewProviders: [provideIcons({ lucideRotateCcw })],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class LateFeeOverrideFields {
  overrides = input.required<ILateFeeSettingsOverrides>();
  effective = input.required<ILateFeeSettingsEffective>();
  saving = input<boolean>(false);

  save = output<ILateFeeSettingsOverrides>();

  readonly bounds = LATE_FEE_SETTINGS_BOUNDS;

  // Brouillon local : reflète `overrides()`, modifiable avant l'enregistrement.
  draft = signal<ILateFeeSettingsOverrides>({ ...EMPTY_OVERRIDES });

  isDirty = computed(() => {
    const o = this.overrides();
    const d = this.draft();
    return (
      o.enabled !== d.enabled ||
      o.grace_days !== d.grace_days ||
      o.rate_type !== d.rate_type ||
      o.rate_value !== d.rate_value ||
      o.cap_amount !== d.cap_amount
    );
  });

  isRateCustom = computed(() => this.draft().rate_type !== null);
  isCapCustom = computed(() => this.draft().cap_amount !== null);
  isCapUnlimited = computed(() => this.draft().cap_amount === 0);

  rateValueBounds = computed(() =>
    this.draft().rate_type === 'fixed'
      ? this.bounds.rate_value_fixed
      : this.bounds.rate_value_percentage,
  );

  constructor() {
    effect(() => this.draft.set({ ...this.overrides() }));
  }

  sourceLabel(field: keyof ILateFeeSettingsEffective): string {
    return SOURCE_LABEL[this.effective()[field].source] ?? '';
  }

  isCustom(field: 'enabled' | 'grace_days'): boolean {
    return this.draft()[field] !== null;
  }

  toggleCustom(field: 'enabled' | 'grace_days'): void {
    this.draft.update((d) => {
      if (d[field] !== null) {
        return { ...d, [field]: null };
      }
      const fallback = this.effective()[field].value;
      return { ...d, [field]: fallback } as ILateFeeSettingsOverrides;
    });
  }

  setEnabled(value: boolean): void {
    this.draft.update((d) => ({ ...d, enabled: value }));
  }

  setGraceDays(value: number): void {
    this.draft.update((d) => ({ ...d, grace_days: value }));
  }

  // ── Taux (rate_type + rate_value, toujours ensemble) ──────────
  toggleRateCustom(): void {
    this.draft.update((d) => {
      if (d.rate_type !== null) {
        return { ...d, rate_type: null, rate_value: null };
      }
      return {
        ...d,
        rate_type: this.effective().rate_type.value,
        rate_value: this.effective().rate_value.value,
      };
    });
  }

  setRateType(value: LateFeeRateType): void {
    this.draft.update((d) => ({ ...d, rate_type: value }));
  }

  setRateValue(value: number): void {
    this.draft.update((d) => ({ ...d, rate_value: value }));
  }

  // ── Plafond (cap_amount : null = hérite, 0 = pas de plafond) ──
  toggleCapCustom(): void {
    this.draft.update((d) => {
      if (d.cap_amount !== null) {
        return { ...d, cap_amount: null };
      }
      const inherited = this.effective().cap_amount.value;
      return { ...d, cap_amount: inherited ?? 0 };
    });
  }

  toggleCapUnlimited(unlimited: boolean): void {
    this.draft.update((d) => ({ ...d, cap_amount: unlimited ? 0 : this.bounds.cap_amount.min + 1 }));
  }

  setCapAmount(value: number): void {
    this.draft.update((d) => ({ ...d, cap_amount: value }));
  }

  onSave(): void {
    this.save.emit(this.draft());
  }
}
