import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { BailleurAuthService } from '../services/bailleur-auth.service';

// ── Guard 1 : bailleur connecté ? ──────────────────────────────────
export const bailleurAuthGuard: CanActivateFn = (route, state) => {
  const auth   = inject(BailleurAuthService);
  const router = inject(Router);

  if (!auth.isLoggedIn()) {
    router.navigate(['/bailleur/login'], { queryParams: { returnUrl: state.url } });
    return false;
  }
  return true;
};

// ── Guard 2 : rediriger si déjà connecté (page de connexion) ───────
export const bailleurGuestGuard: CanActivateFn = () => {
  const auth   = inject(BailleurAuthService);
  const router = inject(Router);

  if (auth.isLoggedIn()) {
    router.navigate(['/bailleur/properties']);
    return false;
  }
  return true;
};
