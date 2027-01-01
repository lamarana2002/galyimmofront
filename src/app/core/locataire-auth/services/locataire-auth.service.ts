import { Injectable, computed, signal } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Router } from '@angular/router';
import { Observable, map, of, tap } from 'rxjs';

import { environment } from '../../../../environments/environment';
import { LocatairePortalUser } from '../interfaces/locataire-auth-user.interface';
import { ILocataireProfile } from '../../../features/locataire-portal/models/locataire-portal.model';
import { LOCATAIRE_MOCK_MODE } from '../../../features/locataire-portal/mock/locataire-mock.flag';
import { MOCK_LOCATAIRE_USER } from '../../../features/locataire-portal/mock/locataire-mock-data';

export interface LocataireLoginPayload {
  login: string; // email ou téléphone — front-mobile.md §2.1
  password: string;
}

export interface LocataireAuthResponse {
  token: string;
  user: LocatairePortalUser;
}

// Session du portail locataire : clés dédiées, jamais partagées avec celles
// du personnel ni du bailleur — les trois peuvent être connectés en même
// temps, dans le même navigateur (même principe que bailleur-auth.service.ts).
const TOKEN_KEY = 'locataire_auth_token';
const USER_KEY  = 'locataire_auth_user';

@Injectable({ providedIn: 'root' })
export class LocataireAuthService {
  private readonly apiUrl = environment.baseUrl;

  private _user = signal<LocatairePortalUser | null>(this.loadUserFromStorage());
  readonly user = this._user.asReadonly();
  readonly isLoggedIn = computed(() => !!this._user());

  readonly fullName = computed(() => this._user()?.locataire.full_name ?? '');
  readonly initials = computed(() => {
    const name = this._user()?.locataire.full_name ?? '';
    return name
      .split(' ')
      .filter(Boolean)
      .map((p) => p[0])
      .slice(0, 2)
      .join('')
      .toUpperCase();
  });

  constructor(private http: HttpClient, private router: Router) {}

  // Même préfixe que l'app mobile : rien ne distingue un client web d'un
  // client mobile pour le back, device_name suffit
  // (locataire-portal-response.md §2 — plus de /locataire/* séparé).
  login(payload: LocataireLoginPayload): Observable<LocataireAuthResponse> {
    // Mode mock temporaire : n'importe quel identifiant/mot de passe reconnecte.
    if (LOCATAIRE_MOCK_MODE) {
      const res: LocataireAuthResponse = { token: 'mock-token', user: MOCK_LOCATAIRE_USER };
      this.saveSession(res);
      return of(res);
    }

    return this.http
      .post<LocataireAuthResponse>(`${this.apiUrl}/mobile/login`, { ...payload, device_name: 'web' })
      .pipe(tap((res) => this.saveSession(res)));
  }

  logout(): void {
    if (!LOCATAIRE_MOCK_MODE && this.getToken()) {
      this.http.post(`${this.apiUrl}/mobile/logout`, {}).subscribe({ error: () => {} });
    }
    this.clearSession();
    this.router.navigate(['/locataire/login']);
  }

  // Par code à 6 chiffres, pas par lien — front-mobile.md §2.3.
  forgotPassword(login: string): Observable<{ message: string }> {
    if (LOCATAIRE_MOCK_MODE) {
      return of({ message: 'Si un compte existe, un code a été envoyé par email. (mock)' });
    }
    return this.http.post<{ message: string }>(`${this.apiUrl}/mobile/forgot-password`, { login });
  }

  resetPassword(payload: {
    login: string;
    code: string;
    password: string;
    password_confirmation: string;
  }): Observable<{ message: string }> {
    if (LOCATAIRE_MOCK_MODE) return of({ message: 'Mot de passe réinitialisé. (mock)' });
    return this.http.post<{ message: string }>(`${this.apiUrl}/mobile/reset-password`, payload);
  }

  changePassword(payload: {
    current_password: string;
    password: string;
    password_confirmation: string;
  }): Observable<{ message: string }> {
    if (LOCATAIRE_MOCK_MODE) return of({ message: 'Mot de passe modifié. (mock)' });
    return this.http.put<{ message: string }>(`${this.apiUrl}/mobile/profile/password`, payload);
  }

  // GET /mobile/profile renvoie le locataire à plat (ILocataireProfile), pas
  // le `user` imbriqué de la connexion : on met à jour seulement les champs
  // communs, sans remplacer toute la session.
  refreshUser(): Observable<LocatairePortalUser> {
    const current = this._user();
    if (LOCATAIRE_MOCK_MODE || !current) return of(current ?? MOCK_LOCATAIRE_USER);

    return this.http.get<{ data: ILocataireProfile }>(`${this.apiUrl}/mobile/profile`).pipe(
      map((res) => {
        const p = res.data;
        const updated: LocatairePortalUser = {
          ...current,
          nom: p.nom,
          prenom: p.prenom,
          email: p.email,
          telephone: p.telephone,
          avatar: p.image,
          locataire: {
            ...current.locataire,
            nom: p.nom,
            prenom: p.prenom,
            full_name: p.full_name,
            telephone: p.telephone,
            email: p.email,
            image: p.image,
          },
        };
        this._user.set(updated);
        localStorage.setItem(USER_KEY, JSON.stringify(updated));
        return updated;
      }),
    );
  }

  getToken(): string | null {
    return localStorage.getItem(TOKEN_KEY);
  }

  // Utilisé par l'interceptor sur un 401 : on efface la session localement
  // sans révoquer le jeton (déjà invalide côté serveur), pour éviter une
  // boucle d'appels si /mobile/logout échoue lui aussi.
  clearSession(): void {
    localStorage.removeItem(TOKEN_KEY);
    localStorage.removeItem(USER_KEY);
    this._user.set(null);
  }

  private saveSession(res: LocataireAuthResponse): void {
    localStorage.setItem(TOKEN_KEY, res.token);
    localStorage.setItem(USER_KEY, JSON.stringify(res.user));
    this._user.set(res.user);
  }

  private loadUserFromStorage(): LocatairePortalUser | null {
    // Mode mock temporaire (voir locataire-mock.flag.ts) : utile pour
    // parcourir le portail sans dépendre du serveur (API réelle ou pas).
    if (LOCATAIRE_MOCK_MODE) return MOCK_LOCATAIRE_USER;

    try {
      const raw = localStorage.getItem(USER_KEY);
      return raw ? (JSON.parse(raw) as LocatairePortalUser) : null;
    } catch {
      return null;
    }
  }
}
