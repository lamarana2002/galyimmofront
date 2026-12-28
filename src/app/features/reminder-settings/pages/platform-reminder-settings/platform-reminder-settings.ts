import { ChangeDetectionStrategy, Component, OnDestroy, OnInit, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { NgIconComponent, provideIcons } from '@ng-icons/core';
import { lucideBellRing, lucideAlertTriangle } from '@ng-icons/lucide';
import { Subject, takeUntil } from 'rxjs';

import { LoadingComponent } from '../../../../shared/components/loading/loading';
import { ToastService } from '../../../../shared/services/toast.service';
import { IReminderSettingsValues, REMINDER_SETTINGS_BOUNDS } from '../../models/reminder-settings.model';
import { ReminderSettingsService } from '../../services/reminder-settings.service';

@Component({
  selector: 'app-platform-reminder-settings',
  standalone: true,
  imports: [FormsModule, NgIconComponent, LoadingComponent],
  templateUrl: './platform-reminder-settings.html',
  viewProviders: [provideIcons({ lucideBellRing, lucideAlertTriangle })],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class PlatformReminderSettings implements OnInit, OnDestroy {
  private readonly service = inject(ReminderSettingsService);
  private readonly toast = inject(ToastService);
  private readonly destroy$ = new Subject<void>();

  readonly bounds = REMINDER_SETTINGS_BOUNDS;

  loading = signal(true);
  saving = signal(false);
  error = signal<string | null>(null);
  form = signal<IReminderSettingsValues | null>(null);

  isValid = computed(() => {
    const f = this.form();
    if (!f) return false;
    return (
      f.days_before >= this.bounds.days_before.min &&
      f.days_before <= this.bounds.days_before.max &&
      f.days_after >= this.bounds.days_after.min &&
      f.days_after <= this.bounds.days_after.max &&
      f.repeat_every >= this.bounds.repeat_every.min &&
      f.repeat_every <= this.bounds.repeat_every.max
    );
  });

  ngOnInit(): void {
    this.load();
  }

  ngOnDestroy(): void {
    this.destroy$.next();
    this.destroy$.complete();
  }

  load(): void {
    this.loading.set(true);
    this.error.set(null);
    this.service
      .getPlatform()
      .pipe(takeUntil(this.destroy$))
      .subscribe({
        next: (res) => {
          this.form.set(res.data);
          this.loading.set(false);
        },
        error: (err) => {
          this.error.set(err?.error?.message ?? 'Impossible de charger les réglages.');
          this.loading.set(false);
        },
      });
  }

  set<K extends keyof IReminderSettingsValues>(field: K, value: IReminderSettingsValues[K]): void {
    this.form.update((f) => (f ? { ...f, [field]: value } : f));
  }

  save(): void {
    const f = this.form();
    if (!f || !this.isValid() || this.saving()) return;

    this.saving.set(true);
    this.service
      .updatePlatform(f)
      .pipe(takeUntil(this.destroy$))
      .subscribe({
        next: (res) => {
          this.form.set(res.data);
          this.saving.set(false);
          this.toast.success('Réglages de la plateforme mis à jour.');
        },
        error: (err) => {
          this.saving.set(false);
          this.toast.error(err?.error?.message ?? 'Erreur lors de la mise à jour.');
        },
      });
  }
}
