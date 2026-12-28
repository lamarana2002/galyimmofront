import { Component, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { NgIconComponent, provideIcons } from '@ng-icons/core';
import { lucideKeyRound, lucideCheck, lucideTriangleAlert } from '@ng-icons/lucide';

import { BailleurAuthService } from '../../../../core/bailleur-auth/services/bailleur-auth.service';

@Component({
  selector: 'app-bailleur-change-password',
  standalone: true,
  imports: [CommonModule, FormsModule, NgIconComponent],
  templateUrl: './bailleur-change-password.html',
  viewProviders: [provideIcons({ lucideKeyRound, lucideCheck, lucideTriangleAlert })],
})
export class BailleurChangePassword {
  private readonly auth = inject(BailleurAuthService);

  currentPassword      = signal('');
  password             = signal('');
  passwordConfirmation = signal('');

  loading = signal(false);
  error   = signal<string | null>(null);
  success = signal(false);

  submit(): void {
    this.error.set(null);
    this.success.set(false);

    if (!this.currentPassword() || !this.password()) {
      this.error.set('Tous les champs sont obligatoires.');
      return;
    }
    if (this.password().length < 8) {
      this.error.set('Le mot de passe doit faire au moins 8 caractères.');
      return;
    }
    if (this.password() !== this.passwordConfirmation()) {
      this.error.set('Les deux mots de passe ne correspondent pas.');
      return;
    }

    this.loading.set(true);
    this.auth
      .changePassword({
        current_password: this.currentPassword(),
        password: this.password(),
        password_confirmation: this.passwordConfirmation(),
      })
      .subscribe({
        next: () => {
          this.loading.set(false);
          this.success.set(true);
          this.currentPassword.set('');
          this.password.set('');
          this.passwordConfirmation.set('');
        },
        error: (err) => {
          this.loading.set(false);
          this.error.set(err?.error?.message ?? 'Erreur lors du changement de mot de passe.');
        },
      });
  }
}
