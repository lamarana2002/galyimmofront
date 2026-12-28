import { Component, inject } from '@angular/core';
import { RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { NgIconComponent, provideIcons } from '@ng-icons/core';
import { lucideBuilding2, lucideReceipt, lucideLogOut, lucideKeyRound } from '@ng-icons/lucide';

import { BailleurAuthService } from '../../../../core/bailleur-auth/services/bailleur-auth.service';
import { ToastComponent } from '../../../../shared/components/toast/toast';

@Component({
  selector: 'app-bailleur-layout',
  standalone: true,
  imports: [RouterLink, RouterLinkActive, RouterOutlet, NgIconComponent, ToastComponent],
  templateUrl: './bailleur-layout.html',
  viewProviders: [provideIcons({ lucideBuilding2, lucideReceipt, lucideLogOut, lucideKeyRound })],
})
export class BailleurLayout {
  readonly auth = inject(BailleurAuthService);

  logout(): void {
    this.auth.logout();
  }
}
