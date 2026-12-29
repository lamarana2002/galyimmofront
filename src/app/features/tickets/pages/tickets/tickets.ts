import { Component, OnInit, OnDestroy, computed, inject, signal } from '@angular/core';
import { CommonModule, DatePipe } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { NgIconComponent, provideIcons } from '@ng-icons/core';
import {
  lucideMessageCircleWarning,
  lucideClock,
  lucideCheckCircle,
  lucideXCircle,
  lucideRefreshCw,
  lucideSearch,
  lucideSearchX,
  lucideWrench,
  lucideZap,
  lucideWind,
  lucideHammer,
  lucideKey,
  lucidePaintbrush,
  lucideCircleHelp,
  lucideUser,
  lucidePhone,
  lucideMail,
  lucideHome,
  lucideX,
  lucideBanknote,
  lucideUpload,
  lucideFileText,
  lucideEye,
  lucideTrash2,
} from '@ng-icons/lucide';
import { Subject, takeUntil } from 'rxjs';

import { ITicket, TicketCategory, TicketStatus } from '../../models/ticket.model';
import { TicketService } from '../../services/ticket.service';
import { ToastService } from '../../../../shared/services/toast.service';
import {
  getTicketCategoryLabel,
  getTicketStatusBadgeClass,
  getTicketStatusDotClass,
  getTicketStatusLabel,
} from '../../utils/ticket.utils';
import { IVendor } from '../../../vendors/models/vendor.model';
import { VendorService } from '../../../vendors/services/vendor.service';

import { Pagination } from '../../../../shared/components/pagination/pagination';
import { LoadingComponent } from '../../../../shared/components/loading/loading';
import { EmptyStateComponent } from '../../../../shared/components/empty-state/empty-state';
import { HasPermissionDirective } from '../../../../shared/directives/has-permission.directive';

const CATEGORY_ICONS: Record<TicketCategory, string> = {
  plumbing: 'lucideWrench',
  electrical: 'lucideZap',
  air_conditioning: 'lucideWind',
  carpentry: 'lucideHammer',
  locksmith: 'lucideKey',
  painting: 'lucidePaintbrush',
  other: 'lucideCircleHelp',
};

@Component({
  selector: 'app-tickets',
  standalone: true,
  imports: [CommonModule, FormsModule, DatePipe, NgIconComponent, Pagination, LoadingComponent, EmptyStateComponent, HasPermissionDirective],
  templateUrl: './tickets.html',
  viewProviders: [
    provideIcons({
      lucideMessageCircleWarning,
      lucideClock,
      lucideCheckCircle,
      lucideXCircle,
      lucideRefreshCw,
      lucideSearch,
      lucideSearchX,
      lucideWrench,
      lucideZap,
      lucideWind,
      lucideHammer,
      lucideKey,
      lucidePaintbrush,
      lucideCircleHelp,
      lucideUser,
      lucidePhone,
      lucideMail,
      lucideHome,
      lucideX,
      lucideBanknote,
      lucideUpload,
      lucideFileText,
      lucideEye,
      lucideTrash2,
    }),
  ],
})
export class Tickets implements OnInit, OnDestroy {
  private readonly service = inject(TicketService);
  private readonly vendorService = inject(VendorService);
  private readonly toast = inject(ToastService);
  private readonly destroy$ = new Subject<void>();

  // ── État ────────────────────────────────────────────────────────
  loading = signal(true);
  error = signal<string | null>(null);
  updateLoading = signal(false);
  assigningVendor = signal(false);
  savingCost = signal(false);
  uploadingInvoice = signal(false);
  removingInvoice = signal(false);
  billingLandlord = signal(false);

  // ── Données ─────────────────────────────────────────────────────
  tickets = signal<ITicket[]>([]);
  openCount = signal(0);
  selectedTicket = signal<ITicket | null>(null);
  noteDraft = signal('');
  costDraft = signal<number | null>(null);
  vendorOptions = signal<IVendor[]>([]);

  // ── Pagination ──────────────────────────────────────────────────
  currentPage = signal(1);
  itemsPerPage = signal(15);
  totalItems = signal(0);

  // ── Filtres ─────────────────────────────────────────────────────
  searchQuery = signal('');
  activeStatus = signal<TicketStatus | 'all'>('all');
  activeCategory = signal<TicketCategory | 'all'>('all');

  readonly statusFilters: { label: string; value: TicketStatus | 'all' }[] = [
    { label: 'Tous', value: 'all' },
    { label: 'Ouverts', value: 'open' },
    { label: 'En cours', value: 'in_progress' },
    { label: 'Résolus', value: 'resolved' },
    { label: 'Fermés', value: 'closed' },
  ];

  readonly categoryFilters: { label: string; value: TicketCategory | 'all' }[] = [
    { label: 'Toutes', value: 'all' },
    { label: 'Plomberie', value: 'plumbing' },
    { label: 'Électricité', value: 'electrical' },
    { label: 'Climatisation', value: 'air_conditioning' },
    { label: 'Menuiserie', value: 'carpentry' },
    { label: 'Serrurerie', value: 'locksmith' },
    { label: 'Peinture', value: 'painting' },
    { label: 'Autre', value: 'other' },
  ];

  filteredTickets = computed(() => {
    const q = this.searchQuery().trim().toLowerCase();
    if (!q) return this.tickets();
    return this.tickets().filter(
      (t) =>
        t.titre.toLowerCase().includes(q) ||
        (t.locataire?.full_name.toLowerCase().includes(q) ?? false) ||
        t.unite_location.unit_code.toLowerCase().includes(q),
    );
  });

  totalPages = computed(() => Math.ceil(this.totalItems() / this.itemsPerPage()));

  // ── Lifecycle ───────────────────────────────────────────────────
  ngOnInit(): void {
    this.loadAll();
  }

  ngOnDestroy(): void {
    this.destroy$.next();
    this.destroy$.complete();
  }

  // ── Chargement ──────────────────────────────────────────────────
  loadAll(page = 1): void {
    this.loading.set(true);
    this.error.set(null);

    const status = this.activeStatus();
    const category = this.activeCategory();
    this.service
      .findAll({
        page,
        per_page: this.itemsPerPage(),
        status: status === 'all' ? undefined : status,
        category: category === 'all' ? undefined : category,
      })
      .pipe(takeUntil(this.destroy$))
      .subscribe({
        next: (res) => {
          this.tickets.set(res.data);
          this.openCount.set(res.meta.open_count);
          this.currentPage.set(res.meta.current_page);
          this.itemsPerPage.set(res.meta.per_page);
          this.totalItems.set(res.meta.total);
          this.loading.set(false);
        },
        error: (err) => {
          this.error.set(err?.error?.message ?? 'Erreur lors du chargement des signalements.');
          this.loading.set(false);
        },
      });
  }

  // ── Filtres ─────────────────────────────────────────────────────
  onSearchChange(value: string): void {
    this.searchQuery.set(value);
  }

  onStatusFilterChange(status: TicketStatus | 'all'): void {
    this.activeStatus.set(status);
    this.loadAll(1);
  }

  onCategoryFilterChange(category: TicketCategory | 'all'): void {
    this.activeCategory.set(category);
    this.loadAll(1);
  }

  resetFilters(): void {
    this.searchQuery.set('');
    this.activeStatus.set('all');
    this.activeCategory.set('all');
    this.loadAll(1);
  }

  onPageChange(page: number): void {
    if (page < 1 || page > this.totalPages()) return;
    this.loadAll(page);
  }

  // ── Détail ──────────────────────────────────────────────────────
  openDetail(ticket: ITicket): void {
    this.selectedTicket.set(ticket);
    this.noteDraft.set(ticket.note_agence ?? '');
    this.costDraft.set(ticket.cost);
    this.loadVendorOptions(ticket.category);
  }

  closeDetail(): void {
    this.selectedTicket.set(null);
    this.noteDraft.set('');
    this.costDraft.set(null);
    this.vendorOptions.set([]);
  }

  private loadVendorOptions(category: TicketCategory): void {
    this.vendorService
      .findAll({ specialty: category, perPage: 50 })
      .pipe(takeUntil(this.destroy$))
      .subscribe({
        next: (res) => this.vendorOptions.set(res.data),
        error: () => this.vendorOptions.set([]),
      });
  }

  changeStatus(status: TicketStatus): void {
    const t = this.selectedTicket();
    if (!t) return;

    this.updateLoading.set(true);
    this.service.update(t.id, { status }).pipe(takeUntil(this.destroy$)).subscribe({
      next: (res) => {
        this.updateLoading.set(false);
        this.selectedTicket.set(res.data);
        this.toast.success('Signalement mis à jour.');
        this.loadAll(this.currentPage());
      },
      error: (err) => {
        this.updateLoading.set(false);
        this.toast.error(err?.error?.message ?? 'Erreur lors de la mise à jour.');
      },
    });
  }

  saveNote(): void {
    const t = this.selectedTicket();
    if (!t) return;

    this.updateLoading.set(true);
    this.service.update(t.id, { note_agence: this.noteDraft() }).pipe(takeUntil(this.destroy$)).subscribe({
      next: (res) => {
        this.updateLoading.set(false);
        this.selectedTicket.set(res.data);
        this.toast.success('Note enregistrée.');
        this.loadAll(this.currentPage());
      },
      error: (err) => {
        this.updateLoading.set(false);
        this.toast.error(err?.error?.message ?? "Erreur lors de l'enregistrement de la note.");
      },
    });
  }

  // ── Prestataire ─────────────────────────────────────────────────
  assignVendor(vendorId: number | null): void {
    const t = this.selectedTicket();
    if (!t) return;

    this.assigningVendor.set(true);
    this.service.assignVendor(t.id, vendorId).pipe(takeUntil(this.destroy$)).subscribe({
      next: (res) => {
        this.assigningVendor.set(false);
        this.selectedTicket.set(res.data);
        this.toast.success(vendorId ? 'Prestataire assigné.' : 'Prestataire retiré.');
        this.loadAll(this.currentPage());
      },
      error: (err) => {
        this.assigningVendor.set(false);
        this.toast.error(err?.error?.message ?? "Erreur lors de l'assignation.");
      },
    });
  }

  // ── Coût ────────────────────────────────────────────────────────
  saveCost(): void {
    const t = this.selectedTicket();
    if (!t) return;

    this.savingCost.set(true);
    this.service.update(t.id, { cost: this.costDraft() }).pipe(takeUntil(this.destroy$)).subscribe({
      next: (res) => {
        this.savingCost.set(false);
        this.selectedTicket.set(res.data);
        this.toast.success('Coût enregistré.');
      },
      error: (err) => {
        this.savingCost.set(false);
        this.toast.error(err?.error?.message ?? "Erreur lors de l'enregistrement du coût.");
      },
    });
  }

  // ── Facture du prestataire ──────────────────────────────────────
  onInvoiceFileSelected(event: Event): void {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    input.value = '';
    if (!file) return;

    const t = this.selectedTicket();
    if (!t) return;

    this.uploadingInvoice.set(true);
    this.service.uploadInvoice(t.id, file).pipe(takeUntil(this.destroy$)).subscribe({
      next: (res) => {
        this.uploadingInvoice.set(false);
        this.selectedTicket.set(res.data);
        this.toast.success('Facture ajoutée.');
      },
      error: (err) => {
        this.uploadingInvoice.set(false);
        this.toast.error(err?.error?.message ?? "Erreur lors de l'envoi de la facture.");
      },
    });
  }

  viewInvoice(): void {
    const t = this.selectedTicket();
    if (!t) return;
    this.service.openInvoice(t.id);
  }

  removeInvoice(): void {
    const t = this.selectedTicket();
    if (!t) return;

    this.removingInvoice.set(true);
    this.service.deleteInvoice(t.id).pipe(takeUntil(this.destroy$)).subscribe({
      next: (res) => {
        this.removingInvoice.set(false);
        this.selectedTicket.set(res.data);
        this.toast.success('Facture retirée.');
      },
      error: (err) => {
        this.removingInvoice.set(false);
        this.toast.error(err?.error?.message ?? 'Erreur lors du retrait de la facture.');
      },
    });
  }

  // ── Facturation au bailleur ─────────────────────────────────────
  billLandlord(): void {
    const t = this.selectedTicket();
    if (!t) return;

    this.billingLandlord.set(true);
    this.service.billLandlord(t.id).pipe(takeUntil(this.destroy$)).subscribe({
      next: (res) => {
        this.billingLandlord.set(false);
        this.selectedTicket.set(res.data);
        this.toast.success('Réparation facturée au bailleur.');
        this.loadAll(this.currentPage());
      },
      error: (err) => {
        this.billingLandlord.set(false);
        this.toast.error(err?.error?.message ?? 'Erreur lors de la facturation au bailleur.');
      },
    });
  }

  // ── Helpers ─────────────────────────────────────────────────────
  getStatusLabel(status: TicketStatus): string {
    return getTicketStatusLabel(status);
  }

  getStatusBadgeClass(status: TicketStatus): string {
    return getTicketStatusBadgeClass(status);
  }

  getStatusDotClass(status: TicketStatus): string {
    return getTicketStatusDotClass(status);
  }

  getCategoryLabel(category: TicketCategory): string {
    return getTicketCategoryLabel(category);
  }

  getCategoryIcon(category: TicketCategory): string {
    return CATEGORY_ICONS[category] ?? 'lucideCircleHelp';
  }

  getNextStatusLabel(status: TicketStatus): string {
    return status === 'open' ? 'Rouvrir' : getTicketStatusLabel(status);
  }
}
