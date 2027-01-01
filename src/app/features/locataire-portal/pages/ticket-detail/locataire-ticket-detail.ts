import { Component, OnInit, inject, signal } from '@angular/core';
import { CommonModule, DatePipe } from '@angular/common';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { NgIconComponent, provideIcons } from '@ng-icons/core';
import { lucideArrowLeft, lucideWrench, lucideMessageSquare, lucideTriangleAlert } from '@ng-icons/lucide';

import { LocatairePortalService } from '../../services/locataire-portal.service';
import { ILocataireTicket } from '../../models/locataire-portal.model';
import { LoadingComponent } from '../../../../shared/components/loading/loading';

const STATUS_BADGE_CLASSES: Record<ILocataireTicket['status'], string> = {
  open: 'bg-red-50 text-red-700 border-red-100',
  in_progress: 'bg-amber-50 text-amber-700 border-amber-100',
  resolved: 'bg-green-50 text-green-700 border-green-100',
  closed: 'bg-gray-50 text-gray-500 border-gray-100',
};

@Component({
  selector: 'app-locataire-ticket-detail',
  standalone: true,
  imports: [CommonModule, DatePipe, RouterLink, NgIconComponent, LoadingComponent],
  templateUrl: './locataire-ticket-detail.html',
  viewProviders: [
    provideIcons({ lucideArrowLeft, lucideWrench, lucideMessageSquare, lucideTriangleAlert }),
  ],
})
export class LocataireTicketDetail implements OnInit {
  private readonly route = inject(ActivatedRoute);
  private readonly service = inject(LocatairePortalService);

  loading = signal(true);
  error = signal<string | null>(null);
  ticket = signal<ILocataireTicket | null>(null);

  ngOnInit(): void {
    const id = Number(this.route.snapshot.paramMap.get('id'));
    this.service.getTicket(id).subscribe({
      next: (res) => {
        this.ticket.set(res.data);
        this.loading.set(false);
      },
      error: (err) => {
        this.error.set(err?.error?.message ?? 'Erreur lors du chargement.');
        this.loading.set(false);
      },
    });
  }

  statusBadgeClass(status: ILocataireTicket['status']): string {
    return STATUS_BADGE_CLASSES[status] ?? 'bg-gray-50 text-gray-500 border-gray-100';
  }
}
