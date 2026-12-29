import { ChangeDetectionStrategy, Component, OnDestroy, OnInit, inject, signal } from '@angular/core';
import { NgIconComponent, provideIcons } from '@ng-icons/core';
import { lucideBanknoteArrowUp, lucideAlertTriangle } from '@ng-icons/lucide';
import { Subject, takeUntil } from 'rxjs';

import { LoadingComponent } from '../../../../shared/components/loading/loading';
import { ToastService } from '../../../../shared/services/toast.service';
import { LateFeeOverrideFields } from '../../components/late-fee-override-fields/late-fee-override-fields';
import { ILateFeeSettingsOverrides, ILateFeeSettingsScoped } from '../../models/late-fee-settings.model';
import { LateFeeSettingsService } from '../../services/late-fee-settings.service';

@Component({
  selector: 'app-agency-late-fee-settings',
  standalone: true,
  imports: [NgIconComponent, LoadingComponent, LateFeeOverrideFields],
  templateUrl: './agency-late-fee-settings.html',
  viewProviders: [provideIcons({ lucideBanknoteArrowUp, lucideAlertTriangle })],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AgencyLateFeeSettings implements OnInit, OnDestroy {
  private readonly service = inject(LateFeeSettingsService);
  private readonly toast = inject(ToastService);
  private readonly destroy$ = new Subject<void>();

  loading = signal(true);
  saving = signal(false);
  error = signal<string | null>(null);
  settings = signal<ILateFeeSettingsScoped | null>(null);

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

  onSave(payload: ILateFeeSettingsOverrides): void {
    this.saving.set(true);
    this.service
      .updateAgency(payload)
      .pipe(takeUntil(this.destroy$))
      .subscribe({
        next: (res) => {
          this.settings.set(res.data);
          this.saving.set(false);
          this.toast.success('Réglages des pénalités mis à jour.');
        },
        error: (err) => {
          this.saving.set(false);
          this.toast.error(err?.error?.message ?? 'Erreur lors de la mise à jour.');
        },
      });
  }
}
