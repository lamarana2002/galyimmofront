import { Component, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { NgIconComponent, provideIcons } from '@ng-icons/core';
import { lucideHome, lucideMail, lucideLock, lucideEye, lucideEyeOff, lucideCheck, lucideTriangleAlert } from '@ng-icons/lucide';

import { LocataireAuthService } from '../../../../core/locataire-auth/services/locataire-auth.service';

// Réinitialisation par code à 6 chiffres, pas par lien — front-mobile.md §2.3.
// Une seule page, deux étapes : demander le code, puis le saisir avec le
// nouveau mot de passe.
@Component({
  selector: 'app-locataire-forgot-password',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterLink, NgIconComponent],
  templateUrl: './locataire-forgot-password.html',
  viewProviders: [
    provideIcons({ lucideHome, lucideMail, lucideLock, lucideEye, lucideEyeOff, lucideCheck, lucideTriangleAlert }),
  ],
})
export class LocataireForgotPassword {
  private readonly auth   = inject(LocataireAuthService);
  private readonly router = inject(Router);

  step = signal<'request' | 'reset'>('request');

  login = signal('');
  code = signal('');
  password = signal('');
  passwordConfirmation = signal('');
  showPassword = signal(false);

  loading = signal(false);
  error = signal<string | null>(null);
  requestMessage = signal<string | null>(null);

  submitRequest(): void {
    if (!this.login().trim() || this.loading()) return;

    this.loading.set(true);
    this.error.set(null);

    this.auth.forgotPassword(this.login().trim()).subscribe({
      next: (res) => {
        this.loading.set(false);
        this.requestMessage.set(res.message);
        this.step.set('reset');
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

  submitReset(): void {
    this.error.set(null);

    if (!this.code().trim() || this.code().trim().length !== 6) {
      this.error.set('Le code doit faire 6 chiffres.');
      return;
    }
    if (!this.password() || this.password().length < 8) {
      this.error.set('Le mot de passe doit faire au moins 8 caractères.');
      return;
    }
    if (this.password() !== this.passwordConfirmation()) {
      this.error.set('Les deux mots de passe ne correspondent pas.');
      return;
    }

    this.loading.set(true);
    this.auth
      .resetPassword({
        login: this.login().trim(),
        code: this.code().trim(),
        password: this.password(),
        password_confirmation: this.passwordConfirmation(),
      })
      .subscribe({
        next: () => {
          this.loading.set(false);
          this.router.navigate(['/locataire/login'], { queryParams: { reason: 'password_reset' } });
        },
        error: (err) => {
          this.loading.set(false);
          const errors = err?.error?.errors;
          if (errors?.['code']) {
            this.error.set(errors['code'][0]);
          } else if (errors) {
            const firstKey = Object.keys(errors)[0];
            this.error.set(errors[firstKey][0]);
          } else {
            this.error.set(err?.error?.message ?? 'Une erreur est survenue.');
          }
        },
      });
  }

  backToRequest(): void {
    this.step.set('request');
    this.error.set(null);
  }
}
