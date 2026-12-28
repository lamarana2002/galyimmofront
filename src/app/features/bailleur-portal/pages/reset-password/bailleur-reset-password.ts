import { Component, OnInit, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { NgIconComponent, provideIcons } from '@ng-icons/core';
import { lucideBuilding2, lucideLock, lucideEye, lucideEyeOff, lucideTriangleAlert } from '@ng-icons/lucide';

import { BailleurAuthService } from '../../../../core/bailleur-auth/services/bailleur-auth.service';

@Component({
  selector: 'app-bailleur-reset-password',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterLink, NgIconComponent],
  templateUrl: './bailleur-reset-password.html',
  viewProviders: [provideIcons({ lucideBuilding2, lucideLock, lucideEye, lucideEyeOff, lucideTriangleAlert })],
})
export class BailleurResetPassword implements OnInit {
  password = signal('');
  passwordConfirmation = signal('');
  showPassword = signal(false);

  token = '';
  email = '';
  linkInvalid = signal(false);

  loading = signal(false);
  error   = signal<string | null>(null);

  constructor(
    private auth: BailleurAuthService,
    private route: ActivatedRoute,
    private router: Router,
  ) {}

  ngOnInit(): void {
    const params = this.route.snapshot.queryParamMap;
    this.token = params.get('token') ?? '';
    this.email = params.get('email') ?? '';

    if (!this.token || !this.email) {
      this.linkInvalid.set(true);
    }
  }

  submit(): void {
    this.error.set(null);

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
        token: this.token,
        email: this.email,
        password: this.password(),
        password_confirmation: this.passwordConfirmation(),
      })
      .subscribe({
        next: () => {
          this.loading.set(false);
          this.router.navigate(['/bailleur/login'], { queryParams: { reason: 'password_reset' } });
        },
        error: (err) => {
          this.loading.set(false);
          const errors = err?.error?.errors;
          if (errors?.['token']) {
            this.linkInvalid.set(true);
          } else if (errors) {
            const firstKey = Object.keys(errors)[0];
            this.error.set(errors[firstKey][0]);
          } else {
            this.error.set(err?.error?.message ?? 'Une erreur est survenue.');
          }
        },
      });
  }
}
