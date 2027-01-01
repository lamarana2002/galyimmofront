import { Component, OnInit, inject, signal } from '@angular/core';
import { CommonModule, DatePipe } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { NgIconComponent, provideIcons } from '@ng-icons/core';
import { lucideWrench, lucidePlus, lucideX, lucideImagePlus, lucideTriangleAlert } from '@ng-icons/lucide';

import { LocatairePortalService } from '../../services/locataire-portal.service';
import { ILocataireTicket, LocataireTicketCategory, TICKET_CATEGORIES } from '../../models/locataire-portal.model';
import { LoadingComponent } from '../../../../shared/components/loading/loading';
import { EmptyStateComponent } from '../../../../shared/components/empty-state/empty-state';
import { ToastService } from '../../../../shared/services/toast.service';

const STATUS_BADGE_CLASSES: Record<ILocataireTicket['status'], string> = {
  open: 'bg-red-50 text-red-700 border-red-100',
  in_progress: 'bg-amber-50 text-amber-700 border-amber-100',
  resolved: 'bg-green-50 text-green-700 border-green-100',
  closed: 'bg-gray-50 text-gray-500 border-gray-100',
};

@Component({
  selector: 'app-locataire-tickets',
  standalone: true,
  imports: [CommonModule, DatePipe, FormsModule, RouterLink, NgIconComponent, LoadingComponent, EmptyStateComponent],
  templateUrl: './locataire-tickets.html',
  viewProviders: [
    provideIcons({ lucideWrench, lucidePlus, lucideX, lucideImagePlus, lucideTriangleAlert }),
  ],
})
export class LocataireTickets implements OnInit {
  private readonly service = inject(LocatairePortalService);
  private readonly toast = inject(ToastService);

  readonly categories = TICKET_CATEGORIES;

  loading = signal(true);
  error = signal<string | null>(null);
  tickets = signal<ILocataireTicket[]>([]);

  showCreateModal = signal(false);
  creating = signal(false);

  titre = signal('');
  description = signal('');
  category = signal<LocataireTicketCategory>('other');
  images = signal<File[]>([]);
  imagePreviews = signal<string[]>([]);

  ngOnInit(): void {
    this.load();
  }

  private load(): void {
    this.loading.set(true);
    this.service.getTickets().subscribe({
      next: (res) => {
        this.tickets.set(res.data);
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

  openCreateModal(): void {
    this.titre.set('');
    this.description.set('');
    this.category.set('other');
    this.images.set([]);
    this.imagePreviews.set([]);
    this.showCreateModal.set(true);
  }

  closeCreateModal(): void {
    this.showCreateModal.set(false);
  }

  onFilesSelected(event: Event): void {
    const input = event.target as HTMLInputElement;
    const files = Array.from(input.files ?? []).slice(0, 5 - this.images().length);
    if (files.length === 0) return;

    this.images.update((list) => [...list, ...files].slice(0, 5));
    files.forEach((file) => {
      const reader = new FileReader();
      reader.onload = () => this.imagePreviews.update((list) => [...list, reader.result as string]);
      reader.readAsDataURL(file);
    });
    input.value = '';
  }

  removeImage(index: number): void {
    this.images.update((list) => list.filter((_, i) => i !== index));
    this.imagePreviews.update((list) => list.filter((_, i) => i !== index));
  }

  submit(): void {
    if (!this.titre().trim() || !this.description().trim() || this.creating()) return;

    this.creating.set(true);
    this.service
      .createTicket({
        titre: this.titre().trim(),
        description: this.description().trim(),
        category: this.category(),
        images: this.images(),
      })
      .subscribe({
        next: (res) => {
          this.creating.set(false);
          this.tickets.update((list) => [res.data, ...list]);
          this.showCreateModal.set(false);
          this.toast.success('Votre signalement a bien été envoyé.');
        },
        error: (err) => {
          this.creating.set(false);
          this.toast.error(err?.error?.message ?? 'Une erreur est survenue.');
        },
      });
  }
}
