import { Component, Input, OnInit, OnDestroy, computed, inject, signal } from '@angular/core';
import { CommonModule, DatePipe, DecimalPipe } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { NgIconComponent, provideIcons } from '@ng-icons/core';
import {
  lucideReceipt,
  lucideX,
  lucideLock,
  lucideWallet,
  lucideDownload,
  lucidePlus,
  lucideTrash2,
  lucideBanknoteArrowUp,
  lucideAlertTriangle,
  lucideFileText,
} from '@ng-icons/lucide';
import { Subject, takeUntil } from 'rxjs';

import {
  CreateAdjustmentPayload,
  IStatement,
  IStatementAdjustment,
  IStatementList,
  PayoutMethod,
} from '../../models/statement.model';
import { StatementService } from '../../services/statement.service';
import { ToastService } from '../../../../shared/services/toast.service';
import { HasPermissionDirective } from '../../../../shared/directives/has-permission.directive';
import { LoadingComponent } from '../../../../shared/components/loading/loading';
import { TicketService } from '../../../tickets/services/ticket.service';

const METHOD_LABELS: Record<PayoutMethod, string> = {
  cash: 'Espèces',
  bank_transfer: 'Virement bancaire',
  orange_money: 'Orange Money',
  mobile_money: 'Mobile Money',
  cheque: 'Chèque',
};

@Component({
  selector: 'app-landlord-statements',
  standalone: true,
  imports: [CommonModule, FormsModule, DatePipe, DecimalPipe, NgIconComponent, HasPermissionDirective, LoadingComponent],
  templateUrl: './landlord-statements.html',
  viewProviders: [
    provideIcons({
      lucideReceipt,
      lucideX,
      lucideLock,
      lucideWallet,
      lucideDownload,
      lucidePlus,
      lucideTrash2,
      lucideBanknoteArrowUp,
      lucideAlertTriangle,
      lucideFileText,
    }),
  ],
})
export class LandlordStatements implements OnInit, OnDestroy {
  @Input({ required: true }) landlordId!: number;

  private readonly ticketService = inject(TicketService);

  private readonly service  = inject(StatementService);
  private readonly toast    = inject(ToastService);
  private readonly destroy$ = new Subject<void>();

  readonly methodLabels = METHOD_LABELS;
  readonly methodOptions = Object.entries(METHOD_LABELS).map(([value, label]) => ({ value, label }));

  // ── Liste ─────────────────────────────────────────────────────
  loading = signal(true);
  error   = signal<string | null>(null);
  list    = signal<IStatementList | null>(null);
  closingPeriod = signal<string | null>(null);

  // ── Détail ────────────────────────────────────────────────────
  selectedPeriod = signal<string | null>(null);
  detail         = signal<IStatement | null>(null);
  detailLoading  = signal(false);
  detailError    = signal<string | null>(null);

  // ── Reversement ───────────────────────────────────────────────
  showPayoutModal = signal(false);
  payoutDate      = signal<string>(new Date().toISOString().slice(0, 10));
  payoutMethod    = signal<PayoutMethod>('bank_transfer');
  payoutReference = signal('');
  payoutSaving    = signal(false);
  payoutError     = signal<string | null>(null);

  // ── Ajustements en attente ───────────────────────────────────
  pendingAdjustments = signal<IStatementAdjustment[]>([]);
  loadingAdjustments = signal(false);
  showAddAdjustment  = signal(false);
  adjustmentAmount   = signal<number | null>(null);
  adjustmentLabel    = signal('');
  adjustmentDate     = signal<string>(new Date().toISOString().slice(0, 10));
  savingAdjustment   = signal(false);
  adjustmentError    = signal<string | null>(null);

  isClosedView = computed(() => this.detail()?.status === 'closed' || this.detail()?.status === 'paid');

  ngOnInit(): void {
    this.loadList();
    this.loadPendingAdjustments();
  }

  ngOnDestroy(): void {
    this.destroy$.next();
    this.destroy$.complete();
  }

  // ── Chargement ────────────────────────────────────────────────
  loadList(): void {
    this.loading.set(true);
    this.error.set(null);
    this.service.findList(this.landlordId)
      .pipe(takeUntil(this.destroy$))
      .subscribe({
        next: (res) => {
          this.list.set(res.data);
          this.loading.set(false);
        },
        error: (err) => {
          this.error.set(err?.error?.message ?? 'Erreur lors du chargement des relevés.');
          this.loading.set(false);
        },
      });
  }

  loadPendingAdjustments(): void {
    this.loadingAdjustments.set(true);
    this.service.findPendingAdjustments(this.landlordId)
      .pipe(takeUntil(this.destroy$))
      .subscribe({
        next: (res) => {
          this.pendingAdjustments.set(res.data);
          this.loadingAdjustments.set(false);
        },
        error: () => this.loadingAdjustments.set(false),
      });
  }

  // ── Détail d'un relevé ───────────────────────────────────────
  openDetail(period: string): void {
    this.selectedPeriod.set(period);
    this.detail.set(null);
    this.detailError.set(null);
    this.detailLoading.set(true);

    this.service.findOne(this.landlordId, period)
      .pipe(takeUntil(this.destroy$))
      .subscribe({
        next: (res) => {
          this.detail.set(res.data);
          this.detailLoading.set(false);
        },
        error: (err) => {
          this.detailError.set(err?.error?.message ?? 'Erreur lors du chargement du relevé.');
          this.detailLoading.set(false);
        },
      });
  }

  closeDetail(): void {
    this.selectedPeriod.set(null);
    this.detail.set(null);
  }

  // ── Clôture ───────────────────────────────────────────────────
  closeStatement(period: string): void {
    this.closingPeriod.set(period);
    this.service.close(this.landlordId, period)
      .pipe(takeUntil(this.destroy$))
      .subscribe({
        next: (res) => {
          this.closingPeriod.set(null);
          this.toast.success(`Relevé ${res.data.period} clôturé.`);
          this.loadList();
          this.loadPendingAdjustments();
          if (this.selectedPeriod() === period) {
            this.detail.set(res.data);
          }
        },
        error: (err) => {
          this.closingPeriod.set(null);
          this.toast.error(err?.error?.message ?? 'Erreur lors de la clôture du relevé.');
        },
      });
  }

  // ── PDF ───────────────────────────────────────────────────────
  downloadPdf(period: string): void {
    this.service.openPdf(this.landlordId, period);
  }

  // ── Reversement ───────────────────────────────────────────────
  openPayout(): void {
    this.payoutDate.set(new Date().toISOString().slice(0, 10));
    this.payoutMethod.set('bank_transfer');
    this.payoutReference.set('');
    this.payoutError.set(null);
    this.showPayoutModal.set(true);
  }

  closePayout(): void {
    this.showPayoutModal.set(false);
  }

  confirmPayout(): void {
    const period = this.detail()?.period;
    if (!period || this.payoutSaving()) return;

    this.payoutSaving.set(true);
    this.payoutError.set(null);

    this.service.payout(this.landlordId, period, {
      paid_at: this.payoutDate(),
      method: this.payoutMethod(),
      reference: this.payoutReference().trim() || undefined,
    })
      .pipe(takeUntil(this.destroy$))
      .subscribe({
        next: (res) => {
          this.payoutSaving.set(false);
          this.showPayoutModal.set(false);
          this.detail.set(res.data);
          this.toast.success('Reversement enregistré.');
          this.loadList();
        },
        error: (err) => {
          this.payoutSaving.set(false);
          this.payoutError.set(err?.error?.message ?? "Erreur lors de l'enregistrement du reversement.");
        },
      });
  }

  // ── Ajustements ───────────────────────────────────────────────
  openAddAdjustment(): void {
    this.adjustmentAmount.set(null);
    this.adjustmentLabel.set('');
    this.adjustmentDate.set(new Date().toISOString().slice(0, 10));
    this.adjustmentError.set(null);
    this.showAddAdjustment.set(true);
  }

  closeAddAdjustment(): void {
    this.showAddAdjustment.set(false);
  }

  saveAdjustment(): void {
    const amount = this.adjustmentAmount();
    const label = this.adjustmentLabel().trim();
    if (amount === null || !label || this.savingAdjustment()) return;

    this.savingAdjustment.set(true);
    this.adjustmentError.set(null);

    const payload: CreateAdjustmentPayload = { amount, label, date: this.adjustmentDate() };

    this.service.addAdjustment(this.landlordId, payload)
      .pipe(takeUntil(this.destroy$))
      .subscribe({
        next: () => {
          this.savingAdjustment.set(false);
          this.showAddAdjustment.set(false);
          this.toast.success('Ajustement ajouté.');
          this.loadPendingAdjustments();
          this.loadList();
        },
        error: (err) => {
          this.savingAdjustment.set(false);
          this.adjustmentError.set(err?.error?.message ?? "Erreur lors de l'ajout de l'ajustement.");
        },
      });
  }

  deleteAdjustment(adjustment: IStatementAdjustment): void {
    this.service.deleteAdjustment(adjustment.id)
      .pipe(takeUntil(this.destroy$))
      .subscribe({
        next: () => {
          this.toast.success('Ajustement retiré.');
          this.loadPendingAdjustments();
          this.loadList();
        },
        error: (err) => {
          this.toast.error(err?.error?.message ?? "Erreur lors du retrait de l'ajustement.");
        },
      });
  }

  // Facture du prestataire jointe au signalement d'origine (vendor-workflow-delivery.md §4).
  viewProof(adjustment: IStatementAdjustment): void {
    if (!adjustment.ticket_id) return;
    this.ticketService.openInvoice(adjustment.ticket_id);
  }
}
