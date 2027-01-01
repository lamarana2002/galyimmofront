import { Component, OnInit, inject, signal } from '@angular/core';
import { CommonModule, DatePipe, DecimalPipe } from '@angular/common';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { NgIconComponent, provideIcons } from '@ng-icons/core';
import {
  lucideArrowLeft,
  lucideFileText,
  lucideDownload,
  lucideReceipt,
  lucideTriangleAlert,
} from '@ng-icons/lucide';

import { LocatairePortalService } from '../../services/locataire-portal.service';
import { ILocataireContract, ILocatairePayment } from '../../models/locataire-portal.model';
import { LoadingComponent } from '../../../../shared/components/loading/loading';
import { EmptyStateComponent } from '../../../../shared/components/empty-state/empty-state';

@Component({
  selector: 'app-locataire-contract-detail',
  standalone: true,
  imports: [CommonModule, DatePipe, DecimalPipe, RouterLink, NgIconComponent, LoadingComponent, EmptyStateComponent],
  templateUrl: './locataire-contract-detail.html',
  viewProviders: [
    provideIcons({ lucideArrowLeft, lucideFileText, lucideDownload, lucideReceipt, lucideTriangleAlert }),
  ],
})
export class LocataireContractDetail implements OnInit {
  private readonly route = inject(ActivatedRoute);
  private readonly service = inject(LocatairePortalService);

  loading = signal(true);
  error = signal<string | null>(null);
  contract = signal<ILocataireContract | null>(null);
  payments = signal<ILocatairePayment[]>([]);

  ngOnInit(): void {
    const id = Number(this.route.snapshot.paramMap.get('id'));

    this.service.getContract(id).subscribe({
      next: (res) => {
        this.contract.set(res.data);
        this.loading.set(false);
      },
      error: (err) => {
        this.error.set(err?.error?.message ?? 'Erreur lors du chargement.');
        this.loading.set(false);
      },
    });

    this.service.getContractPayments(id).subscribe({
      next: (res) => this.payments.set(res.data),
      error: () => {},
    });
  }

  downloadContract(): void {
    const url = this.contract()?.contrat_pdf;
    if (url) this.service.openContractPdf(url);
  }

  downloadQuittance(payment: ILocatairePayment): void {
    if (payment.quittance_url) this.service.openQuittance(payment.quittance_url);
  }
}
