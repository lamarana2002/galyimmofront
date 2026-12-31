import { ChangeDetectionStrategy, Component, OnDestroy, OnInit, inject, signal } from '@angular/core';
import { NgIconComponent, provideIcons } from '@ng-icons/core';
import { lucideTrendingUp, lucideAlertTriangle } from '@ng-icons/lucide';
import { Subject, takeUntil } from 'rxjs';

import { LoadingComponent } from '../../../../shared/components/loading/loading';
import { ToastService } from '../../../../shared/services/toast.service';
import { RentReviewOverrideFields } from '../../components/rent-review-override-fields/rent-review-override-fields';
import { IRentReviewSettingsOverrides, IRentReviewSettingsScoped } from '../../models/rent-review-settings.model';
import { RentReviewSettingsService } from '../../services/rent-review-settings.service';

@Component({
  selector: 'app-agency-rent-review-settings',
  standalone: true,
  imports: [NgIconComponent, LoadingComponent, RentReviewOverrideFields],
  templateUrl: './agency-rent-review-settings.html',
  viewProviders: [provideIcons({ lucideTrendingUp, lucideAlertTriangle })],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AgencyRentReviewSettings implements OnInit, OnDestroy {
  private readonly service = inject(RentReviewSettingsService);
  private readonly toast = inject(ToastService);
  private readonly destroy$ = new Subject<void>();

  loading = signal(true);
  saving = signal(false);
  error = signal<string | null>(null);
  settings = signal<IRentReviewSettingsScoped | null>(null);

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
      .getAgency()
      .pipe(takeUntil(this.destroy$))
      .subscribe({
        next: (res) => {
          this.settings.set(res.data);
          this.loading.set(false);
        },
        error: (err) => {
          this.error.set(err?.error?.message ?? 'Impossible de charger les réglages.');
          this.loading.set(false);
        },
      });
  }

  onSave(payload: IRentReviewSettingsOverrides): void {
    this.saving.set(true);
    this.service
      .updateAgency(payload)
      .pipe(takeUntil(this.destroy$))
      .subscribe({
        next: (res) => {
          this.settings.set(res.data);
          this.saving.set(false);
          this.toast.success('Réglages de révision de loyer mis à jour.');
        },
        error: (err) => {
          this.saving.set(false);
          this.toast.error(err?.error?.message ?? 'Erreur lors de la mise à jour.');
        },
      });
  }
}
