import { HttpErrorResponse, HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';
import { Router } from '@angular/router';
import { catchError, throwError } from 'rxjs';
import { BailleurAuthService } from '../services/bailleur-auth.service';

// N'agit que sur les routes du portail bailleur : le reste de l'API passe par
// l'interceptor du personnel (core/auth/interceptors/auth.interceptor.ts), qui
// s'efface lui-même sur ces mêmes routes.
export const bailleurAuthInterceptor: HttpInterceptorFn = (req, next) => {
  if (!req.url.includes('/bailleur/')) {
    return next(req);
  }

  const authService = inject(BailleurAuthService);
  const router       = inject(Router);

  const token = authService.getToken();
  const authReq = token
    ? req.clone({ setHeaders: { Authorization: `Bearer ${token}`, Accept: 'application/json' } })
    : req;

  return next(authReq).pipe(
    catchError((err: HttpErrorResponse) => {
      if (err.status === 401) {
        // Jeton expiré ou invalide : on efface la session sans appeler
        // /bailleur/logout, pour ne pas boucler sur un jeton déjà mort.
        authService.clearSession();
        router.navigate(['/bailleur/login'], { queryParams: { reason: 'session_expired' } });
      }

      if (err.status === 403) {
        // Accès retiré ou fiche archivée (bailleur-response.md §6.4) : le
        // message explique déjà la situation, pas besoin de le réinterpréter.
        authService.clearSession();
        router.navigate(['/bailleur/login'], { queryParams: { reason: 'access_revoked' } });
      }

      return throwError(() => err);
    }),
  );
};
