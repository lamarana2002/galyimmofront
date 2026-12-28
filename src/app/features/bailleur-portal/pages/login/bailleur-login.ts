import { Component, OnDestroy, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { NgIconComponent, provideIcons } from '@ng-icons/core';
import { lucideBuilding2, lucideMail, lucideLock, lucideEye, lucideEyeOff, lucideTriangleAlert } from '@ng-icons/lucide';
import { Subject, takeUntil } from 'rxjs';

import { BailleurAuthService } from '../../../../core/bailleur-auth/services/bailleur-auth.service';

@Component({
  selector: 'app-bailleur-login',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterLink, NgIconComponent],
  templateUrl: './bailleur-login.html',
  viewProviders: [
    provideIcons({ lucideBuilding2, lucideMail, lucideLock, lucideEye, lucideEyeOff, lucideTriangleAlert }),
  ],
})
export class BailleurLogin implements OnDestroy {
  private readonly auth     = inject(BailleurAuthService);
  private readonly router   = inject(Router);
  private readonly route    = inject(ActivatedRoute);
  private readonly destroy$ = new Subject<void>();

  email        = signal('');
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
    }
  }

  ngOnDestroy(): void {
    this.destroy$.next();
    this.destroy$.complete();
    if (this.cooldownInterval) clearInterval(this.cooldownInterval);
  }

  submit(): void {
    if (this.loading() || this.cooldown() > 0 || !this.email().trim() || !this.password()) return;

    this.loading.set(true);
    this.error.set(null);

    this.auth.login({ login: this.email().trim(), password: this.password() })
      .pipe(takeUntil(this.destroy$))
      .subscribe({
        next: () => {
          this.loading.set(false);
          this.router.navigate(['/bailleur/properties']);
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
