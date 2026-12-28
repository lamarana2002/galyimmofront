import { Component, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { NgIconComponent, provideIcons } from '@ng-icons/core';
import { lucideBuilding2, lucideMail, lucideCheck, lucideTriangleAlert } from '@ng-icons/lucide';

import { BailleurAuthService } from '../../../../core/bailleur-auth/services/bailleur-auth.service';

@Component({
  selector: 'app-bailleur-forgot-password',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterLink, NgIconComponent],
  templateUrl: './bailleur-forgot-password.html',
  viewProviders: [provideIcons({ lucideBuilding2, lucideMail, lucideCheck, lucideTriangleAlert })],
})
export class BailleurForgotPassword {
  email = signal('');
  loading = signal(false);
  error = signal<string | null>(null);
  successMessage = signal<string | null>(null);

  constructor(private auth: BailleurAuthService) {}

  submit(): void {
    if (!this.email().trim() || this.loading()) return;

    this.loading.set(true);
    this.error.set(null);

    this.auth.forgotPassword(this.email().trim()).subscribe({
      next: (res) => {
        this.loading.set(false);
        this.successMessage.set(res.message);
      },
      error: (err) => {
        this.loading.set(false);
        this.error.set(
          err?.status === 429
            ? 'Trop de demandes. Réessayez dans une minute.'
            : (err?.error?.message ?? 'Une erreur est survenue.'),
        );
      },
    });
  }
}
