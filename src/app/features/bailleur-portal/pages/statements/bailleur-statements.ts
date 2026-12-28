import { Component, OnDestroy, OnInit, inject, signal } from '@angular/core';
import { CommonModule, DecimalPipe } from '@angular/common';
import { RouterLink } from '@angular/router';
import { NgIconComponent, provideIcons } from '@ng-icons/core';
import { lucideReceipt, lucideAlertTriangle, lucideRefreshCw, lucideArrowRight } from '@ng-icons/lucide';
import { Subject, takeUntil } from 'rxjs';

import { IStatementClosedItem } from '../../../bailleurs/models/statement.model';
import { BailleurPortalService } from '../../services/bailleur-portal.service';
import { LoadingComponent } from '../../../../shared/components/loading/loading';
import { EmptyStateComponent } from '../../../../shared/components/empty-state/empty-state';

@Component({
  selector: 'app-bailleur-statements',
  standalone: true,
  imports: [CommonModule, DecimalPipe, RouterLink, NgIconComponent, LoadingComponent, EmptyStateComponent],
  templateUrl: './bailleur-statements.html',
  viewProviders: [provideIcons({ lucideReceipt, lucideAlertTriangle, lucideRefreshCw, lucideArrowRight })],
})
export class BailleurStatements implements OnInit, OnDestroy {
  private readonly service  = inject(BailleurPortalService);
  private readonly destroy$ = new Subject<void>();

  loading    = signal(true);
  error      = signal<string | null>(null);
  statements = signal<IStatementClosedItem[]>([]);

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
    this.service.findStatements()
      .pipe(takeUntil(this.destroy$))
      .subscribe({
        next: (res) => {
          this.statements.set(res.data);
          this.loading.set(false);
        },
        error: (err) => {
          this.error.set(err?.error?.message ?? 'Erreur lors du chargement de vos relevés.');
          this.loading.set(false);
        },
      });
  }
}
