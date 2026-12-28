import { ChangeDetectionStrategy, Component, computed, effect, input, output, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { NgIconComponent, provideIcons } from '@ng-icons/core';
import { lucideRotateCcw } from '@ng-icons/lucide';

import {
  IReminderSettingsEffective,
  IReminderSettingsOverrides,
  REMINDER_SETTINGS_BOUNDS,
} from '../../models/reminder-settings.model';

const SOURCE_LABEL: Record<string, string> = {
  platform: 'valeur de la plateforme',
  agency: "réglage de l'agence",
  tenant: 'réglage personnel',
};

@Component({
  selector: 'app-reminder-override-fields',
  standalone: true,
  imports: [FormsModule, NgIconComponent],
  templateUrl: './reminder-override-fields.html',
  viewProviders: [provideIcons({ lucideRotateCcw })],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ReminderOverrideFields {
  overrides = input.required<IReminderSettingsOverrides>();
  effective = input.required<IReminderSettingsEffective>();
  saving = input<boolean>(false);

  save = output<IReminderSettingsOverrides>();

  readonly bounds = REMINDER_SETTINGS_BOUNDS;
  readonly numericFields = ['days_before', 'days_after', 'repeat_every'] as const;

  // Brouillon local : reflète `overrides()`, modifiable avant l'enregistrement.
  draft = signal<IReminderSettingsOverrides>({
    enabled: null,
    days_before: null,
    days_after: null,
    repeat_every: null,
  });

  isDirty = computed(() => {
    const o = this.overrides();
    const d = this.draft();
    return (
      o.enabled !== d.enabled ||
      o.days_before !== d.days_before ||
      o.days_after !== d.days_after ||
      o.repeat_every !== d.repeat_every
    );
  });

  constructor() {
    effect(() => this.draft.set({ ...this.overrides() }));
  }

  sourceLabel(field: keyof IReminderSettingsEffective): string {
    return SOURCE_LABEL[this.effective()[field].source] ?? '';
  }

  isCustom(field: keyof IReminderSettingsOverrides): boolean {
    return this.draft()[field] !== null;
  }

  toggleCustom(field: keyof IReminderSettingsOverrides): void {
    this.draft.update((d) => {
      if (d[field] !== null) {
        return { ...d, [field]: null };
      }
      const fallback = this.effective()[field].value;
      return { ...d, [field]: fallback } as IReminderSettingsOverrides;
    });
  }

  setValue(field: 'days_before' | 'days_after' | 'repeat_every', value: number): void {
    this.draft.update((d) => ({ ...d, [field]: value }));
  }

  setEnabled(value: boolean): void {
    this.draft.update((d) => ({ ...d, enabled: value }));
  }

  onSave(): void {
    this.save.emit(this.draft());
  }
}
