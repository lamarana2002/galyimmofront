import { Component, OnDestroy, OnInit, computed, inject, signal } from '@angular/core';
import { CommonModule, DatePipe, DecimalPipe } from '@angular/common';
import { NgIconComponent, provideIcons } from '@ng-icons/core';
import {
  lucideBuilding2,
  lucideMapPin,
  lucideUser,
  lucidePercent,
  lucideAlertTriangle,
  lucideRefreshCw,
  lucideTrendingUp,
  lucideBanknote,
} from '@ng-icons/lucide';
import { Subject, takeUntil } from 'rxjs';

import { IBailleurProperty } from '../../models/bailleur-property.model';
import { BailleurPortalService } from '../../services/bailleur-portal.service';
import { BailleurAuthService } from '../../../../core/bailleur-auth/services/bailleur-auth.service';
import { LoadingComponent } from '../../../../shared/components/loading/loading';
import { EmptyStateComponent } from '../../../../shared/components/empty-state/empty-state';

@Component({
  selector: 'app-bailleur-properties',
  standalone: true,
  imports: [CommonModule, DatePipe, DecimalPipe, NgIconComponent, LoadingComponent, EmptyStateComponent],
  templateUrl: './bailleur-properties.html',
  viewProviders: [
    provideIcons({
      lucideBuilding2,
      lucideMapPin,
      lucideUser,
      lucidePercent,
      lucideAlertTriangle,
      lucideRefreshCw,
      lucideTrendingUp,
      lucideBanknote,
    }),
  ],
})
export class BailleurProperties implements OnInit, OnDestroy {
  private readonly service  = inject(BailleurPortalService);
  private readonly destroy$ = new Subject<void>();
  readonly auth = inject(BailleurAuthService);

  loading    = signal(true);
  error      = signal<string | null>(null);
  properties = signal<IBailleurProperty[]>([]);

  readonly rentedUnitsCount = computed(() =>
    this.properties().reduce((sum, p) => sum + p.units.filter((u) => u.lease).length, 0),
  );

  readonly totalMonthlyIncome = computed(() =>
    this.properties().reduce(
      (sum, p) => sum + p.units.reduce((s, u) => s + (u.lease ? u.lease.rent : 0), 0),
      0,
    ),
  );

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
    this.service.findProperties()
      .pipe(takeUntil(this.destroy$))
      .subscribe({
        next: (res) => {
          this.properties.set(res.data);
          this.loading.set(false);
        },
        error: (err) => {
          this.error.set(err?.error?.message ?? 'Erreur lors du chargement de vos biens.');
          this.loading.set(false);
        },
      });
  }

  unitStatusLabel(status: string): string {
    return { available: 'Disponible', rented: 'Loué', maintenance: 'En travaux', reserved: 'Réservé' }[status] ?? status;
  }

  unitStatusClass(status: string): string {
    return {
      available: 'bg-blue-100 text-blue-700 border-blue-200',
      rented: 'bg-green-100 text-green-700 border-green-200',
      maintenance: 'bg-orange-100 text-orange-700 border-orange-200',
      reserved: 'bg-purple-100 text-purple-700 border-purple-200',
    }[status] ?? 'bg-gray-100 text-primary-500 border-gray-200';
  }
}
