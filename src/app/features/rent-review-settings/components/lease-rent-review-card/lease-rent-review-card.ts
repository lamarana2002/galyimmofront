import { ChangeDetectionStrategy, Component, computed, effect, inject, input, output, signal } from '@angular/core';
import { DatePipe, DecimalPipe } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { NgIconComponent, provideIcons } from '@ng-icons/core';
import {
  lucideTrendingUp,
  lucideChevronDown,
  lucidePencil,
  lucideFileText,
  lucideCheck,
  lucideX,
} from '@ng-icons/lucide';

import { ToastService } from '../../../../shared/services/toast.service';
import { HasPermissionDirective } from '../../../../shared/directives/has-permission.directive';
import { LocationService } from '../../../properties/services/location.service';
import { RentReviewDecisionModal } from '../rent-review-decision-modal/rent-review-decision-modal';
import {
  IRentReviewHistoryEntry,
  IRentReviewSummary,
  RENT_REVIEW_SETTINGS_BOUNDS,
  RentReviewStatus,
} from '../../models/rent-review-settings.model';

const STATUS_BADGE_CLASS: Record<RentReviewStatus, string> = {
  not_due: '',
  due_soon: 'bg-orange-100 text-orange-700 border-orange-200',
  overdue: 'bg-red-100 text-red-600 border-red-200',
};

@Component({
  selector: 'app-lease-rent-review-card',
  standalone: true,
  imports: [DatePipe, DecimalPipe, FormsModule, NgIconComponent, HasPermissionDirective, RentReviewDecisionModal],
  templateUrl: './lease-rent-review-card.html',
  viewProviders: [
    provideIcons({
      lucideTrendingUp,
      lucideChevronDown,
      lucidePencil,
      lucideFileText,
      lucideCheck,
      lucideX,
    }),
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class LeaseRentReviewCard {
  locationId = input.required<number>();
  rentReview = input<IRentReviewSummary | null | undefined>(null);
  rentAmount = input<number>(0);
  monthlyCharges = input<number>(0);

  leaseUpdated = output<void>();

  private readonly service = inject(LocationService);
  private readonly toast = inject(ToastService);

  readonly bounds = RENT_REVIEW_SETTINGS_BOUNDS;
  readonly statusBadgeClass = STATUS_BADGE_CLASS;

  current = signal<IRentReviewSummary | null>(null);

  // Le back avance la date prévue d'une seule cadence à chaque décision (pour
  // éviter toute dérive, rent-review-agreement.md §4) : un bail qui a accumulé
  // plusieurs cycles de retard reste "overdue" tant qu'on ne l'a pas rattrapé
  // cycle par cycle. On calcule ce nombre ici pour que ce ne soit pas une
  // surprise après une première décision.
  cyclesLate = computed(() => {
    const rr = this.current();
    if (!rr || rr.status !== 'overdue' || !rr.next_review_on) return 0;

    const todayStr = new Date().toISOString().slice(0, 10);
    let cursor = rr.next_review_on;
    let count = 0;
    while (cursor < todayStr) {
      const [y, m, d] = cursor.split('-').map(Number);
      cursor = new Date(Date.UTC(y, m - 1 + rr.cadence_months, d)).toISOString().slice(0, 10);
      count++;
    }
    return count;
  });

  expanded = signal(false);
  historyLoaded = signal(false);
  historyLoading = signal(false);
  history = signal<IRentReviewHistoryEntry[]>([]);

  editingCadence = signal(false);
  cadenceDraft = signal(12);
  savingCadence = signal(false);

  showDecisionModal = signal(false);

  constructor() {
    effect(() => this.current.set(this.rentReview() ?? null));
  }

  toggle(): void {
    this.expanded.update((v) => !v);
    if (this.expanded() && !this.historyLoaded()) {
      this.loadHistory();
    }
  }

  loadHistory(): void {
    this.historyLoading.set(true);
    this.service.getRentReviews(this.locationId()).subscribe({
      next: (res) => {
        this.history.set(res.data);
        this.historyLoaded.set(true);
        this.historyLoading.set(false);
      },
      error: (err) => {
        this.historyLoading.set(false);
        this.toast.error(err?.error?.message ?? "Erreur lors du chargement de l'historique.");
      },
    });
  }

  statusLabel(status: RentReviewStatus, nextReviewOn: string | null): string {
    if (status === 'due_soon') return `Révision due le ${this.formatDate(nextReviewOn)}`;
    if (status === 'overdue') {
      const cycles = this.cyclesLate();
      if (cycles > 1) return `En retard de ${cycles} cycles (depuis le ${this.formatDate(nextReviewOn)})`;
      return `Révision en retard depuis le ${this.formatDate(nextReviewOn)}`;
    }
    return '';
  }

  private formatDate(value: string | null): string {
    if (!value) return '—';
    const [y, m, d] = value.split('-');
    return `${d}/${m}/${y}`;
  }

  openEditCadence(): void {
    this.cadenceDraft.set(this.current()?.cadence_months ?? 12);
    this.editingCadence.set(true);
  }

  cancelEditCadence(): void {
    this.editingCadence.set(false);
  }

  saveCadence(): void {
    if (this.savingCadence()) return;
    this.savingCadence.set(true);

    this.service.updateReviewSettings(this.locationId(), { cadence_months: this.cadenceDraft() }).subscribe({
      next: (res) => {
        this.current.set(res.data.rent_review ?? null);
        this.savingCadence.set(false);
        this.editingCadence.set(false);
        this.toast.success('Cadence de révision mise à jour pour ce bail.');
      },
      error: (err) => {
        this.savingCadence.set(false);
        this.toast.error(err?.error?.message ?? 'Erreur lors de la mise à jour.');
      },
    });
  }

  downloadAmendment(url: string): void {
    this.service.openRentReviewAmendment(url);
  }

  openDecisionModal(): void {
    this.showDecisionModal.set(true);
  }

  closeDecisionModal(): void {
    this.showDecisionModal.set(false);
  }

  onDecisionSaved(event: { lease: { rent_review?: IRentReviewSummary | null }; entry: IRentReviewHistoryEntry }): void {
    this.current.set(event.lease.rent_review ?? null);
    this.history.update((h) => [event.entry, ...h]);
    this.historyLoaded.set(true);
    this.showDecisionModal.set(false);
    this.leaseUpdated.emit();
  }
}
