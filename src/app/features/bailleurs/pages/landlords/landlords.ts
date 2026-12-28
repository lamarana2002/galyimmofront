import { Component, inject, OnInit, OnDestroy, computed, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { NgIconComponent, provideIcons } from '@ng-icons/core';
import {
  lucideHandshake, lucideUserCheck, lucideWallet, lucideSearch,
  lucidePlus, lucideLayoutGrid, lucideList,
  lucideEye, lucidePencil, lucideTrash2, lucidePhone, lucideMail,
  lucideTriangleAlert, lucideRefreshCw, lucideArchiveRestore, lucideKeyRound,
} from '@ng-icons/lucide';
import { Subject, takeUntil } from 'rxjs';

import { ILandlord } from '../../models/landlord.model';
import { LandlordService, LandlordArchivedFilter } from '../../services/landlord.service';
import { ToastService } from '../../../../shared/services/toast.service';
import { LandlordModal } from '../../components/modals/landlord-modal/landlord-modal';
import { getInitials as getInitialsFromName } from '../../../structures/utils/structure.utils';

import { Pagination }             from '../../../../shared/components/pagination/pagination';
import { LoadingComponent }       from '../../../../shared/components/loading/loading';
import { EmptyStateComponent }    from '../../../../shared/components/empty-state/empty-state';
import { ConfirmDialogComponent } from '../../../../shared/components/confirm-dialog/confirm-dialog';

type ArchivedFilterValue = 'all' | 'actifs' | 'archived';

@Component({
  selector: 'app-landlords',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterLink, NgIconComponent, LandlordModal,
            Pagination, LoadingComponent, EmptyStateComponent, ConfirmDialogComponent],
  templateUrl: './landlords.html',
  viewProviders: [provideIcons({
    lucideHandshake, lucideUserCheck, lucideWallet, lucideSearch,
    lucidePlus, lucideLayoutGrid, lucideList,
    lucideEye, lucidePencil, lucideTrash2, lucidePhone, lucideMail,
    lucideTriangleAlert, lucideRefreshCw, lucideArchiveRestore, lucideKeyRound,
  })],
})
export class Landlords implements OnInit, OnDestroy {

  private readonly service  = inject(LandlordService);
  private readonly toast    = inject(ToastService);
  private readonly destroy$ = new Subject<void>();

  // ── État ──────────────────────────────────────────────────────
  loading        = signal(true);
  error          = signal<string | null>(null);
  deleteLoading  = signal(false);
  restoreLoading = signal<number | null>(null);

  // ── Données ───────────────────────────────────────────────────
  landlords = signal<ILandlord[]>([]);

  // ── Pagination ────────────────────────────────────────────────
  currentPage  = signal(1);
  itemsPerPage = signal(12);
  totalItems   = signal(0);

  // ── UI ────────────────────────────────────────────────────────
  viewMode       = signal<'grid' | 'table'>('grid');
  searchQuery    = signal('');
  activeArchived = signal<ArchivedFilterValue>('actifs');

  // ── Modales ───────────────────────────────────────────────────
  showModal         = signal(false);
  editingLandlord    = signal<ILandlord | null>(null);
  deleteTarget       = signal<ILandlord | null>(null);

  // ── Filtres ───────────────────────────────────────────────────
  readonly archivedFilters: { label: string; value: ArchivedFilterValue }[] = [
    { label: 'Actifs',   value: 'actifs'   },
    { label: 'Archivés', value: 'archived' },
    { label: 'Tous',     value: 'all'      },
  ];

  // ── Computed ──────────────────────────────────────────────────
  deleteMessage = computed(() => {
    const t = this.deleteTarget();
    return t
      ? `${t.full_name} sera archivé. S'il n'a jamais eu de mandat, sa fiche sera définitivement supprimée.`
      : '';
  });

  kpis = computed(() => {
    const all = this.landlords();
    return [
      {
        label:     'Bailleurs',
        value:     this.totalItems(),
        icon:      'lucideHandshake',
        bgClass:   'bg-primary-100',
        iconClass: 'text-primary-700',
      },
      {
        label:     'Avec accès au portail',
        value:     all.filter(l => l.has_access).length,
        icon:      'lucideUserCheck',
        bgClass:   'bg-green-100',
        iconClass: 'text-green-600',
      },
      {
        label:     'À reverser (page)',
        value:     all.reduce((sum, l) => sum + (l.balance_due || 0), 0).toLocaleString('fr-FR') + ' GNF',
        icon:      'lucideWallet',
        bgClass:   'bg-amber-100',
        iconClass: 'text-amber-600',
      },
    ];
  });

  totalPages = computed(() =>
    Math.ceil(this.totalItems() / this.itemsPerPage())
  );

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

    const archived: LandlordArchivedFilter | undefined =
      this.activeArchived() === 'archived' ? 'only' : this.activeArchived() === 'all' ? 'with' : undefined;

    this.service.findAll({
      page,
      perPage: this.itemsPerPage(),
      search: this.searchQuery(),
      archived,
    })
      .pipe(takeUntil(this.destroy$))
      .subscribe({
        next: (response) => {
          this.landlords.set(response.data);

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
    this.activeArchived.set('actifs');
    this.loadAll();
  }

  onSearchChange(value: string): void {
    this.searchQuery.set(value);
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
    this.editingLandlord.set(null);
    this.showModal.set(true);
  }

  openEdit(l: ILandlord): void {
    this.editingLandlord.set(l);
    this.showModal.set(true);
  }

  closeModal(): void {
    this.showModal.set(false);
    this.editingLandlord.set(null);
  }

  onSaved(landlord: ILandlord): void {
    const isEdit = !!this.editingLandlord();
    this.closeModal();
    this.toast.success(
      isEdit
        ? `Bailleur « ${landlord.full_name} » modifié.`
        : `Bailleur « ${landlord.full_name} » ajouté.`
    );
    this.loadAll(this.currentPage());
  }

  confirmDelete(l: ILandlord): void {
    this.deleteTarget.set(l);
  }

  cancelDelete(): void {
    this.deleteTarget.set(null);
  }

  deleteLandlord(): void {
    const target = this.deleteTarget();
    if (!target) return;

    this.deleteLoading.set(true);

    this.service.delete(target.id)
      .pipe(takeUntil(this.destroy$))
      .subscribe({
        next: () => {
          this.toast.success(`Bailleur « ${target.full_name} » archivé.`);
          this.deleteTarget.set(null);
          this.deleteLoading.set(false);
          const newPage = this.landlords().length === 1 && this.currentPage() > 1
            ? this.currentPage() - 1
            : this.currentPage();
          this.loadAll(newPage);
        },
        error: (err) => {
          this.toast.error(err?.error?.message ?? "Impossible d'archiver ce bailleur.");
          this.deleteLoading.set(false);
        },
      });
  }

  restoreLandlord(l: ILandlord): void {
    this.restoreLoading.set(l.id);

    this.service.restore(l.id)
      .pipe(takeUntil(this.destroy$))
      .subscribe({
        next: () => {
          this.toast.success(`Bailleur « ${l.full_name} » restauré.`);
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
  getInitials(l: ILandlord): string {
    return getInitialsFromName(`${l.prenom ?? ''} ${l.nom ?? ''}`);
  }
}
