import { HttpErrorResponse, HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';
import { Router } from '@angular/router';
import { catchError, throwError } from 'rxjs';
import { LocataireAuthService } from '../services/locataire-auth.service';

// N'agit que sur /mobile/... : le préfixe partagé par l'app mobile et le
// portail web du locataire (locataire-portal-response.md §2). Le reste de
// l'API passe par les autres interceptors (personnel, bailleur), qui
// s'effacent eux-mêmes sur ces mêmes routes (même principe que
// bailleur-auth.interceptor.ts).
export const locataireAuthInterceptor: HttpInterceptorFn = (req, next) => {
  if (!req.url.includes('/mobile/')) {
    return next(req);
  }

  const authService = inject(LocataireAuthService);
  const router       = inject(Router);

  const token = authService.getToken();
  const authReq = token
    ? req.clone({ setHeaders: { Authorization: `Bearer ${token}`, Accept: 'application/json' } })
    : req;

  return next(authReq).pipe(
    catchError((err: HttpErrorResponse) => {
      if (err.status === 401) {
        // Jeton expiré ou invalide, ou session coupée par le serveur
        // (changement de mot de passe ailleurs, suspension, archivage —
        // front-mobile.md §1.1) : on efface la session sans appeler
        // /mobile/logout, pour ne pas boucler sur un jeton déjà mort.
        authService.clearSession();
        router.navigate(['/locataire/login'], { queryParams: { reason: 'session_expired' } });
      }

      if (err.status === 403) {
        // Compte suspendu/rejeté/archivé : le message explique déjà la
        // situation, pas besoin de le réinterpréter.
        authService.clearSession();
        router.navigate(['/locataire/login'], { queryParams: { reason: 'access_revoked' } });
      }

      return throwError(() => err);
    }),
  );
};
