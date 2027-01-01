import { Component, OnInit, inject, signal } from '@angular/core';
import { CommonModule, DatePipe, DecimalPipe } from '@angular/common';
import { RouterLink } from '@angular/router';
import { NgIconComponent, provideIcons } from '@ng-icons/core';
import { lucideFileText, lucideArrowRight, lucideTriangleAlert } from '@ng-icons/lucide';

import { LocatairePortalService } from '../../services/locataire-portal.service';
import { ILocataireContract } from '../../models/locataire-portal.model';
import { LoadingComponent } from '../../../../shared/components/loading/loading';
import { EmptyStateComponent } from '../../../../shared/components/empty-state/empty-state';

@Component({
  selector: 'app-locataire-contracts',
  standalone: true,
  imports: [CommonModule, DatePipe, DecimalPipe, RouterLink, NgIconComponent, LoadingComponent, EmptyStateComponent],
  templateUrl: './locataire-contracts.html',
  viewProviders: [provideIcons({ lucideFileText, lucideArrowRight, lucideTriangleAlert })],
})
export class LocataireContracts implements OnInit {
  private readonly service = inject(LocatairePortalService);

  loading = signal(true);
  error = signal<string | null>(null);
  contracts = signal<ILocataireContract[]>([]);

  ngOnInit(): void {
    this.service.getContracts().subscribe({
      next: (res) => {
        this.contracts.set(res.data);
        this.loading.set(false);
      },
      error: (err) => {
        this.error.set(err?.error?.message ?? 'Erreur lors du chargement.');
        this.loading.set(false);
      },
    });
  }
}
