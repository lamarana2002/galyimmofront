import { Component, OnInit, inject, signal } from '@angular/core';
import { CommonModule, DatePipe, DecimalPipe } from '@angular/common';
import { RouterLink } from '@angular/router';
import { NgIconComponent, provideIcons } from '@ng-icons/core';
import {
  lucideBanknote,
  lucideCalendarClock,
  lucideFileText,
  lucideReceipt,
  lucideArrowRight,
  lucideTriangleAlert,
} from '@ng-icons/lucide';

import { LocatairePortalService } from '../../services/locataire-portal.service';
import { ILocataireDashboard } from '../../models/locataire-portal.model';
import { LoadingComponent } from '../../../../shared/components/loading/loading';

@Component({
  selector: 'app-locataire-dashboard',
  standalone: true,
  imports: [CommonModule, DatePipe, DecimalPipe, RouterLink, NgIconComponent, LoadingComponent],
  templateUrl: './locataire-dashboard.html',
  viewProviders: [
    provideIcons({
      lucideBanknote,
      lucideCalendarClock,
      lucideFileText,
      lucideReceipt,
      lucideArrowRight,
      lucideTriangleAlert,
    }),
  ],
})
export class LocataireDashboard implements OnInit {
  private readonly service = inject(LocatairePortalService);

  loading = signal(true);
  error = signal<string | null>(null);
  dashboard = signal<ILocataireDashboard | null>(null);

  ngOnInit(): void {
    this.service.getDashboard().subscribe({
      next: (res) => {
        this.dashboard.set(res.data);
        this.loading.set(false);
      },
      error: (err) => {
        this.error.set(err?.error?.message ?? 'Erreur lors du chargement.');
        this.loading.set(false);
      },
    });
  }
}
