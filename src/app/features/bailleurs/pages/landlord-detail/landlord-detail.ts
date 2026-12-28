import { Component, computed, inject, OnDestroy, OnInit, signal } from '@angular/core';
import { CommonModule, DatePipe, DecimalPipe } from '@angular/common';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { NgIconComponent, provideIcons } from '@ng-icons/core';
import {
  lucideArrowLeft,
  lucideMail,
  lucidePhone,
  lucideMapPin,
  lucidePencil,
  lucideTrash2,
  lucideHandshake,
  lucideAlignLeft,
  lucideWallet,
  lucideFileSignature,
  lucideAlertTriangle,
  lucideArchiveRestore,
  lucideBuilding2,
} from '@ng-icons/lucide';
import { Subject, switchMap, takeUntil } from 'rxjs';

import { ILandlord } from '../../models/landlord.model';
import { IMandate } from '../../models/mandate.model';
import { LandlordService } from '../../services/landlord.service';
import { ToastService } from '../../../../shared/services/toast.service';
import { LandlordModal } from '../../components/modals/landlord-modal/landlord-modal';
import { LandlordStatements } from '../../components/landlord-statements/landlord-statements';
import { ConfirmDialogComponent } from '../../../../shared/components/confirm-dialog/confirm-dialog';
import { EmptyStateComponent } from '../../../../shared/components/empty-state/empty-state';
import { LoadingComponent } from '../../../../shared/components/loading/loading';
import { getInitials } from '../../../structures/utils/structure.utils';

@Component({
  selector: 'app-landlord-detail',
  standalone: true,
  imports: [
    CommonModule,
    DatePipe,
    DecimalPipe,
    RouterLink,
    NgIconComponent,
    LoadingComponent,
    LandlordModal,
    LandlordStatements,
    ConfirmDialogComponent,
    EmptyStateComponent,
  ],
  templateUrl: './landlord-detail.html',
  viewProviders: [
    provideIcons({
      lucideArrowLeft,
      lucideMail,
      lucidePhone,
      lucideMapPin,
      lucidePencil,
      lucideTrash2,
      lucideHandshake,
      lucideAlignLeft,
      lucideWallet,
      lucideFileSignature,
      lucideAlertTriangle,
      lucideArchiveRestore,
      lucideBuilding2,
    }),
  ],
})
export class LandlordDetail implements OnInit, OnDestroy {
  private readonly route    = inject(ActivatedRoute);
  private readonly router   = inject(Router);
  private readonly service  = inject(LandlordService);
  private readonly toast    = inject(ToastService);
  private readonly destroy$ = new Subject<void>();

  // ── État ──────────────────────────────────────────────────────
  isLoading = signal(true);
  error     = signal<string | null>(null);
  landlord  = signal<ILandlord | null>(null);

  // ── Modales ───────────────────────────────────────────────────
  showEditModal     = signal(false);
  showDeleteConfirm  = signal(false);
  deleteLoading      = signal(false);
  restoreLoading     = signal(false);

  deleteMessage = computed(() => {
    const l = this.landlord();
    return l
      ? `${l.full_name} sera archivé. S'il n'a jamais eu de mandat, sa fiche sera définitivement supprimée.`
      : '';
  });

  runningMandates = computed(() =>
    (this.landlord()?.mandates ?? []).filter((m) => m.status === 'running' || m.status === 'upcoming'),
  );

  pastMandates = computed(() =>
    (this.landlord()?.mandates ?? []).filter((m) => m.status === 'ended'),
  );

  // ── Lifecycle ─────────────────────────────────────────────────
  ngOnInit(): void {
    this.loadLandlord();
  }

  ngOnDestroy(): void {
    this.destroy$.next();
    this.destroy$.complete();
  }

  // ── Chargement ────────────────────────────────────────────────
  loadLandlord(): void {
    this.isLoading.set(true);
    this.error.set(null);

    this.route.params
      .pipe(
        switchMap((params) => this.service.findById(Number(params['landlordId']))),
        takeUntil(this.destroy$),
      )
      .subscribe({
        next: (response) => {
          this.landlord.set(response.data);
          this.isLoading.set(false);
        },
        error: (err) => {
          this.error.set(err?.error?.message ?? 'Erreur lors du chargement du bailleur.');
          this.isLoading.set(false);
        },
      });
  }

  // ── Helpers ───────────────────────────────────────────────────
  readonly getInitials = getInitials;

  mandateStatusLabel(status: IMandate['status']): string {
    return { upcoming: 'À venir', running: 'En cours', ended: 'Terminé' }[status];
  }

  mandateStatusClass(status: IMandate['status']): string {
    return {
      upcoming: 'bg-blue-100 text-blue-700 border-blue-200',
      running: 'bg-green-100 text-green-700 border-green-200',
      ended: 'bg-gray-100 text-primary-500 border-gray-200',
    }[status];
  }

  // ── Modale édition ────────────────────────────────────────────
  openEdit(): void {
    this.showEditModal.set(true);
  }

  closeEdit(): void {
    this.showEditModal.set(false);
  }

  onSaved(landlord: ILandlord): void {
    this.landlord.update((current) => (current ? { ...landlord, mandates: current.mandates } : landlord));
    this.closeEdit();
    this.toast.success(`Bailleur « ${landlord.full_name} » modifié.`);
  }

  // ── Archivage ─────────────────────────────────────────────────
  confirmDelete(): void {
    this.showDeleteConfirm.set(true);
  }

  cancelDelete(): void {
    this.showDeleteConfirm.set(false);
  }

  deleteLandlord(): void {
    const target = this.landlord();
    if (!target) return;

    this.deleteLoading.set(true);
    this.service
      .delete(target.id)
      .pipe(takeUntil(this.destroy$))
      .subscribe({
        next: () => {
          this.toast.success(`Bailleur « ${target.full_name} » archivé.`);
          this.router.navigate(['/bailleurs']);
        },
        error: (err) => {
          this.toast.error(err?.error?.message ?? "Impossible d'archiver ce bailleur.");
          this.deleteLoading.set(false);
          this.showDeleteConfirm.set(false);
        },
      });
  }

  restoreLandlord(): void {
    const target = this.landlord();
    if (!target) return;

    this.restoreLoading.set(true);
    this.service
      .restore(target.id)
      .pipe(takeUntil(this.destroy$))
      .subscribe({
        next: () => {
          this.toast.success(`Bailleur « ${target.full_name} » restauré.`);
          this.restoreLoading.set(false);
          this.loadLandlord();
        },
        error: (err) => {
          this.toast.error(err?.error?.message ?? 'Erreur lors de la restauration.');
          this.restoreLoading.set(false);
        },
      });
  }
}
