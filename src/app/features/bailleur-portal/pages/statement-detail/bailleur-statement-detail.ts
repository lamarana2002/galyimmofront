import { Component, OnDestroy, OnInit, inject, signal } from '@angular/core';
import { CommonModule, DatePipe, DecimalPipe } from '@angular/common';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { NgIconComponent, provideIcons } from '@ng-icons/core';
import {
  lucideArrowLeft,
  lucideReceipt,
  lucideDownload,
  lucideBanknoteArrowUp,
  lucideAlertTriangle,
  lucideFileText,
} from '@ng-icons/lucide';
import { Subject, switchMap, takeUntil } from 'rxjs';

import { IStatement, IStatementAdjustment, PayoutMethod } from '../../../bailleurs/models/statement.model';
import { BailleurPortalService } from '../../services/bailleur-portal.service';
import { LoadingComponent } from '../../../../shared/components/loading/loading';

const METHOD_LABELS: Record<PayoutMethod, string> = {
  cash: 'Espèces',
  bank_transfer: 'Virement bancaire',
  orange_money: 'Orange Money',
  mobile_money: 'Mobile Money',
  cheque: 'Chèque',
};

@Component({
  selector: 'app-bailleur-statement-detail',
  standalone: true,
  imports: [CommonModule, DatePipe, DecimalPipe, RouterLink, NgIconComponent, LoadingComponent],
  templateUrl: './bailleur-statement-detail.html',
  viewProviders: [
    provideIcons({
      lucideArrowLeft,
      lucideReceipt,
      lucideDownload,
      lucideBanknoteArrowUp,
      lucideAlertTriangle,
      lucideFileText,
    }),
  ],
})
export class BailleurStatementDetail implements OnInit, OnDestroy {
  private readonly route    = inject(ActivatedRoute);
  private readonly service  = inject(BailleurPortalService);
  private readonly destroy$ = new Subject<void>();

  readonly methodLabels = METHOD_LABELS;

  loading   = signal(true);
  error     = signal<string | null>(null);
  statement = signal<IStatement | null>(null);

  ngOnInit(): void {
    this.load();
  }

  ngOnDestroy(): void {
    this.destroy$.next();
    this.destroy$.complete();
  }

  load(): void {
    this.loading.set(true);
    this.error.set(null);

    this.route.params
      .pipe(
        switchMap((params) => this.service.findStatement(params['period'])),
        takeUntil(this.destroy$),
      )
      .subscribe({
        next: (res) => {
          this.statement.set(res.data);
          this.loading.set(false);
        },
        error: (err) => {
          this.error.set(err?.error?.message ?? 'Erreur lors du chargement du relevé.');
          this.loading.set(false);
        },
      });
  }

  downloadPdf(): void {
    const period = this.statement()?.period;
    if (period) this.service.openStatementPdf(period);
  }

  viewProof(adjustment: IStatementAdjustment): void {
    this.service.openAdjustmentProof(adjustment.id);
  }
}
