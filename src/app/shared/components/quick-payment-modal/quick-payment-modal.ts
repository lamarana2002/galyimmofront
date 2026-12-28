import { Component, OnInit, computed, inject, output, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { NgIconComponent, provideIcons } from '@ng-icons/core';
import {
  lucideSearch,
  lucideX,
  lucideArrowLeft,
  lucideBanknote,
  lucideInbox,
} from '@ng-icons/lucide';

import { LocationService } from '../../../features/properties/services/location.service';
import { ILocationModel } from '../../../features/properties/models/location.model';
import { Facture, FacturePayment } from '../../../features/payments/models/facture.model';
import { LocationHelper } from '../../../features/properties/utils/location.utils';
import { ToastService } from '../../services/toast.service';
import { PaymentModalComponent } from '../payment-modal/payment-modal';
import { LoadingComponent } from '../loading/loading';

// Combien de baux actifs on charge en une fois pour la recherche rapide : il n'y a
// pas de recherche côté serveur sur /locations, on filtre côté client comme le fait
// déjà l'écran Contrats (front-changes.md §7.3).
const SEARCH_POOL_SIZE = 100;

type Step = 'search' | 'pay';

@Component({
  selector: 'app-quick-payment-modal',
  standalone: true,
  imports: [CommonModule, FormsModule, NgIconComponent, PaymentModalComponent, LoadingComponent],
  viewProviders: [
    provideIcons({ lucideSearch, lucideX, lucideArrowLeft, lucideBanknote, lucideInbox }),
  ],
  templateUrl: './quick-payment-modal.html',
})
export class QuickPaymentModalComponent implements OnInit {
  private readonly locationService = inject(LocationService);
  private readonly toast = inject(ToastService);

  closed = output<void>();

  step = signal<Step>('search');
  loading = signal(false);
  error = signal<string | null>(null);
  query = signal('');
  leases = signal<ILocationModel[]>([]);
  total = signal(0);
  selected = signal<ILocationModel | null>(null);

  // Vrai si l'agence a plus de baux que ce qu'on a chargé : certains ne sont pas
  // retrouvables ici, on le signale plutôt que de laisser croire que la recherche est complète.
  truncated = computed(() => this.total() > this.leases().length);

  filteredLeases = computed(() => {
    const q = this.query().trim().toLowerCase();
    if (!q) return this.leases();
    return this.leases().filter((l) =>
      l.reference?.toLowerCase().includes(q) ||
      l.locataire?.nom?.toLowerCase().includes(q) ||
      l.locataire?.prenom?.toLowerCase().includes(q) ||
      l.property?.name?.toLowerCase().includes(q) ||
      l.unite_location?.unit_number?.toString().toLowerCase().includes(q) ||
      l.unite_location?.unit_code?.toLowerCase().includes(q),
    );
  });

  // L'échéance la plus ancienne non soldée : sert juste à pré-remplir/afficher le
  // montant attendu, le versement lui-même se fait sur le bail entier (§8.2 A) pour
  // laisser le back répartir, sans dépendre d'une facture précise potentiellement périmée.
  oldestOpenFacture = computed<Facture | null>(() => {
    const lease = this.selected();
    const open = (lease?.factures ?? []).filter(
      (f) => f.status === 'unpaid' || f.status === 'partial',
    );
    return (
      open.sort((a, b) => new Date(a.period_start).getTime() - new Date(b.period_start).getTime())[0] ??
      null
    );
  });

  contextLabel = computed(() => {
    const lease = this.selected();
    if (!lease) return '';
    const locataire = lease.locataire ? `${lease.locataire.prenom} ${lease.locataire.nom}` : '';
    const unit = lease.unite_location?.unit_number ?? lease.unite_location?.unit_code ?? '';
    return [locataire, unit, lease.reference].filter(Boolean).join(' — ');
  });

  ngOnInit(): void {
    this.loadLeases();
  }

  loadLeases(): void {
    this.loading.set(true);
    this.error.set(null);

    this.locationService.findAll({ perPage: SEARCH_POOL_SIZE }).subscribe({
      next: (res) => {
        this.leases.set(res.data);
        this.total.set(res.total);
        this.loading.set(false);
      },
      error: (err) => {
        this.error.set(err?.error?.message ?? 'Erreur lors du chargement des baux.');
        this.loading.set(false);
      },
    });
  }

  selectLease(lease: ILocationModel): void {
    this.selected.set(lease);
    this.step.set('pay');
  }

  backToSearch(): void {
    this.selected.set(null);
    this.step.set('search');
  }

  onPaymentSuccess(payment: FacturePayment): void {
    this.toast.success(
      payment.receipt_number
        ? `Paiement enregistré avec succès. Reçu ${payment.receipt_number}.`
        : 'Paiement enregistré avec succès.',
    );
    this.backToSearch();
  }

  fullyClose(): void {
    this.closed.emit();
  }

  getPaymentStatusBadgeClass(status?: string | null): string {
    return LocationHelper.getPaymentStatusBadgeClass(status);
  }

  getPaymentStatusLabel(status?: string | null): string {
    return LocationHelper.getPaymentStatusLabel(status);
  }
}
