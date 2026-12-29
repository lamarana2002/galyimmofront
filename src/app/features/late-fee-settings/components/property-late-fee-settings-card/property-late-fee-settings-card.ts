import { ChangeDetectionStrategy, Component, OnDestroy, OnInit, inject, input, signal } from '@angular/core';
import { NgIconComponent, provideIcons } from '@ng-icons/core';
import { lucideBanknoteArrowUp, lucideChevronDown } from '@ng-icons/lucide';
import { Subject, takeUntil } from 'rxjs';

import { ToastService } from '../../../../shared/services/toast.service';
import { LateFeeOverrideFields } from '../late-fee-override-fields/late-fee-override-fields';
import { ILateFeeSettingsOverrides, ILateFeeSettingsScoped } from '../../models/late-fee-settings.model';
import { LateFeeSettingsService } from '../../services/late-fee-settings.service';

@Component({
  selector: 'app-property-late-fee-settings-card',
  standalone: true,
  imports: [NgIconComponent, LateFeeOverrideFields],
  templateUrl: './property-late-fee-settings-card.html',
  viewProviders: [provideIcons({ lucideBanknoteArrowUp, lucideChevronDown })],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class PropertyLateFeeSettingsCard implements OnInit, OnDestroy {
  propertyId = input.required<number>();

  private readonly service = inject(LateFeeSettingsService);
  private readonly toast = inject(ToastService);
  private readonly destroy$ = new Subject<void>();

  expanded = signal(false);
  loading = signal(true);
  saving = signal(false);
  settings = signal<ILateFeeSettingsScoped | null>(null);

  ngOnInit(): void {
    this.load();
  }

  toggle(): void {
    this.expanded.update((v) => !v);
  }

  ngOnDestroy(): void {
    this.destroy$.next();
    this.destroy$.complete();
  }

  load(): void {
    this.loading.set(true);
    this.service
      .getProperty(this.propertyId())
      .pipe(takeUntil(this.destroy$))
      .subscribe({
        next: (res) => {
          this.settings.set(res.data);
          this.loading.set(false);
        },
        error: () => this.loading.set(false),
      });
  }

  onSave(payload: ILateFeeSettingsOverrides): void {
    this.saving.set(true);
    this.service
      .updateProperty(this.propertyId(), payload)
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
