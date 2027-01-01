import { Component, computed, inject, OnDestroy, OnInit, signal } from '@angular/core';
import { CommonModule, DatePipe, DecimalPipe } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { NgIconComponent, provideIcons } from '@ng-icons/core';
import {
  lucideFileText,
  lucideShieldCheck,
  lucideClock,
  lucideBanknote,
  lucideSearch,
  lucideRefreshCw,
  lucideArrowRight,
  lucideDownload,
  lucideHome,
  lucideUsers,
  lucideChevronRight,
  lucideTriangleAlert,
  lucideAlertTriangle,
  lucideRotateCcw,
  lucideX,
} from '@ng-icons/lucide';
import { Subject, takeUntil } from 'rxjs';

import { LocationService } from '../../services/location.service';
import { ILocationModel } from '../../models/location.model';
import { ToastService } from '../../../../shared/services/toast.service';
import { SecureFileService } from '../../../../shared/services/secure-file.service';
import { Pagination } from '../../../../shared/components/pagination/pagination';
import { LoadingComponent } from '../../../../shared/components/loading/loading';
import { EmptyStateComponent } from '../../../../shared/components/empty-state/empty-state';
import { LocationStatusEnum } from '../../enums/location-status.enum';
import { LocationHelper } from '../../utils/location.utils';
import { RenewLocationModal } from '../../../../shared/components/renew-location-modal/renew-location-modal';
import { RenewLocationPayload } from '../../interfaces/renew-location-payload.interface';
import { TerminateLeaseModal } from '../../components/modals/terminate-lease-modal/terminate-lease-modal';
import { TerminateLocationPayload } from '../../interfaces/terminate-location-payload.interface';

@Component({
  selector: 'app-contrats',
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
    RouterLink,
    NgIconComponent,
    DatePipe,
    DecimalPipe,
    Pagination,
    LoadingComponent,
    EmptyStateComponent,
    RenewLocationModal,
    TerminateLeaseModal,
  ],
  templateUrl: './contrats.html',
  viewProviders: [
    provideIcons({
      lucideFileText,
      lucideShieldCheck,
      lucideClock,
      lucideBanknote,
      lucideSearch,
      lucideRefreshCw,
      lucideArrowRight,
      lucideDownload,
      lucideHome,
      lucideUsers,
      lucideChevronRight,
      lucideTriangleAlert,
      lucideAlertTriangle,
      lucideRotateCcw,
      lucideX,
    }),
  ],
})
export class Contrats implements OnInit, OnDestroy {
  private readonly locationService = inject(LocationService);
  private readonly toast = inject(ToastService);
  readonly fileService = inject(SecureFileService);
  private readonly route = inject(ActivatedRoute);
  private readonly destroy$ = new Subject<void>();

  // Vient d'une notification "fin_de_bail" (?location_id=…) : surligne la ligne
  // correspondante si elle est visible sur la page chargée.
  highlightedLocationId = signal<number | null>(null);

  LocationStatusEnum = LocationStatusEnum;
  LocationHelper = LocationHelper;


  loading = signal(true);
  error = signal<string | null>(null);
  allLocations = signal<ILocationModel[]>([]);
  filteredLocations = signal<ILocationModel[]>([]);

  currentPage = signal(1);
  itemsPerPage = signal(12);
  totalItems = signal(0);

  searchQuery = signal('');
  activeStatus = signal<'all' | 'active' | 'expired' | 'terminated' | 'pending'>('all');
  activeTerm = signal<'all' | 'ending_soon' | 'ended'>('all');
  // Lien direct depuis les alertes du dashboard (?overdue=1).
  overdueOnly = signal(false);
  // Lien direct depuis le dashboard (?review=due) — baux dont la révision de
  // loyer est due ou en retard. Filtre serveur, comme term.
  reviewDueOnly = signal(false);

  // Actions
  renewingId = signal<number | null>(null);
  terminatingId = signal<number | null>(null);

  // Renouvellement modal
  showRenewModal = signal(false);
  pendingRenewLocation = signal<ILocationModel | null>(null);

  // Résiliation
  showTerminateConfirm = signal(false);
  pendingTerminateLocation = signal<ILocationModel | null>(null);

  readonly statusFilters: Array<{
    label: string;
    value: 'all' | 'active' | 'expired' | 'terminated' | 'pending';
  }> = [
    { label: 'Tous', value: 'all' },
    { label: 'Actifs', value: 'active' },
    { label: 'Expirés', value: 'expired' },
    { label: 'Résiliés', value: 'terminated' },
    { label: 'En attente', value: 'pending' },
  ];

  readonly termFilters: Array<{
    label: string;
    value: 'all' | 'ending_soon' | 'ended';
  }> = [
    { label: 'Toutes échéances', value: 'all' },
    { label: 'Se termine bientôt', value: 'ending_soon' },
    { label: 'Terminé : à traiter', value: 'ended' },
  ];

  readonly totalPages = computed(() => Math.ceil(this.totalItems() / this.itemsPerPage()));

  readonly kpis = computed(() => {
    const all = this.allLocations();
    return [
      {
        label: 'Total contrats',
        value: all.length,
        icon: 'lucideFileText',
        bgClass: 'bg-primary-100',
        iconClass: 'text-primary-700',
      },
      {
        label: 'Contrats actifs',
        value: all.filter((location) => location.status === LocationStatusEnum.ACTIVE).length,
        icon: 'lucideShieldCheck',
        bgClass: 'bg-green-100',
        iconClass: 'text-green-600',
      },
      {
        label: 'Contrats expirés',
        value: all.filter((location) => location.status === 'expired').length,
        icon: 'lucideClock',
        bgClass: 'bg-gray-100',
        iconClass: 'text-gray-500',
      },
      {
        label: 'Loyer mensuel total',
        value: all.reduce((sum, location) => sum + (location.rent_amount ?? 0), 0),
        icon: 'lucideBanknote',
        bgClass: 'bg-secondary-100',
        iconClass: 'text-secondary-700',
      },
      {
        label: 'Total en retard',
        value: all.reduce((sum, location) => sum + (location.financial_summary?.overdue ?? 0), 0),
        icon: 'lucideAlertTriangle',
        bgClass: 'bg-red-100',
        iconClass: 'text-red-600',
      },
    ];
  });

  ngOnInit(): void {
    const params = this.route.snapshot.queryParamMap;
    const locationId = params.get('location_id');
    this.highlightedLocationId.set(locationId ? Number(locationId) : null);

    const term = params.get('term');
    if (term === 'ended' || term === 'ending_soon') this.activeTerm.set(term);

    this.overdueOnly.set(params.get('overdue') === '1');
    this.reviewDueOnly.set(params.get('review') === 'due');

    this.loadContracts();
  }

  ngOnDestroy(): void {
    this.destroy$.next();
    this.destroy$.complete();
  }

  loadContracts(page = 1): void {
    this.loading.set(true);
    this.error.set(null);

    const term = this.activeTerm();
    this.locationService
      .findAll({
        page,
        perPage: this.itemsPerPage(),
        term: term === 'all' ? undefined : term,
        review: this.reviewDueOnly() ? 'due' : undefined,
      })
      .pipe(takeUntil(this.destroy$))
      .subscribe({
        next: (response) => {
          this.allLocations.set(response.data);
          this.applyFilters();
          this.currentPage.set(response.current_page);
          this.itemsPerPage.set(response.per_page);
          this.totalItems.set(response.total);
          this.loading.set(false);

          const highlighted = this.highlightedLocationId();
          if (highlighted && !response.data.some((l) => l.id === highlighted)) {
            this.toast.info('Le bail recherché ne figure pas sur cette page : essayez de le retrouver via la recherche.');
          }
        },
        error: (err) => {
          this.error.set(err?.error?.message ?? 'Erreur lors du chargement des contrats.');
          this.loading.set(false);
        },
      });
  }

  applyFilters(): void {
    let result = [...this.allLocations()];

    if (this.searchQuery().trim()) {
      const q = this.searchQuery().toLowerCase();
      result = result.filter(
        (l) =>
          l.reference?.toLowerCase().includes(q) ||
          l.locataire?.nom?.toLowerCase().includes(q) ||
          l.locataire?.prenom?.toLowerCase().includes(q) ||
          l.property?.name?.toLowerCase().includes(q) ||
          l.unite_location?.unit_number?.toString().toLowerCase().includes(q) ||
          l.description?.toLowerCase().includes(q),
      );
    }

    if (this.activeStatus() !== 'all') {
      result = result.filter((l) => l.status === this.activeStatus());
    }

    if (this.overdueOnly()) {
      result = result.filter((l) => l.payment_status === 'en retard');
    }

    this.filteredLocations.set(result);
  }

  onSearchChange(query: string): void {
    this.searchQuery.set(query);
    this.applyFilters();
  }

  onStatusFilterChange(status: 'all' | 'active' | 'expired' | 'terminated' | 'pending'): void {
    this.activeStatus.set(status);
    this.applyFilters();
  }

  onTermFilterChange(term: 'all' | 'ending_soon' | 'ended'): void {
    this.activeTerm.set(term);
    this.loadContracts(1);
  }

  resetFilters(): void {
    this.searchQuery.set('');
    this.activeStatus.set('all');
    this.activeTerm.set('all');
    this.reviewDueOnly.set(false);
    this.loadContracts(1);
  }

  clearReviewDueFilter(): void {
    this.reviewDueOnly.set(false);
    this.loadContracts(1);
  }

  onPageChange(page: number): void {
    if (page < 1 || page > Math.ceil(this.totalItems() / this.itemsPerPage())) {
      return;
    }
    this.loadContracts(page);
  }

  renewContract(location: ILocationModel): void {
    this.pendingRenewLocation.set(location);
    this.showRenewModal.set(true);
  }

  confirmRenew(payload: RenewLocationPayload): void {
    const location = this.pendingRenewLocation();
    if (!location) return;

    this.renewingId.set(location.id);
    this.showRenewModal.set(false);
    this.locationService
      .renew(location.id, payload)
      .pipe(takeUntil(this.destroy$))
      .subscribe({
        next: (response) => {
          if (response.success) {
            this.toast.success('Contrat renouvelé avec succès.');
            this.loadContracts(this.currentPage());
          }
          this.renewingId.set(null);
          this.pendingRenewLocation.set(null);
        },
        error: (err) => {
          this.toast.error(err?.error?.message ?? 'Erreur lors du renouvellement du contrat.');
          this.renewingId.set(null);
          this.pendingRenewLocation.set(null);
        },
      });
  }

  terminateContract(location: ILocationModel): void {
    this.pendingTerminateLocation.set(location);
    this.showTerminateConfirm.set(true);
  }

  cancelTerminate(): void {
    this.showTerminateConfirm.set(false);
    this.pendingTerminateLocation.set(null);
  }

  confirmTerminate(payload?: TerminateLocationPayload): void {
    const location = this.pendingTerminateLocation();
    if (!location || this.terminatingId()) return;

    this.terminatingId.set(location.id);
    this.locationService
      .terminate(location.id, payload)
      .pipe(takeUntil(this.destroy$))
      .subscribe({
        next: (response) => {
          if (response.success) {
            this.toast.success('Contrat résilié avec succès.');
            this.loadContracts(this.currentPage());
          }
          this.terminatingId.set(null);
          this.showTerminateConfirm.set(false);
          this.pendingTerminateLocation.set(null);
        },
        error: (err) => {
          this.toast.error(err?.error?.message ?? 'Erreur lors de la résiliation du contrat.');
          this.terminatingId.set(null);
        },
      });
  }

  getStatusCount(status: string): number {
    if (status === 'all') {
      return this.allLocations().length;
    }
    return this.allLocations().filter((location) => location.status === status).length;
  }
}
