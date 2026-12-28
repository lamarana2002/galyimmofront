import { ChangeDetectionStrategy, Component, computed, effect, inject, input, signal } from '@angular/core';
import { DatePipe } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { NgIconComponent, provideIcons } from '@ng-icons/core';
import {
  lucideBanknoteArrowUp,
  lucidePencil,
  lucideTrash2,
  lucidePlus,
  lucideTriangleAlert,
} from '@ng-icons/lucide';

import { ToastService } from '../../../../shared/services/toast.service';
import { ConfirmDialogComponent } from '../../../../shared/components/confirm-dialog/confirm-dialog';
import { HasPermissionDirective } from '../../../../shared/directives/has-permission.directive';
import {
  ILateFeeTerms,
  LATE_FEE_SETTINGS_BOUNDS,
  LateFeeRateType,
} from '../../models/late-fee-settings.model';
import { LocationService } from '../../../properties/services/location.service';

type DraftTerms = Omit<ILateFeeTerms, 'since'>;

const DEFAULT_DRAFT: DraftTerms = {
  enabled: true,
  grace_days: 5,
  rate_type: 'percentage',
  rate_value: 2,
  cap_amount: null,
};

@Component({
  selector: 'app-lease-late-fee-terms-card',
  standalone: true,
  imports: [DatePipe, FormsModule, NgIconComponent, ConfirmDialogComponent, HasPermissionDirective],
  templateUrl: './lease-late-fee-terms-card.html',
  viewProviders: [
    provideIcons({ lucideBanknoteArrowUp, lucidePencil, lucideTrash2, lucidePlus, lucideTriangleAlert }),
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class LeaseLateFeeTermsCard {
  locationId = input.required<number>();
  terms      = input<ILateFeeTerms | null | undefined>(null);

  private readonly service = inject(LocationService);
  private readonly toast   = inject(ToastService);

  readonly bounds = LATE_FEE_SETTINGS_BOUNDS;

  currentTerms = signal<ILateFeeTerms | null>(null);

  showEditModal   = signal(false);
  saving          = signal(false);
  draft           = signal<DraftTerms>({ ...DEFAULT_DRAFT });
  capUnlimited    = computed(() => this.draft().cap_amount === null);

  showRemoveConfirm = signal(false);
  removing          = signal(false);

  rateValueBounds = computed(() =>
    this.draft().rate_type === 'fixed' ? this.bounds.rate_value_fixed : this.bounds.rate_value_percentage,
  );

  constructor() {
    effect(() => this.currentTerms.set(this.terms() ?? null));
  }

  openEdit(): void {
    const t = this.currentTerms();
    this.draft.set(
      t
        ? { enabled: t.enabled, grace_days: t.grace_days, rate_type: t.rate_type, rate_value: t.rate_value, cap_amount: t.cap_amount }
        : { ...DEFAULT_DRAFT },
    );
    this.showEditModal.set(true);
  }

  cancelEdit(): void {
    this.showEditModal.set(false);
  }

  setEnabled(value: boolean): void {
    this.draft.update((d) => ({ ...d, enabled: value }));
  }

  setGraceDays(value: number): void {
    this.draft.update((d) => ({ ...d, grace_days: value }));
  }

  setRateType(value: LateFeeRateType): void {
    this.draft.update((d) => ({ ...d, rate_type: value }));
  }

  setRateValue(value: number): void {
    this.draft.update((d) => ({ ...d, rate_value: value }));
  }

  toggleCapUnlimited(unlimited: boolean): void {
    this.draft.update((d) => ({ ...d, cap_amount: unlimited ? null : this.bounds.cap_amount.min + 1 }));
  }

  setCapAmount(value: number): void {
    this.draft.update((d) => ({ ...d, cap_amount: value }));
  }

  save(): void {
    if (this.saving()) return;
    this.saving.set(true);

    this.service.setLateFeeTerms(this.locationId(), this.draft()).subscribe({
      next: (res) => {
        this.currentTerms.set(res.data.late_fee_terms ?? null);
        this.saving.set(false);
        this.showEditModal.set(false);
        this.toast.success('Conditions de pénalité mises à jour. Pensez à l\'avenant papier si besoin.');
      },
      error: (err) => {
        this.saving.set(false);
        this.toast.error(err?.error?.message ?? 'Erreur lors de la mise à jour.');
      },
    });
  }

  confirmRemove(): void {
    this.showRemoveConfirm.set(true);
  }

  cancelRemove(): void {
    this.showRemoveConfirm.set(false);
  }

  remove(): void {
    if (this.removing()) return;
    this.removing.set(true);

    this.service.removeLateFeeTerms(this.locationId()).subscribe({
      next: () => {
        this.currentTerms.set(null);
        this.removing.set(false);
        this.showRemoveConfirm.set(false);
        this.toast.success('Pénalités retirées de ce bail.');
      },
      error: (err) => {
        this.removing.set(false);
        this.toast.error(err?.error?.message ?? 'Erreur lors du retrait.');
      },
    });
  }
}
