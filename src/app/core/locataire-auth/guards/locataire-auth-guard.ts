import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { LocataireAuthService } from '../services/locataire-auth.service';

// ── Guard 1 : locataire connecté ? ─────────────────────────────────
export const locataireAuthGuard: CanActivateFn = (route, state) => {
  const auth   = inject(LocataireAuthService);
  const router = inject(Router);

  if (!auth.isLoggedIn()) {
    router.navigate(['/locataire/login'], { queryParams: { returnUrl: state.url } });
    return false;
  }
  return true;
};

// ── Guard 2 : rediriger si déjà connecté (page de connexion) ───────
export const locataireGuestGuard: CanActivateFn = () => {
  const auth   = inject(LocataireAuthService);
  const router = inject(Router);

  if (auth.isLoggedIn()) {
    router.navigate(['/locataire/accueil']);
    return false;
  }
  return true;
};
