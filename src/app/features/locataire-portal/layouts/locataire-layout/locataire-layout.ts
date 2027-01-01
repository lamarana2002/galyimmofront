import { Component, OnInit, inject, signal } from '@angular/core';
import { RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { NgIconComponent, provideIcons } from '@ng-icons/core';
import {
  lucideHome,
  lucideBuilding2,
  lucideFileText,
  lucideWrench,
  lucideBell,
  lucideLogOut,
  lucideKeyRound,
  lucideUser,
  lucideFolderOpen,
} from '@ng-icons/lucide';

import { LocataireAuthService } from '../../../../core/locataire-auth/services/locataire-auth.service';
import { LocatairePortalService } from '../../services/locataire-portal.service';
import { ToastComponent } from '../../../../shared/components/toast/toast';

@Component({
  selector: 'app-locataire-layout',
  standalone: true,
  imports: [RouterLink, RouterLinkActive, RouterOutlet, NgIconComponent, ToastComponent],
  templateUrl: './locataire-layout.html',
  viewProviders: [
    provideIcons({
      lucideHome,
      lucideBuilding2,
      lucideFileText,
      lucideWrench,
      lucideBell,
      lucideLogOut,
      lucideKeyRound,
      lucideUser,
      lucideFolderOpen,
    }),
  ],
})
export class LocataireLayout implements OnInit {
  readonly auth = inject(LocataireAuthService);
  private readonly service = inject(LocatairePortalService);

  unreadCount = signal(0);

  ngOnInit(): void {
    this.service.getNotifications(1).subscribe({
      next: (res) => this.unreadCount.set(res.non_lues),
      error: () => {},
    });
  }

  logout(): void {
    this.auth.logout();
  }
}
