import { ChangeDetectionStrategy, Component, computed, inject, input, OnInit, output, signal } from '@angular/core';
import { DatePipe, DecimalPipe } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { NgIconComponent, provideIcons } from '@ng-icons/core';
import { lucideTrendingUp, lucideX, lucideTriangleAlert } from '@ng-icons/lucide';

import { ToastService } from '../../../../shared/services/toast.service';
import { LocationService, CreateRentReviewPayload } from '../../../properties/services/location.service';
import { FactureService } from '../../../payments/services/facture.service';
import { IRentReviewHistoryEntry } from '../../models/rent-review-settings.model';
import { ILocationModel } from '../../../properties/models/location.model';

type Decision = 'revise' | 'skip';

@Component({
  selector: 'app-rent-review-decision-modal',
  standalone: true,
  imports: [DatePipe, DecimalPipe, FormsModule, NgIconComponent],
  templateUrl: './rent-review-decision-modal.html',
  viewProviders: [provideIcons({ lucideTrendingUp, lucideX, lucideTriangleAlert })],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class RentReviewDecisionModal implements OnInit {
  locationId = input.required<number>();
  rentAmount = input<number>(0);
  monthlyCharges = input<number>(0);

  close = output<void>();
  saved = output<{ lease: ILocationModel; entry: IRentReviewHistoryEntry }>();

  private readonly locationService = inject(LocationService);
  private readonly factureService = inject(FactureService);
  private readonly toast = inject(ToastService);

  decision = signal<Decision>('revise');
  newRentAmount = signal(0);
  changeCharges = signal(false);
  newMonthlyCharges = signal(0);
  effectiveFrom = signal<string | null>(null);
  confirmLargeIncrease = signal(false);
  note = signal('');
  submitting = signal(false);

  loadingDates = signal(true);
  eligibleDates = signal<string[]>([]);

  increasePercent = computed(() => {
    const old = this.rentAmount();
    if (!old) return 0;
    return Math.round(((this.newRentAmount() - old) / old) * 1000) / 10;
  });

  needsConfirmation = computed(() => this.decision() === 'revise' && this.increasePercent() > 20);

  isValid = computed(() => {
    if (this.decision() === 'skip') return true;
    return (
      this.newRentAmount() > 0 &&
      !!this.effectiveFrom() &&
      (!this.needsConfirmation() || this.confirmLargeIncrease())
    );
  });

  ngOnInit(): void {
    this.newRentAmount.set(this.rentAmount());
    this.newMonthlyCharges.set(this.monthlyCharges());
    this.loadEligibleDates();
  }

  private loadEligibleDates(): void {
    this.loadingDates.set(true);
    const today = new Date().toISOString().slice(0, 10);

    this.factureService.getByLocation(this.locationId()).subscribe({
      next: (res) => {
        const dates = Array.from(
          new Set((res.data ?? []).map((f) => f.date_echeance).filter((d) => d >= today)),
        ).sort();
        this.eligibleDates.set(dates);
        if (dates.length > 0) this.effectiveFrom.set(dates[0]);
        this.loadingDates.set(false);
      },
      error: () => {
        this.loadingDates.set(false);
      },
    });
  }

  setDecision(value: Decision): void {
    this.decision.set(value);
  }

  onClose(): void {
    this.close.emit();
  }

  submit(): void {
    if (!this.isValid() || this.submitting()) return;
    this.submitting.set(true);

    const payload: CreateRentReviewPayload =
      this.decision() === 'skip'
        ? { decision: 'skip', note: this.note() || undefined }
        : {
            decision: 'revise',
            new_rent_amount: this.newRentAmount(),
            ...(this.changeCharges() ? { new_monthly_charges: this.newMonthlyCharges() } : {}),
            effective_from: this.effectiveFrom()!,
            confirm_large_increase: this.confirmLargeIncrease(),
            note: this.note() || undefined,
          };

    this.locationService.createRentReview(this.locationId(), payload).subscribe({
      next: (res) => {
        this.submitting.set(false);
        this.toast.success(
          this.decision() === 'revise' ? 'Révision enregistrée.' : 'Décision enregistrée : pas de révision ce cycle-ci.',
        );
        this.saved.emit({ lease: res.lease, entry: res.data });
      },
      error: (err) => {
        this.submitting.set(false);
        this.toast.error(err?.error?.message ?? "Erreur lors de l'enregistrement.");
      },
    });
  }
}
