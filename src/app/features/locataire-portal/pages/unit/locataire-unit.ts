import { Component, OnInit, inject, signal } from '@angular/core';
import { CommonModule, DecimalPipe } from '@angular/common';
import { NgIconComponent, provideIcons } from '@ng-icons/core';
import {
  lucideBuilding2,
  lucideMapPin,
  lucideRuler,
  lucideLayers,
  lucideHome,
  lucideSofa,
  lucideTriangleAlert,
} from '@ng-icons/lucide';

import { LocatairePortalService } from '../../services/locataire-portal.service';
import { ILocataireUnit } from '../../models/locataire-portal.model';
import { LoadingComponent } from '../../../../shared/components/loading/loading';
import { EmptyStateComponent } from '../../../../shared/components/empty-state/empty-state';

@Component({
  selector: 'app-locataire-unit',
  standalone: true,
  imports: [CommonModule, DecimalPipe, NgIconComponent, LoadingComponent, EmptyStateComponent],
  templateUrl: './locataire-unit.html',
  viewProviders: [
    provideIcons({
      lucideBuilding2,
      lucideMapPin,
      lucideRuler,
      lucideLayers,
      lucideHome,
      lucideSofa,
      lucideTriangleAlert,
    }),
  ],
})
export class LocataireUnit implements OnInit {
  private readonly service = inject(LocatairePortalService);

  loading = signal(true);
  error = signal<string | null>(null);
  unit = signal<ILocataireUnit | null>(null);

  ngOnInit(): void {
    this.service.getUnit().subscribe({
      next: (res) => {
        this.unit.set(res.data);
        this.loading.set(false);
      },
      error: (err) => {
        this.error.set(err?.error?.message ?? null);
        this.loading.set(false);
      },
    });
  }
}
