import { Component, computed, inject, OnDestroy, OnInit, signal, ViewChild } from '@angular/core';
import { CommonModule, DatePipe, DecimalPipe, TitleCasePipe } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { NgIconComponent, provideIcons } from '@ng-icons/core';
import {
  lucideArrowLeft,
  lucideBuilding2,
  lucideHome,
  lucideMapPin,
  lucideRuler,
  lucideLayers,
  lucideLayoutGrid,
  lucideCalendar,
  lucideKey,
  lucideBanknote,
  lucidePencil,
  lucideTrash2,
  lucideX,
  lucidePlus,
  lucideChevronLeft,
  lucideChevronRight,
  lucideZoomIn,
  lucideUpload,
  lucideImage,
  lucideFile,
  lucideDownload,
  lucideUser,
  lucidePhone,
  lucideMail,
  lucideAlertTriangle,
  lucideCheckCircle,
  lucideXCircle,
  lucideClock,
  lucideUserPlus,
  lucideHistory,
  lucideSave,
  lucideInfo,
  lucideShieldCheck,
  lucideWrench,
  lucideRefreshCw,
  lucideRotateCcw,
  lucideSofa,
  lucideGlobe,
  lucideEyeOff,
  lucideSettings,
} from '@ng-icons/lucide';
import { Subject, switchMap, takeUntil } from 'rxjs';

import { UnitStatutEnum } from '../../enums/unit-status.enum';
import { LocationUnitService } from '../../services/location-unit.service';
import { ToastService } from '../../../../shared/services/toast.service';
import { ConfirmDialogComponent } from '../../../../shared/components/confirm-dialog/confirm-dialog';
import { ILocationUnit } from '../../models/location-unit.model';
import { getUnitStatusBadgeClass, getUnitStatusLabel } from '../../utils/property.utils';
import { ILocationModel } from '../../models/location.model';
import { UnitFormModal } from '../../components/modals/units/unit-form-modal/unit-form-modal';
import { CreateUnitPayload, UpdateUnitPayload } from '../../interfaces/unit-payload.interface';
import { LeasesTab } from '../../components/shared-tabs/leases-tab/leases-tab';
import { GalleryTab } from '../../components/shared-tabs/gallery-tab/gallery-tab';
import { CreateLocationModal } from '../../components/modals/create-location-modal/create-location-modal';
import { LocationService } from '../../services/location.service';
import { LocationStatusEnum } from '../../enums/location-status.enum';
import { ContactModal } from '../../../../shared/components/modals/contact-modal/contact-modal';
import { ContactService } from '../../../../shared/services/contact.service';
import { IUnitGallery } from '../../models/unit-gallery.model';
import { UnitPaymentsTab } from '../../components/shared-tabs/unit-payments-tab/unit-payments-tab';
import { UnitSidePanel } from '../../components/shared-tabs/unit-side-panel/unit-side-panel';
import { LeaseLateFeeTermsCard } from '../../../late-fee-settings/components/lease-late-fee-terms-card/lease-late-fee-terms-card';
import { LeaseRentReviewCard } from '../../../rent-review-settings/components/lease-rent-review-card/lease-rent-review-card';
import { RenewLocationModal } from '../../../../shared/components/renew-location-modal/renew-location-modal';
import { RenewLocationPayload } from '../../interfaces/renew-location-payload.interface';
import { PaymentModalComponent } from '../../../../shared/components/payment-modal/payment-modal';
import { FacturePayment } from '../../../payments/models/facture.model';
import { CollectDepositModal } from '../../components/modals/collect-deposit-modal/collect-deposit-modal';
import { TerminateLeaseModal } from '../../components/modals/terminate-lease-modal/terminate-lease-modal';
import { TerminateLocationPayload } from '../../interfaces/terminate-location-payload.interface';
import { getInitials as getInitialsFromName } from '../../../structures/utils/structure.utils';

// Pour la compatibilité avec property-gallery.service.ts
export type GalleryImage = IUnitGallery;

@Component({
  selector: 'app-location-unit',
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
    RouterLink,
    NgIconComponent,
    DatePipe,
    DecimalPipe,
    TitleCasePipe,
    UnitFormModal,
    LeasesTab,
    GalleryTab,
    CreateLocationModal,
    ConfirmDialogComponent,
    ContactModal,
    UnitPaymentsTab,
    PaymentModalComponent,
    UnitSidePanel,
    LeaseLateFeeTermsCard,
    LeaseRentReviewCard,
    RenewLocationModal,
    CollectDepositModal,
    TerminateLeaseModal,
  ],
  templateUrl: './location-unit.html',
  viewProviders: [
    provideIcons({
      lucideArrowLeft,
      lucideBuilding2,
      lucideHome,
      lucideMapPin,
      lucideRuler,
      lucideLayers,
      lucideLayoutGrid,
      lucideCalendar,
      lucideKey,
      lucideBanknote,
      lucidePencil,
      lucideTrash2,
      lucideX,
      lucidePlus,
      lucideChevronLeft,
      lucideChevronRight,
      lucideZoomIn,
      lucideUpload,
      lucideImage,
      lucideFile,
      lucideDownload,
      lucideUser,
      lucidePhone,
      lucideMail,
      lucideAlertTriangle,
      lucideCheckCircle,
      lucideXCircle,
      lucideClock,
      lucideUserPlus,
      lucideHistory,
      lucideSave,
      lucideInfo,
      lucideShieldCheck,
      lucideWrench,
      lucideRefreshCw,
      lucideRotateCcw,
      lucideSofa,
      lucideGlobe,
      lucideEyeOff,
      lucideSettings,
    }),
  ],
})
export class LocationUnit implements OnInit, OnDestroy {
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly unitService = inject(LocationUnitService);
  private readonly locationService = inject(LocationService);
  private readonly toast = inject(ToastService);
  private readonly contactService = inject(ContactService);
  private readonly destroy$ = new Subject<void>();

  // Exposer les enums au template
  readonly LocationStatusEnum = LocationStatusEnum;
  readonly UnitStatutEnum = UnitStatutEnum;

  // État
  isLoading = signal(true);
  error = signal<string | null>(null);
  unite = signal<ILocationUnit | null>(null);

  // Modales & Confirmation
  showDeleteConfirm = signal(false);
  deleteLoading = signal(false);

  // Location actions
  showRenewConfirm = signal(false);
  showTerminateConfirm = signal(false);
  renewingLocation = signal(false);
  terminatingLocation = signal(false);
  showCollectDepositModal = signal(false);

  @ViewChild('paymentsTab') paymentsTabRef?: UnitPaymentsTab;

  // Modal UI
  showUnitModal = signal(false);
  editingUnit = signal<ILocationUnit | null>(null);
  unitSaving = signal(false);
  showLocationModal = signal(false);
  showContactModal = signal(false);
  showPaymentModal = signal(false);

  // UI
  activeTab = 'infos';
  tabs = [
    { key: 'infos', label: 'Informations', icon: 'lucideInfo' },
    { key: 'locations', label: 'Locations', icon: 'lucideShieldCheck' },
    { key: 'photos', label: 'Photos', icon: 'lucideImage' },
    { key: 'paiements', label: 'Paiements', icon: 'lucideBanknote' },
    { key: 'config', label: 'Configuration', icon: 'lucideSettings' },
  ];

  // Révision de loyer due/en retard : le seul signal qu'on garde visible en
  // dehors de l'onglet Configuration, pour ne pas perdre l'alerte derrière un clic.
  hasConfigAlert = computed(() => {
    const status = this.unite()?.current_location?.rent_review?.status;
    return status === 'due_soon' || status === 'overdue';
  });

  // ── Computed ──────────────────────────────────────────────────

  allLocations = computed(() => {
    const unit = this.unite();
    if (!unit) return [];

    // Combiner current_location et locations
    const locations: ILocationModel[] = [...(unit.locations ?? [])];
    if (unit.current_location) {
      const exists = locations.some(l => l.id === unit.current_location?.id);
      if (!exists) {
        locations.unshift(unit.current_location);
      }
    }
    // Trier par date décroissante (plus récent en haut)
    return locations.sort((a, b) =>
      new Date(b.date_location).getTime() - new Date(a.date_location).getTime()
    );
  });

  // ── Galerie ────────────────────────────────────────────────────
  showDeleteImage = signal(false);
  deletingImageId = signal<number | null>(null);
  previewUrl = signal<string | null>(null);
  selectedFile = signal<File | null>(null);
  isUploading = signal(false);
  isDeletingImage = signal(false);

  // ── Lifecycle ─────────────────────────────────────────────────
  ngOnInit(): void {
    this.loadUnit();

    this.route.queryParams.pipe(takeUntil(this.destroy$)).subscribe(params => {
      if (params['tab']) {
        this.activeTab = params['tab'];
      }
    });
  }

  ngOnDestroy(): void {
    this.destroy$.next();
    this.destroy$.complete();
  }

  // ── Chargement ────────────────────────────────────────────────
  loadUnit(): void {
    this.isLoading.set(true);
    this.error.set(null);

    this.route.params
      .pipe(
        switchMap((params) => this.unitService.findById(Number(params['unitId']))),
        takeUntil(this.destroy$),
      )
      .subscribe({
        next: (response) => {
          this.unite.set(response.data);
          this.isLoading.set(false);
        },
        error: (err) => {
          const msg = err?.error?.message ?? "Erreur lors du chargement de l'unité.";
          this.error.set(msg);
          this.toast.error(msg);
          this.isLoading.set(false);
        },
      });
  }

  // ── Statut helpers ────────────────────────────────────────────
  getStatutLabel(status: UnitStatutEnum): string {
    return getUnitStatusLabel(status);
  }

  getStatutClass(status: UnitStatutEnum): string {
    return getUnitStatusBadgeClass(status);
  }

  getInitials(nom: string, prenom: string): string {
    return getInitialsFromName(`${prenom ?? ''} ${nom ?? ''}`);
  }

  // ── Actions ───────────────────────────────────────────────────
  setActiveTab(tab: string): void {
    this.activeTab = tab;
    this.router.navigate([], {
      relativeTo: this.route,
      queryParams: { tab },
      queryParamsHandling: 'merge',
      replaceUrl: true
    });
  }
  openEditUnit(): void {
    this.editingUnit.set(this.unite());
    this.showUnitModal.set(true);
  }

  togglePublishLoading = signal(false);

  togglePublishUnit(): void {
    const u = this.unite();
    if (!u) return;

    const request = u.is_published ? this.unitService.unpublish(u.id) : this.unitService.publish(u.id);

    this.togglePublishLoading.set(true);
    request.pipe(takeUntil(this.destroy$)).subscribe({
      next: (res) => {
        this.togglePublishLoading.set(false);
        this.unite.set(res.data);
        this.toast.success(
          res.data.is_published ? 'Unité publiée sur le site vitrine.' : 'Unité dépubliée.',
        );
      },
      error: (err) => {
        this.togglePublishLoading.set(false);
        this.toast.error(err?.error?.message ?? 'Erreur lors de la publication.');
      },
    });
  }

  confirmDeleteUnit(): void {
    this.showDeleteConfirm.set(true);
  }

  deleteUnit(): void {
    const u = this.unite();
    if (!u) return;

    this.deleteLoading.set(true);
    this.unitService
      .delete(u.id)
      .pipe(takeUntil(this.destroy$))
      .subscribe({
        next: () => {
          this.toast.success('Unité supprimée avec succès.');
          this.deleteLoading.set(false);
          this.router.navigate(['/properties', u.property_id]);
        },
        error: (err) => {
          this.toast.error(err?.error?.message ?? 'Erreur lors de la suppression.');
          this.deleteLoading.set(false);
          this.showDeleteConfirm.set(false);
        },
      });
  }

  saveUnit(payload: CreateUnitPayload | UpdateUnitPayload): void {
    if (!payload) return;
    this.unitSaving.set(true);

    this.unitService
      .update(payload as UpdateUnitPayload)
      .pipe(takeUntil(this.destroy$))
      .subscribe({
        next: (res) => {
          if (res.success) {
            this.toast.success('Unité mise à jour avec succès.');
            this.loadUnit();
            this.showUnitModal.set(false);
          }
          this.unitSaving.set(false);
        },
        error: (err) => {
          this.toast.error(err?.error?.message ?? 'Erreur lors de la mise à jour.');
          this.unitSaving.set(false);
        },
      });
  }

  renewLocation(payload: RenewLocationPayload): void {
    const currentLocation = this.unite()?.current_location;
    if (!currentLocation) return;
    if (this.renewingLocation()) return;

    this.renewingLocation.set(true);
    this.locationService
      .renew(currentLocation.id, payload)
      .pipe(takeUntil(this.destroy$))
      .subscribe({
        next: (response) => {
          if (response.success) {
            this.toast.success('Contrat renouvelé avec succès.');
            this.showRenewConfirm.set(false);
            this.loadUnit();
          }
          this.renewingLocation.set(false);
        },
        error: (err) => {
          this.toast.error(err?.error?.message ?? 'Erreur lors du renouvellement.');
          this.renewingLocation.set(false);
        },
      });
  }

  terminateLocation(payload?: TerminateLocationPayload): void {
    const currentLocation = this.unite()?.current_location;
    if (!currentLocation) return;
    if (this.terminatingLocation()) return;

    this.terminatingLocation.set(true);
    this.locationService
      .terminate(currentLocation.id, payload)
      .pipe(takeUntil(this.destroy$))
      .subscribe({
        next: (response) => {
          if (response.success) {
            this.toast.success('Contrat résilié avec succès.');
            this.showTerminateConfirm.set(false);
            this.loadUnit();
          }
          this.terminatingLocation.set(false);
        },
        error: (err) => {
          this.toast.error(err?.error?.message ?? 'Erreur lors de la résiliation.');
          this.terminatingLocation.set(false);
        },
      });
  }

  onDepositCollected(): void {
    this.toast.success('Caution encaissée avec succès.');
    this.showCollectDepositModal.set(false);
    this.loadUnit();
  }

  contacterLocataire(data?: { subject: string; message: string }): void {
    if (!data) {
      this.showContactModal.set(true);
      return;
    }

    const locataire = this.unite()?.current_locataire;
    if (!locataire?.email) {
      this.toast.error("Ce locataire n'a pas d'adresse email.");
      return;
    }

    this.contactService.sendEmail({
      email: locataire.email,
      subject: data.subject,
      body: data.message
    }).pipe(takeUntil(this.destroy$)).subscribe({
      next: () => {
        this.toast.success('Message envoyé avec succès.');
        this.showContactModal.set(false);
      },
      error: (err) => {
        this.toast.error(err?.error?.message ?? "Erreur lors de l'envoi de l'email.");
      }
    });
  }

  affecterLocataire(): void {
    this.showLocationModal.set(true);
  }

  onLocationSaved(): void {
    this.showLocationModal.set(false);
    this.toast.success('Location créée avec succès.');
    this.loadUnit();
  }

  onLocationError(message: string): void {
    this.toast.error(message);
  }

  // ── Galerie ────────────────────────────────────────────────────
  onFileSelected(event: Event): void {
    const file = (event.target as HTMLInputElement).files?.[0];
    if (!file) return;

    if (!file.type.startsWith('image/')) {
      this.toast.warning('Le fichier doit être une image.');
      return;
    }

    if (file.size > 5 * 1024 * 1024) {
      this.toast.warning("L'image ne doit pas dépasser 5 MB.");
      return;
    }

    this.selectedFile.set(file);

    const reader = new FileReader();
    reader.onload = (e) => this.previewUrl.set(e.target?.result as string);
    reader.readAsDataURL(file);
  }

  uploadImage(): void {
    const unit = this.unite();
    const file = this.selectedFile();
    if (!unit || !file) return;

    this.isUploading.set(true);
    this.unitService
      .uploadGalleryImage(unit.id, file)
      .pipe(takeUntil(this.destroy$))
      .subscribe({
        next: (response) => {
          if (response.success && response.data) {
            this.unite.update((u) =>
              u ? { ...u, gallery: [...(u.gallery ?? []), response.data!] } : u,
            );
            this.toast.success('Image ajoutée avec succès.');
          }
          this.previewUrl.set(null);
          this.selectedFile.set(null);
          this.isUploading.set(false);
        },
        error: (err) => {
          this.toast.error(err?.error?.message ?? "Erreur lors de l'envoi de l'image.");
          this.isUploading.set(false);
        },
      });
  }

  cancelUpload(): void {
    this.previewUrl.set(null);
    this.selectedFile.set(null);
  }

  confirmDeleteImage(id: number): void {
    this.deletingImageId.set(id);
    this.showDeleteImage.set(true);
  }

  deleteImage(): void {
    const id = this.deletingImageId();
    if (!id || this.isDeletingImage()) return;

    this.isDeletingImage.set(true);
    this.unitService
      .deleteGalleryImage(id)
      .pipe(takeUntil(this.destroy$))
      .subscribe({
        next: () => {
          this.unite.update((u) =>
            u ? { ...u, gallery: u.gallery?.filter((img) => img.id !== id) ?? [] } : u,
          );
          this.toast.success('Image supprimée avec succès.');
          this.isDeletingImage.set(false);
          this.showDeleteImage.set(false);
          this.deletingImageId.set(null);
        },
        error: (err) => {
          this.toast.error(err?.error?.message ?? 'Erreur lors de la suppression.');
          this.isDeletingImage.set(false);
        },
      });
  }

  // ── Paiements ──────────────────────────────────────────────────
  openPaymentModal(): void {
    const currentLocation = this.unite()?.current_location;
    if (!currentLocation) {
      this.toast.warning('Aucun contrat actif pour enregistrer un paiement.');
      return;
    }
    this.showPaymentModal.set(true);
  }

  closePaymentModal(): void {
    this.showPaymentModal.set(false);
  }

  onPaymentSuccess(payment: FacturePayment): void {
    this.toast.success(
      payment.receipt_number
        ? `Paiement enregistré avec succès. Reçu ${payment.receipt_number}.`
        : 'Paiement enregistré avec succès.',
    );
    this.showPaymentModal.set(false);
    this.paymentsTabRef?.reload();
  }
}
