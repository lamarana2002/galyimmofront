import { ChangeDetectionStrategy, Component, OnDestroy, OnInit, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { NgIconComponent, provideIcons } from '@ng-icons/core';
import { lucideTrendingUp, lucideAlertTriangle } from '@ng-icons/lucide';
import { Subject, takeUntil } from 'rxjs';

import { LoadingComponent } from '../../../../shared/components/loading/loading';
import { ToastService } from '../../../../shared/services/toast.service';
import { IRentReviewSettingsValues, RENT_REVIEW_SETTINGS_BOUNDS } from '../../models/rent-review-settings.model';
import { RentReviewSettingsService } from '../../services/rent-review-settings.service';

@Component({
  selector: 'app-platform-rent-review-settings',
  standalone: true,
  imports: [FormsModule, NgIconComponent, LoadingComponent],
  templateUrl: './platform-rent-review-settings.html',
  viewProviders: [provideIcons({ lucideTrendingUp, lucideAlertTriangle })],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class PlatformRentReviewSettings implements OnInit, OnDestroy {
  private readonly service = inject(RentReviewSettingsService);
  private readonly toast = inject(ToastService);
  private readonly destroy$ = new Subject<void>();

  readonly bounds = RENT_REVIEW_SETTINGS_BOUNDS;

  loading = signal(true);
  saving = signal(false);
  error = signal<string | null>(null);
  form = signal<IRentReviewSettingsValues | null>(null);

  isValid = computed(() => {
    const f = this.form();
    if (!f) return false;
    return f.cadence_months >= this.bounds.cadence_months.min && f.cadence_months <= this.bounds.cadence_months.max;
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

  setCadence(value: number): void {
    this.form.update((f) => (f ? { ...f, cadence_months: value } : f));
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
