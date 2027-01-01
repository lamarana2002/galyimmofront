import { HttpErrorResponse, HttpInterceptorFn } from "@angular/common/http";
import { AuthService } from "../services/auth.service";
import { AgencyAccessService, AgencyAccessStatus } from "../services/agency-access.service";
import { inject } from "@angular/core";
import { Router } from "@angular/router";
import { catchError, throwError } from "rxjs";

interface ForbiddenErrorBody {
  message?: string;
  structure_status?: AgencyAccessStatus;
}

export const authInterceptor: HttpInterceptorFn = (req, next) => {
  // Les portails bailleur et locataire ont chacun leur propre session, leur
  // propre jeton et leur propre interceptor (bailleur-response.md §6.4,
  // locataire-portal-response.md §2 — le locataire passe par /mobile/...,
  // partagé avec l'app mobile) : on ne touche jamais à ces requêtes.
  if (req.url.includes('/bailleur/') || req.url.includes('/mobile/')) {
    return next(req);
  }

  const authService  = inject(AuthService);
  const agencyAccess = inject(AgencyAccessService);
  const router       = inject(Router);

  const token = authService.getToken();

  // Injecter le token si présent
  const authReq = token
    ? req.clone({
        setHeaders: {
          Authorization: `Bearer ${token}`,
          Accept: 'application/json',
        }
      })
    : req;

  return next(authReq).pipe(
    catchError((err: HttpErrorResponse) => {
      // Token expiré ou invalide → déconnexion forcée
      if (err.status === 401) {
        authService.logout();
        router.navigate(['/auth/login'], {
          queryParams: { reason: 'session_expired' }
        });
      }

      // Accès refusé
      if (err.status === 403) {
        const body = (err.error ?? {}) as ForbiddenErrorBody;
        const message = body.message ?? '';

        if (body.structure_status) {
          // Agence en attente / refusée / bloquée / supprimée : l'utilisateur reste
          // connecté (sauf agence supprimée) mais ne peut plus accéder au reste du back-office.
          agencyAccess.set({ status: body.structure_status, message });
          router.navigate(['/agence-statut']);
        } else if (message.includes('agence a été supprimée')) {
          // Repli si ce 403 (ex. pendant /login, avant tout jeton) ne porte pas
          // `structure_status` : le message seul suffit à identifier le cas.
          agencyAccess.set({ status: 'deleted', message });
          router.navigate(['/agence-statut']);
        } else if (message.includes('compte utilisateur') || message.includes('application mobile')) {
          // Compte suspendu/rejeté (jeton déjà révoqué côté serveur),
          // ou locataire qui tente d'utiliser le back-office.
          authService.logout();
          router.navigate(['/auth/login'], {
            queryParams: { reason: 'account_blocked', message }
          });
        } else {
          router.navigate(['/403']);
        }
      }

      return throwError(() => err);
    })
  );
};