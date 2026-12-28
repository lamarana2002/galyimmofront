import { Component, OnDestroy, OnInit, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { RouterLink, ActivatedRoute } from '@angular/router';
import { AuthService } from '../../services/auth.service';

@Component({
  selector: 'app-login',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterLink],
  templateUrl: './login.html',
})
export class LoginComponent implements OnInit, OnDestroy {

  form = { login: '', password: '' };

  showPassword  = signal(false);
  submitted     = signal(false);
  loading       = signal(false);
  errorMessage  = signal('');
  logoutNotice  = signal('');
  noticeType    = signal<'warning' | 'success'>('warning');
  // front-changes.md 2.1 : 429 après 5 échecs/minute sur le même identifiant.
  cooldown      = signal(0);
  private cooldownTimer?: ReturnType<typeof setInterval>;

  constructor(
    private authService: AuthService,
    private route: ActivatedRoute,
  ) {}

  ngOnInit(): void {
    // Détecter si redirection après une déconnexion forcée
    const params = this.route.snapshot.queryParamMap;
    const reason = params.get('reason');

    if (reason === 'session_expired') {
      this.logoutNotice.set('Votre session a expiré. Veuillez vous reconnecter.');
    } else if (reason === 'account_blocked') {
      this.logoutNotice.set(params.get('message') ?? 'Votre compte a été suspendu.');
    } else if (reason === 'password_reset') {
      this.logoutNotice.set('Mot de passe modifié avec succès. Connectez-vous avec vos nouveaux identifiants.');
      this.noticeType.set('success');
    }
  }

  togglePassword(): void {
    this.showPassword.set(!this.showPassword());
  }

  submit(): void {
    this.submitted.set(true);
    this.errorMessage.set('');

    if (!this.form.login || !this.form.password || this.cooldown() > 0) return;

    this.loading.set(true);
    this.authService.login(this.form).subscribe({
      error: (err) => {
        this.loading.set(false);
        this.errorMessage.set(err?.error?.message ?? 'Login ou mot de passe incorrect.');
        if (err?.status === 429) this.startCooldown(60);
      }
    });
  }

  private startCooldown(seconds: number): void {
    this.cooldown.set(seconds);
    clearInterval(this.cooldownTimer);
    this.cooldownTimer = setInterval(() => {
      const next = this.cooldown() - 1;
      this.cooldown.set(next);
      if (next <= 0) clearInterval(this.cooldownTimer);
    }, 1000);
  }

  ngOnDestroy(): void {
    clearInterval(this.cooldownTimer);
  }
}