import { Component, inject, OnInit, OnDestroy, computed, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { NgIconComponent, provideIcons } from '@ng-icons/core';
import {
  lucideHammer,
  lucideSearch,
  lucidePlus,
  lucidePencil,
  lucideTrash2,
  lucidePhone,
  lucideArchiveRestore,
  lucideWrench,
  lucideZap,
  lucideWind,
  lucideKey,
  lucidePaintbrush,
  lucideCircleHelp,
} from '@ng-icons/lucide';
import { Subject, takeUntil } from 'rxjs';

import { TicketCategory } from '../../../tickets/models/ticket.model';
import { getTicketCategoryLabel } from '../../../tickets/utils/ticket.utils';
import { IVendor } from '../../models/vendor.model';
import { VendorService, VendorArchivedFilter } from '../../services/vendor.service';
import { ToastService } from '../../../../shared/services/toast.service';
import { HasPermissionDirective } from '../../../../shared/directives/has-permission.directive';
import { VendorModal } from '../../components/modals/vendor-modal/vendor-modal';

import { Pagination } from '../../../../shared/components/pagination/pagination';
import { LoadingComponent } from '../../../../shared/components/loading/loading';
import { EmptyStateComponent } from '../../../../shared/components/empty-state/empty-state';
import { ConfirmDialogComponent } from '../../../../shared/components/confirm-dialog/confirm-dialog';

const SPECIALTY_ICONS: Record<TicketCategory, string> = {
  plumbing: 'lucideWrench',
  electrical: 'lucideZap',
  air_conditioning: 'lucideWind',
  carpentry: 'lucideHammer',
  locksmith: 'lucideKey',
  painting: 'lucidePaintbrush',
  other: 'lucideCircleHelp',
};

type ArchivedFilterValue = 'all' | 'actifs' | 'archived';

@Component({
  selector: 'app-vendors',
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
    NgIconComponent,
    HasPermissionDirective,
    VendorModal,
    Pagination,
    LoadingComponent,
    EmptyStateComponent,
    ConfirmDialogComponent,
  ],
  templateUrl: './vendors.html',
  viewProviders: [
    provideIcons({
      lucideHammer,
      lucideSearch,
      lucidePlus,
      lucidePencil,
      lucideTrash2,
      lucidePhone,
      lucideArchiveRestore,
      lucideWrench,
      lucideZap,
      lucideWind,
      lucideKey,
      lucidePaintbrush,
      lucideCircleHelp,
    }),
  ],
})
export class Vendors implements OnInit, OnDestroy {
  private readonly service = inject(VendorService);
  private readonly toast = inject(ToastService);
  private readonly destroy$ = new Subject<void>();

  // ── État ──────────────────────────────────────────────────────
  loading = signal(true);
  error = signal<string | null>(null);
  deleteLoading = signal(false);
  restoreLoading = signal<number | null>(null);

  // ── Données ───────────────────────────────────────────────────
  vendors = signal<IVendor[]>([]);

  // ── Pagination ────────────────────────────────────────────────
  currentPage = signal(1);
  itemsPerPage = signal(15);
  totalItems = signal(0);

  // ── Filtres ───────────────────────────────────────────────────
  searchQuery = signal('');
  activeSpecialty = signal<TicketCategory | 'all'>('all');
  activeArchived = signal<ArchivedFilterValue>('actifs');

  // ── Modales ───────────────────────────────────────────────────
  showModal = signal(false);
  editingVendor = signal<IVendor | null>(null);
  deleteTarget = signal<IVendor | null>(null);

  readonly archivedFilters: { label: string; value: ArchivedFilterValue }[] = [
    { label: 'Actifs', value: 'actifs' },
    { label: 'Archivés', value: 'archived' },
    { label: 'Tous', value: 'all' },
  ];

  readonly specialtyFilters: { label: string; value: TicketCategory | 'all' }[] = [
    { label: 'Toutes', value: 'all' },
    { label: 'Plomberie', value: 'plumbing' },
    { label: 'Électricité', value: 'electrical' },
    { label: 'Climatisation', value: 'air_conditioning' },
    { label: 'Menuiserie', value: 'carpentry' },
    { label: 'Serrurerie', value: 'locksmith' },
    { label: 'Peinture', value: 'painting' },
    { label: 'Autre', value: 'other' },
  ];

  deleteMessage = computed(() => {
    const t = this.deleteTarget();
    return t
      ? `${t.nom} sera archivé s'il est déjà assigné à un signalement, ou supprimé définitivement sinon.`
      : '';
  });

  totalPages = computed(() => Math.ceil(this.totalItems() / this.itemsPerPage()));

  // ── Lifecycle ─────────────────────────────────────────────────
  ngOnInit(): void {
    this.loadAll();
  }

  ngOnDestroy(): void {
    this.destroy$.next();
    this.destroy$.complete();
  }

  // ── Chargement ────────────────────────────────────────────────
  loadAll(page = 1): void {
    this.loading.set(true);
    this.error.set(null);

    const specialty = this.activeSpecialty();
    const archived: VendorArchivedFilter | undefined =
      this.activeArchived() === 'archived' ? 'only' : this.activeArchived() === 'all' ? 'with' : undefined;

    this.service
      .findAll({
        page,
        perPage: this.itemsPerPage(),
        search: this.searchQuery(),
        specialty: specialty === 'all' ? undefined : specialty,
        archived,
      })
      .pipe(takeUntil(this.destroy$))
      .subscribe({
        next: (response) => {
          this.vendors.set(response.data);
          this.currentPage.set(response.current_page);
          this.itemsPerPage.set(response.per_page);
          this.totalItems.set(response.total);
          this.loading.set(false);
        },
        error: (err) => {
          this.error.set(err?.error?.message ?? 'Erreur lors du chargement.');
          this.loading.set(false);
        },
      });
  }

  resetFilters(): void {
    this.searchQuery.set('');
    this.activeSpecialty.set('all');
    this.activeArchived.set('actifs');
    this.loadAll();
  }

  onSearchChange(value: string): void {
    this.searchQuery.set(value);
    this.loadAll();
  }

  onSpecialtyFilterChange(value: TicketCategory | 'all'): void {
    this.activeSpecialty.set(value);
    this.loadAll();
  }

  onArchivedFilterChange(value: ArchivedFilterValue): void {
    this.activeArchived.set(value);
    this.loadAll();
  }

  onPageChange(page: number): void {
    if (page < 1 || page > this.totalPages()) return;
    this.loadAll(page);
  }

  // ── Modales ───────────────────────────────────────────────────
  openAdd(): void {
    this.editingVendor.set(null);
    this.showModal.set(true);
  }

  openEdit(v: IVendor): void {
    this.editingVendor.set(v);
    this.showModal.set(true);
  }

  closeModal(): void {
    this.showModal.set(false);
    this.editingVendor.set(null);
  }

  onSaved(vendor: IVendor): void {
    const isEdit = !!this.editingVendor();
    this.closeModal();
    this.toast.success(isEdit ? `Prestataire « ${vendor.nom} » modifié.` : `Prestataire « ${vendor.nom} » ajouté.`);
    this.loadAll(this.currentPage());
  }

  confirmDelete(v: IVendor): void {
    this.deleteTarget.set(v);
  }

  cancelDelete(): void {
    this.deleteTarget.set(null);
  }

  deleteVendor(): void {
    const target = this.deleteTarget();
    if (!target) return;

    this.deleteLoading.set(true);
    this.service
      .delete(target.id)
      .pipe(takeUntil(this.destroy$))
      .subscribe({
        next: () => {
          this.toast.success(`Prestataire « ${target.nom} » supprimé ou archivé.`);
          this.deleteTarget.set(null);
          this.deleteLoading.set(false);
          const newPage = this.vendors().length === 1 && this.currentPage() > 1 ? this.currentPage() - 1 : this.currentPage();
          this.loadAll(newPage);
        },
        error: (err) => {
          this.toast.error(err?.error?.message ?? 'Erreur lors de la suppression.');
          this.deleteLoading.set(false);
        },
      });
  }

  restoreVendor(v: IVendor): void {
    this.restoreLoading.set(v.id);
    this.service
      .restore(v.id)
      .pipe(takeUntil(this.destroy$))
      .subscribe({
        next: () => {
          this.toast.success(`Prestataire « ${v.nom} » restauré.`);
          this.restoreLoading.set(null);
          this.loadAll(this.currentPage());
        },
        error: (err) => {
          this.toast.error(err?.error?.message ?? 'Erreur lors de la restauration.');
          this.restoreLoading.set(null);
        },
      });
  }

  // ── Helpers ───────────────────────────────────────────────────
  getSpecialtyLabel(c: TicketCategory): string {
    return getTicketCategoryLabel(c);
  }

  getSpecialtyIcon(c: TicketCategory): string {
    return SPECIALTY_ICONS[c] ?? 'lucideCircleHelp';
  }

  getInitials(nom: string): string {
    return nom
      .trim()
      .split(/\s+/)
      .slice(0, 2)
      .map((p) => p[0]?.toUpperCase() ?? '')
      .join('');
  }
}
