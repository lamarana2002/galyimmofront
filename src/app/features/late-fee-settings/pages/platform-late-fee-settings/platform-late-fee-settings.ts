import { ChangeDetectionStrategy, Component, OnDestroy, OnInit, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { NgIconComponent, provideIcons } from '@ng-icons/core';
import { lucideBanknoteArrowUp, lucideAlertTriangle } from '@ng-icons/lucide';
import { Subject, takeUntil } from 'rxjs';

import { LoadingComponent } from '../../../../shared/components/loading/loading';
import { ToastService } from '../../../../shared/services/toast.service';
import { ILateFeeSettingsValues, LATE_FEE_SETTINGS_BOUNDS } from '../../models/late-fee-settings.model';
import { LateFeeSettingsService } from '../../services/late-fee-settings.service';

@Component({
  selector: 'app-platform-late-fee-settings',
  standalone: true,
  imports: [FormsModule, NgIconComponent, LoadingComponent],
  templateUrl: './platform-late-fee-settings.html',
  viewProviders: [provideIcons({ lucideBanknoteArrowUp, lucideAlertTriangle })],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class PlatformLateFeeSettings implements OnInit, OnDestroy {
  private readonly service = inject(LateFeeSettingsService);
  private readonly toast = inject(ToastService);
  private readonly destroy$ = new Subject<void>();

  readonly bounds = LATE_FEE_SETTINGS_BOUNDS;

  loading = signal(true);
  saving = signal(false);
  error = signal<string | null>(null);
  form = signal<ILateFeeSettingsValues | null>(null);

  // Le plafond est modélisé à part (case à cocher) car `cap_amount: 0` du
  // formulaire veut dire « pas de plafond », pas un montant nul.
  capUnlimited = computed(() => (this.form()?.cap_amount ?? 0) === 0);

  rateValueBounds = computed(() =>
    this.form()?.rate_type === 'fixed' ? this.bounds.rate_value_fixed : this.bounds.rate_value_percentage,
  );

  isValid = computed(() => {
    const f = this.form();
    if (!f) return false;
    const rateBounds = this.rateValueBounds();
    return (
      f.grace_days >= this.bounds.grace_days.min &&
      f.grace_days <= this.bounds.grace_days.max &&
      f.rate_value >= rateBounds.min &&
      f.rate_value <= rateBounds.max &&
      (f.cap_amount === null || (f.cap_amount >= 0 && f.cap_amount <= this.bounds.cap_amount.max))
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

  set<K extends keyof ILateFeeSettingsValues>(field: K, value: ILateFeeSettingsValues[K]): void {
    this.form.update((f) => (f ? { ...f, [field]: value } : f));
  }

  toggleCapUnlimited(unlimited: boolean): void {
    this.set('cap_amount', unlimited ? 0 : this.bounds.cap_amount.min + 1);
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
