import { Component, computed, inject } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { AuthService } from '../../../core/auth/services/auth.service';
import { AgencyAccessService } from '../../../core/auth/services/agency-access.service';

interface StatusContent {
  icon: string;
  title: string;
  defaultMessage: string;
}

const STATUS_CONTENT: Record<'pending' | 'rejected' | 'blocked' | 'deleted' | 'unknown', StatusContent> = {
  pending: {
    icon: 'M12 8v4l3 3m6-3a9 9 0 1 1-18 0 9 9 0 0 1 18 0Z',
    title: "Agence en attente d'approbation",
    defaultMessage:
      "Votre agence a bien été créée et est en cours de vérification par l'équipe GalyImmo. Vous recevrez un email dès qu'elle sera approuvée.",
  },
  rejected: {
    icon: 'M18 6 6 18M6 6l12 12',
    title: "Inscription refusée",
    defaultMessage:
      "La demande d'inscription de votre agence a été refusée. Contactez GalyImmo pour plus d'informations.",
  },
  blocked: {
    icon: 'M12 15v2m-6 4h12a2 2 0 0 0 2-2v-6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v6a2 2 0 0 0 2 2Zm10-10V7a4 4 0 1 0-8 0v4',
    title: 'Agence bloquée',
    defaultMessage: 'Votre agence est bloquée. Contactez GalyImmo.',
  },
  deleted: {
    icon: 'M19 7 18.1 19a2 2 0 0 1-2 1.9H7.9a2 2 0 0 1-2-1.9L5 7m5 4v6m4-6v6M3 7h18M9 7V5a2 2 0 0 1 2-2h2a2 2 0 0 1 2 2v2',
    title: 'Agence supprimée',
    defaultMessage: 'Votre agence a été supprimée. Contactez GalyImmo.',
  },
  unknown: {
    icon: 'M12 8v4l3 3m6-3a9 9 0 1 1-18 0 9 9 0 0 1 18 0Z',
    title: "Accès temporairement indisponible",
    defaultMessage:
      "Votre agence n'est pas encore active. Reconnectez-vous pour vérifier son statut.",
  },
};

@Component({
  selector: 'app-agency-status',
  standalone: true,
  imports: [RouterLink],
  template: `
    <div class="error-container">
      <div class="glass-panel">
        <div class="icon-wrapper">
          <svg xmlns="http://www.w3.org/2000/svg" width="40" height="40" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
            <path [attr.d]="content().icon"></path>
          </svg>
        </div>
        <h1 class="error-title">{{ content().title }}</h1>
        <p class="error-desc">{{ message() || content().defaultMessage }}</p>
        <div class="actions">
          @if (structureId() && status() !== 'deleted') {
            <a class="btn-primary" [routerLink]="['/structures', structureId()]">Voir mon agence</a>
          }
          <a class="btn-outline" routerLink="/profile">Mon profil</a>
          <button class="btn-outline" (click)="logout()">Me déconnecter</button>
        </div>
      </div>
    </div>
  `,
  styles: [`
    :host {
      display: block;
      height: 100vh;
      width: 100vw;
      background: radial-gradient(circle at top right, var(--color-primary-800, #172630), var(--color-primary-900, #0e1a21));
      color: var(--color-text-inverse, #fff);
      font-family: var(--font-sans, 'Inter', system-ui, sans-serif);
      overflow: hidden;
    }
    .error-container {
      display: flex;
      justify-content: center;
      align-items: center;
      height: 100%;
      padding: 1rem;
    }
    .glass-panel {
      background: rgba(255, 255, 255, 0.03);
      backdrop-filter: blur(12px);
      -webkit-backdrop-filter: blur(12px);
      border: 1px solid rgba(255, 255, 255, 0.08);
      border-radius: 24px;
      padding: 4rem 3rem;
      max-width: 500px;
      text-align: center;
      box-shadow: 0 25px 50px -12px rgba(0, 0, 0, 0.5);
    }
    .icon-wrapper {
      width: 90px;
      height: 90px;
      margin: 0 auto 1.5rem;
      background: linear-gradient(135deg, rgba(200, 114, 84, 0.2), rgba(200, 114, 84, 0.05));
      border-radius: 50%;
      display: flex;
      justify-content: center;
      align-items: center;
      color: var(--color-secondary-500, #b35a3e);
      box-shadow: 0 0 30px rgba(200, 114, 84, 0.2);
    }
    .error-title {
      font-size: 1.5rem;
      font-weight: 600;
      margin: 0 0 1rem;
      color: var(--color-tertiary-50, #fff);
    }
    .error-desc {
      color: var(--color-tertiary-600, #d9d6d2);
      font-size: 1rem;
      line-height: 1.6;
      margin-bottom: 2.5rem;
    }
    .actions {
      display: flex;
      gap: 1rem;
      justify-content: center;
      flex-wrap: wrap;
    }
    a, button {
      font-family: inherit;
      font-size: 0.95rem;
      font-weight: 600;
      padding: 0.75rem 1.5rem;
      border-radius: 12px;
      cursor: pointer;
      transition: all 0.2s ease;
      text-decoration: none;
      display: inline-block;
    }
    .btn-primary {
      background: var(--color-secondary-500, #b35a3e);
      color: white;
      border: none;
      box-shadow: 0 4px 14px rgba(200, 114, 84, 0.4);
    }
    .btn-primary:hover {
      background: var(--color-secondary-600, #b06448);
      transform: translateY(-2px);
    }
    .btn-outline {
      background: transparent;
      color: var(--color-tertiary-200, #fefdfc);
      border: 1px solid rgba(255, 255, 255, 0.2);
    }
    .btn-outline:hover {
      background: rgba(255, 255, 255, 0.05);
      color: white;
      border-color: rgba(255, 255, 255, 0.4);
    }
  `],
})
export class AgencyStatusComponent {
  private router = inject(Router);
  private authService = inject(AuthService);
  private agencyAccess = inject(AgencyAccessService);

  status = computed(() => this.agencyAccess.state()?.status ?? 'unknown');
  content = computed(() => STATUS_CONTENT[this.status()]);
  message = computed(() => this.agencyAccess.state()?.message ?? '');
  structureId = computed(() => this.authService.user()?.structure_id ?? null);

  logout(): void {
    this.authService.logout();
  }
}
