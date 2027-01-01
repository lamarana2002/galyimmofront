import { Component, OnDestroy, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { NgIconComponent, provideIcons } from '@ng-icons/core';
import { lucideHome, lucideMail, lucideLock, lucideEye, lucideEyeOff, lucideTriangleAlert } from '@ng-icons/lucide';
import { Subject, takeUntil } from 'rxjs';

import { LocataireAuthService } from '../../../../core/locataire-auth/services/locataire-auth.service';

@Component({
  selector: 'app-locataire-login',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterLink, NgIconComponent],
  templateUrl: './locataire-login.html',
  viewProviders: [
    provideIcons({ lucideHome, lucideMail, lucideLock, lucideEye, lucideEyeOff, lucideTriangleAlert }),
  ],
})
export class LocataireLogin implements OnDestroy {
  private readonly auth     = inject(LocataireAuthService);
  private readonly router   = inject(Router);
  private readonly route    = inject(ActivatedRoute);
  private readonly destroy$ = new Subject<void>();

  login        = signal('');
  password     = signal('');
  showPassword = signal(false);
  loading      = signal(false);
  error        = signal<string | null>(null);
  cooldown     = signal(0);
  private cooldownInterval?: ReturnType<typeof setInterval>;

  constructor() {
    const reason = this.route.snapshot.queryParams['reason'];
    if (reason === 'session_expired') {
      this.error.set('Votre session a expiré. Reconnectez-vous.');
    } else if (reason === 'access_revoked') {
      this.error.set('Votre accès a été retiré. Contactez votre agence.');
    } else if (reason === 'password_reset') {
      this.error.set(null);
    }
  }

  ngOnDestroy(): void {
    this.destroy$.next();
    this.destroy$.complete();
    if (this.cooldownInterval) clearInterval(this.cooldownInterval);
  }

  submit(): void {
    if (this.loading() || this.cooldown() > 0 || !this.login().trim() || !this.password()) return;

    this.loading.set(true);
    this.error.set(null);

    this.auth.login({ login: this.login().trim(), password: this.password() })
      .pipe(takeUntil(this.destroy$))
      .subscribe({
        next: () => {
          this.loading.set(false);
          this.router.navigate(['/locataire/accueil']);
        },
        error: (err) => {
          this.loading.set(false);
          if (err?.status === 429) {
            this.error.set('Trop de tentatives. Réessayez dans un instant.');
            this.startCooldown(60);
          } else {
            this.error.set(err?.error?.message ?? 'Identifiants incorrects.');
          }
        },
      });
  }

  private startCooldown(seconds: number): void {
    this.cooldown.set(seconds);
    this.cooldownInterval = setInterval(() => {
      this.cooldown.update((v) => {
        if (v <= 1) {
          clearInterval(this.cooldownInterval);
          return 0;
        }
        return v - 1;
      });
    }, 1000);
  }
}
