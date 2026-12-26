import { Component, OnInit, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink, ActivatedRoute } from '@angular/router';
import { AuthService } from '../../services/auth.service';

@Component({
  selector: 'app-reset-password',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterLink],
  templateUrl: './reset-password.html',
})
export class ResetPassword implements OnInit {
  form = { password: '', password_confirmation: '' };

  token = '';
  email = '';
  linkInvalid = signal(false);

  showPassword  = signal(false);
  submitted     = signal(false);
  loading       = signal(false);
  errorMessage  = signal('');

  constructor(
    private authService: AuthService,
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

  togglePassword(): void {
    this.showPassword.set(!this.showPassword());
  }

  submit(): void {
    this.submitted.set(true);
    this.errorMessage.set('');

    if (!this.form.password || this.form.password.length < 8) {
      this.errorMessage.set('Le mot de passe doit faire au moins 8 caractères.');
      return;
    }
    if (this.form.password !== this.form.password_confirmation) {
      this.errorMessage.set('Les deux mots de passe ne correspondent pas.');
      return;
    }

    this.loading.set(true);
    this.authService
      .resetPassword({
        token: this.token,
        email: this.email,
        password: this.form.password,
        password_confirmation: this.form.password_confirmation,
      })
      .subscribe({
        next: () => {
          this.loading.set(false);
          this.router.navigate(['/auth/login'], {
            queryParams: { reason: 'password_reset' },
          });
        },
        error: (err) => {
          this.loading.set(false);
          const errors = err?.error?.errors;
          if (errors?.['token']) {
            this.linkInvalid.set(true);
          } else if (errors) {
            const firstKey = Object.keys(errors)[0];
            this.errorMessage.set(errors[firstKey][0]);
          } else {
            this.errorMessage.set(err?.error?.message ?? 'Une erreur est survenue.');
          }
        },
      });
  }
}
