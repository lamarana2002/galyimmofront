import { ChangeDetectionStrategy, Component, computed, effect, input, output, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { NgIconComponent, provideIcons } from '@ng-icons/core';
import { lucideRotateCcw } from '@ng-icons/lucide';

import {
  IRentReviewSettingsEffective,
  IRentReviewSettingsOverrides,
  RENT_REVIEW_SETTINGS_BOUNDS,
} from '../../models/rent-review-settings.model';

const SOURCE_LABEL: Record<string, string> = {
  platform: 'valeur de la plateforme',
  agency: "réglage de l'agence",
};

@Component({
  selector: 'app-rent-review-override-fields',
  standalone: true,
  imports: [FormsModule, NgIconComponent],
  templateUrl: './rent-review-override-fields.html',
  viewProviders: [provideIcons({ lucideRotateCcw })],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class RentReviewOverrideFields {
  overrides = input.required<IRentReviewSettingsOverrides>();
  effective = input.required<IRentReviewSettingsEffective>();
  saving = input<boolean>(false);

  save = output<IRentReviewSettingsOverrides>();

  readonly bounds = RENT_REVIEW_SETTINGS_BOUNDS;

  // Brouillon local : reflète `overrides()`, modifiable avant l'enregistrement.
  draft = signal<IRentReviewSettingsOverrides>({ cadence_months: null });

  isDirty = computed(() => this.overrides().cadence_months !== this.draft().cadence_months);
  isCustom = computed(() => this.draft().cadence_months !== null);

  constructor() {
    effect(() => this.draft.set({ ...this.overrides() }));
  }

  get sourceLabel(): string {
    return SOURCE_LABEL[this.effective().cadence_months.source] ?? '';
  }

  toggleCustom(): void {
    this.draft.update((d) => {
      if (d.cadence_months !== null) return { cadence_months: null };
      return { cadence_months: this.effective().cadence_months.value };
    });
  }

  setValue(value: number): void {
    this.draft.set({ cadence_months: value });
  }

  onSave(): void {
    this.save.emit(this.draft());
  }
}
