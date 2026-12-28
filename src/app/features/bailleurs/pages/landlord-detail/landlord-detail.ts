import { Component, computed, inject, OnDestroy, OnInit, signal } from '@angular/core';
import { CommonModule, DatePipe, DecimalPipe } from '@angular/common';
import { FormsModule } from '@angular/forms';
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
  lucideKeyRound,
} from '@ng-icons/lucide';
import { Subject, switchMap, takeUntil } from 'rxjs';

import { ILandlord } from '../../models/landlord.model';
import { IMandate } from '../../models/mandate.model';
import { LandlordCredentials } from '../../interfaces/landlord-payload.interface';
import { LandlordService } from '../../services/landlord.service';
import { ToastService } from '../../../../shared/services/toast.service';
import { LandlordModal } from '../../components/modals/landlord-modal/landlord-modal';
import { LandlordStatements } from '../../components/landlord-statements/landlord-statements';
import { ConfirmDialogComponent } from '../../../../shared/components/confirm-dialog/confirm-dialog';
import { EmptyStateComponent } from '../../../../shared/components/empty-state/empty-state';
import { LoadingComponent } from '../../../../shared/components/loading/loading';
import { CredentialsModal } from '../../../locataires/components/modals/credentials-modal/credentials-modal';
import { HasPermissionDirective } from '../../../../shared/directives/has-permission.directive';
import { getInitials } from '../../../structures/utils/structure.utils';

@Component({
  selector: 'app-landlord-detail',
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
    DatePipe,
    DecimalPipe,
    RouterLink,
    NgIconComponent,
    LoadingComponent,
    LandlordModal,
    LandlordStatements,
    ConfirmDialogComponent,
    EmptyStateComponent,
    CredentialsModal,
    HasPermissionDirective,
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
      lucideKeyRound,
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

  // ── Accès au portail ────────────────────────────────────────
  showGrantEmailPrompt = signal(false);
  grantEmail           = signal('');
  grantLoading         = signal(false);
  grantError           = signal<string | null>(null);
  showRevokeConfirm    = signal(false);
  revokeLoading        = signal(false);
  resetAccessLoading   = signal(false);
  accessCredentials    = signal<LandlordCredentials | null>(null);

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

  // ── Accès au portail ──────────────────────────────────────────
  grantAccess(): void {
    const target = this.landlord();
    if (!target) return;

    // Sans email sur la fiche, il en faut un pour servir d'identifiant (§4).
    if (!target.email) {
      this.grantEmail.set('');
      this.grantError.set(null);
      this.showGrantEmailPrompt.set(true);
      return;
    }

    this.doGrantAccess();
  }

  confirmGrantWithEmail(): void {
    this.doGrantAccess(this.grantEmail().trim());
  }

  cancelGrantEmailPrompt(): void {
    this.showGrantEmailPrompt.set(false);
  }

  private doGrantAccess(email?: string): void {
    const target = this.landlord();
    if (!target || this.grantLoading()) return;

    this.grantLoading.set(true);
    this.grantError.set(null);

    this.service.grantAccess(target.id, email)
      .pipe(takeUntil(this.destroy$))
      .subscribe({
        next: (res) => {
          this.grantLoading.set(false);
          this.showGrantEmailPrompt.set(false);
          this.landlord.update((current) => (current ? { ...current, has_access: true, email: res.data.email } : current));
          this.accessCredentials.set(res.credentials);
        },
        error: (err) => {
          this.grantLoading.set(false);
          const message = err?.error?.message ?? "Erreur lors de l'octroi de l'accès.";
          if (this.showGrantEmailPrompt()) {
            this.grantError.set(message);
          } else {
            this.toast.error(message);
          }
        },
      });
  }

  resetAccess(): void {
    const target = this.landlord();
    if (!target || this.resetAccessLoading()) return;

    this.resetAccessLoading.set(true);
    this.service.resetAccess(target.id)
      .pipe(takeUntil(this.destroy$))
      .subscribe({
        next: (res) => {
          this.resetAccessLoading.set(false);
          this.accessCredentials.set(res.credentials);
        },
        error: (err) => {
          this.resetAccessLoading.set(false);
          this.toast.error(err?.error?.message ?? 'Erreur lors de la réinitialisation du mot de passe.');
        },
      });
  }

  confirmRevokeAccess(): void {
    this.showRevokeConfirm.set(true);
  }

  cancelRevokeAccess(): void {
    this.showRevokeConfirm.set(false);
  }

  revokeAccess(): void {
    const target = this.landlord();
    if (!target) return;

    this.revokeLoading.set(true);
    this.service.revokeAccess(target.id)
      .pipe(takeUntil(this.destroy$))
      .subscribe({
        next: () => {
          this.revokeLoading.set(false);
          this.showRevokeConfirm.set(false);
          this.landlord.update((current) => (current ? { ...current, has_access: false } : current));
          this.toast.success('Accès retiré.');
        },
        error: (err) => {
          this.revokeLoading.set(false);
          this.toast.error(err?.error?.message ?? "Erreur lors du retrait de l'accès.");
        },
      });
  }

  closeAccessCredentials(): void {
    this.accessCredentials.set(null);
  }
}
