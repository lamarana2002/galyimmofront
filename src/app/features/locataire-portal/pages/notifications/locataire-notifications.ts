import { Component, OnInit, inject, signal } from '@angular/core';
import { CommonModule, DatePipe } from '@angular/common';
import { NgIconComponent, provideIcons } from '@ng-icons/core';
import { lucideBell, lucideCheck, lucideCheckCheck, lucideTriangleAlert } from '@ng-icons/lucide';

import { LocatairePortalService } from '../../services/locataire-portal.service';
import { ILocataireNotification } from '../../models/locataire-portal.model';
import { LoadingComponent } from '../../../../shared/components/loading/loading';
import { EmptyStateComponent } from '../../../../shared/components/empty-state/empty-state';
import { ToastService } from '../../../../shared/services/toast.service';

@Component({
  selector: 'app-locataire-notifications',
  standalone: true,
  imports: [CommonModule, DatePipe, NgIconComponent, LoadingComponent, EmptyStateComponent],
  templateUrl: './locataire-notifications.html',
  viewProviders: [provideIcons({ lucideBell, lucideCheck, lucideCheckCheck, lucideTriangleAlert })],
})
export class LocataireNotifications implements OnInit {
  private readonly service = inject(LocatairePortalService);
  private readonly toast = inject(ToastService);

  loading = signal(true);
  error = signal<string | null>(null);
  notifications = signal<ILocataireNotification[]>([]);
  unreadCount = signal(0);

  ngOnInit(): void {
    this.load();
  }

  private load(): void {
    this.service.getNotifications(1).subscribe({
      next: (res) => {
        this.notifications.set(res.data);
        this.unreadCount.set(res.non_lues);
        this.loading.set(false);
      },
      error: (err) => {
        this.error.set(err?.error?.message ?? 'Erreur lors du chargement.');
        this.loading.set(false);
      },
    });
  }

  markRead(notif: ILocataireNotification): void {
    if (notif.lu) return;
    this.service.markNotificationRead(notif.id).subscribe({
      next: () => {
        this.notifications.update((list) =>
          list.map((n) => (n.id === notif.id ? { ...n, lu: true } : n)),
        );
        this.unreadCount.update((count) => Math.max(0, count - 1));
      },
      error: () => this.toast.error('Impossible de marquer cette notification comme lue.'),
    });
  }

  markAllRead(): void {
    if (this.unreadCount() === 0) return;
    this.service.markAllNotificationsRead().subscribe({
      next: () => {
        this.notifications.update((list) => list.map((n) => ({ ...n, lu: true })));
        this.unreadCount.set(0);
        this.toast.success('Toutes les notifications ont été marquées comme lues.');
      },
      error: () => this.toast.error('Une erreur est survenue.'),
    });
  }
}
