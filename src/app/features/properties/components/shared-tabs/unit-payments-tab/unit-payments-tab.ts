import {
  Component,
  Input,
  OnChanges,
  Output,
  EventEmitter,
  inject,
  signal,
  computed,
  SimpleChanges,
} from '@angular/core';
import { CommonModule, DatePipe, DecimalPipe } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { NgIconComponent, provideIcons } from '@ng-icons/core';
import {
  lucidePlus,
  lucideBanknote,
  lucideDownload,
  lucideCheckCircle,
  lucideClock,
  lucideAlertTriangle,
  lucideEye,
  lucideFileText,
  lucideChevronRight,
  lucideRefreshCw,
  lucideCalendar,
} from '@ng-icons/lucide';
import { FactureService } from '../../../../../features/payments/services/facture.service';
import { Facture, FacturePayment, FactureStatus } from '../../../../../features/payments/models/facture.model';
import {
  formatPaymentPeriod,
  getFactureStatusBadgeClass,
  getFactureStatusDotClass,
  getFactureStatusLabel,
  getPaymentMethodLabel,
} from '../../../../../features/payments/utils/payment.utils';
import { PaymentDetailDrawer } from './payment-detail-drawer';
import { PaymentModalComponent } from '../../../../../shared/components/payment-modal/payment-modal';
import { ToastService } from '../../../../../shared/services/toast.service';
import { LoadingComponent } from '../../../../../shared/components/loading/loading';
import { EmptyStateComponent } from '../../../../../shared/components/empty-state/empty-state';
import { ConfirmDialogComponent } from '../../../../../shared/components/confirm-dialog/confirm-dialog';
import { HasPermissionDirective } from '../../../../../shared/directives/has-permission.directive';

@Component({
  selector: 'app-unit-payments-tab',
  standalone: true,
  imports: [CommonModule, FormsModule, NgIconComponent, DatePipe, DecimalPipe, PaymentDetailDrawer, PaymentModalComponent, LoadingComponent, EmptyStateComponent, ConfirmDialogComponent, HasPermissionDirective],
  providers: [
    provideIcons({
      lucidePlus,
      lucideBanknote,
      lucideDownload,
      lucideCheckCircle,
      lucideClock,
      lucideAlertTriangle,
      lucideEye,
      lucideFileText,
      lucideChevronRight,
      lucideRefreshCw,
      lucideCalendar,
    }),
  ],
  templateUrl: './unit-payments-tab.html',
})
export class UnitPaymentsTab implements OnChanges {
  @Input() locationId: number | null = null;
  @Output() addPayment = new EventEmitter<void>();

  private factureService = inject(FactureService);
  private toast = inject(ToastService);

  factures = signal<Facture[]>([]);
  selectedFacture = signal<Facture | null>(null);
  payments = signal<FacturePayment[]>([]);
  drawerPayment = signal<FacturePayment | null>(null);
  showFacturePaymentModal = signal(false);

  isLoadingFactures = signal(false);
  isLoadingPayments = signal(false);

  showWaiveConfirm = signal(false);
  waivingLateFee   = signal(false);

  // ── Filtres ────────────────────────────────────────────────────
  searchQuery = signal('');
  selectedMonth = signal<number | null>(null);
  selectedYear = signal<number | null>(null);

  readonly months = [
    { value: 1, label: 'Janvier' },
    { value: 2, label: 'Février' },
    { value: 3, label: 'Mars' },
    { value: 4, label: 'Avril' },
    { value: 5, label: 'Mai' },
    { value: 6, label: 'Juin' },
    { value: 7, label: 'Juillet' },
    { value: 8, label: 'Août' },
    { value: 9, label: 'Septembre' },
    { value: 10, label: 'Octobre' },
    { value: 11, label: 'Novembre' },
    { value: 12, label: 'Décembre' },
  ];

  availableYears = computed(() => {
    const years = new Set(this.factures().map((f) => new Date(f.period_start).getFullYear()));
    return Array.from(years).sort((a, b) => b - a);
  });

  hasActiveFilters = computed(
    () => !!this.searchQuery() || this.selectedMonth() !== null || this.selectedYear() !== null,
  );

  // Les échéances se règlent dans l'ordre (front-changes.md §8.2 B) : seule la
  // plus ancienne échéance ouverte (unpaid/partial) du bail est payable directement.
  oldestOpenFacture = computed(() => {
    const open = this.factures().filter((f) => f.status === 'unpaid' || f.status === 'partial');
    return open.sort(
      (a, b) => new Date(a.period_start).getTime() - new Date(b.period_start).getTime(),
    )[0] ?? null;
  });

  canPaySelectedFacture = computed(() => {
    const selected = this.selectedFacture();
    const oldest = this.oldestOpenFacture();
    return !!selected && !!oldest && selected.id === oldest.id;
  });

  filteredFactures = computed(() => {
    const search = this.searchQuery().trim().toLowerCase();
    const month = this.selectedMonth();
    const year = this.selectedYear();

    return this.factures().filter((f) => {
      if (search && !f.reference.toLowerCase().includes(search)) return false;

      const periodStart = new Date(f.period_start);
      if (month !== null && periodStart.getMonth() + 1 !== month) return false;
      if (year !== null && periodStart.getFullYear() !== year) return false;

      return true;
    });
  });

  ngOnChanges(changes: SimpleChanges): void {
    if (changes['locationId'] && this.locationId) {
      this.resetFilters();
      this.loadFactures();
    }
  }

  setSearch(value: string): void {
    this.searchQuery.set(value);
  }

  setMonth(value: string): void {
    this.selectedMonth.set(value ? +value : null);
  }

  setYear(value: string): void {
    this.selectedYear.set(value ? +value : null);
  }

  resetFilters(): void {
    this.searchQuery.set('');
    this.selectedMonth.set(null);
    this.selectedYear.set(null);
  }

  loadFactures(): void {
    if (!this.locationId) return;
    this.isLoadingFactures.set(true);
    this.selectedFacture.set(null);
    this.payments.set([]);

    this.factureService.getByLocation(this.locationId).subscribe({
      next: (res) => {
        this.factures.set(res.data ?? []);
        this.isLoadingFactures.set(false);
      },
      error: () => {
        this.isLoadingFactures.set(false);
      },
    });
  }

  selectFacture(facture: Facture): void {
    this.selectedFacture.set(facture);
    this.isLoadingPayments.set(true);
    this.payments.set([]);

    this.factureService.getById(facture.id).subscribe({
      next: (res) => {
        this.payments.set(res.data.payments ?? []);
        this.selectedFacture.set(res.data);
        this.isLoadingPayments.set(false);
      },
      error: () => {
        this.isLoadingPayments.set(false);
      },
    });
  }

  openDrawer(payment: FacturePayment): void {
    this.drawerPayment.set(payment);
  }

  closeDrawer(): void {
    this.drawerPayment.set(null);
  }

  onAddPayment(): void {
    this.addPayment.emit();
  }

  payFacture(): void {
    this.showFacturePaymentModal.set(true);
  }

  closeFacturePaymentModal(): void {
    this.showFacturePaymentModal.set(false);
  }

  onFacturePaymentSuccess(payment: FacturePayment): void {
    this.showFacturePaymentModal.set(false);
    this.toast.success(
      payment.receipt_number
        ? `Paiement enregistré avec succès. Reçu ${payment.receipt_number}.`
        : 'Paiement enregistré avec succès.',
    );
    const current = this.selectedFacture();
    this.loadFactures();
    if (current) this.selectFacture(current);
  }

  reload(): void {
    this.loadFactures();
  }

  formatPeriod(start: string, end: string): string {
    return formatPaymentPeriod(start, end);
  }

  getMethodLabel(method: string): string {
    return getPaymentMethodLabel(method);
  }

  getProgressPercent(facture: Facture): number {
    if (!facture.amount) return 0;
    return Math.min(100, Math.round((facture.paid_amount / facture.amount) * 100));
  }

  getStatusLabel(status: FactureStatus): string {
    return getFactureStatusLabel(status);
  }

  getStatusDotClass(status: FactureStatus): string {
    return getFactureStatusDotClass(status);
  }

  getStatusBadgeClass(status: FactureStatus): string {
    return getFactureStatusBadgeClass(status);
  }

  confirmWaiveLateFee(): void {
    this.showWaiveConfirm.set(true);
  }

  cancelWaiveLateFee(): void {
    this.showWaiveConfirm.set(false);
  }

  waiveLateFee(): void {
    const facture = this.selectedFacture();
    if (!facture || this.waivingLateFee()) return;

    this.waivingLateFee.set(true);
    this.factureService.waiveLateFee(facture.id).subscribe({
      next: (res) => {
        this.selectedFacture.set(res.data);
        this.factures.update((list) => list.map((f) => (f.id === res.data.id ? res.data : f)));
        this.waivingLateFee.set(false);
        this.showWaiveConfirm.set(false);
        this.toast.success('Pénalité annulée.');
      },
      error: (err) => {
        this.waivingLateFee.set(false);
        this.toast.error(err?.error?.message ?? "Erreur lors de l'annulation.");
      },
    });
  }
}
