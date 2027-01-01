import { Injectable, computed, signal } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Router } from '@angular/router';
import { Observable, tap } from 'rxjs';

import { environment } from '../../../../environments/environment';
import { LocatairePortalUser } from '../interfaces/locataire-auth-user.interface';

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

  // Route à confirmer avec le back : /mobile/login est aujourd'hui réservé à
  // l'app mobile (403 pour tout autre client, front-mobile.md §2.1). On
  // appelle ici /locataire/login, par analogie avec /bailleur/login, en
  // attendant que le back décide comment il ouvre cet accès au web.
  login(payload: LocataireLoginPayload): Observable<LocataireAuthResponse> {
    return this.http
      .post<LocataireAuthResponse>(`${this.apiUrl}/locataire/login`, { ...payload, device_name: 'web' })
      .pipe(tap((res) => this.saveSession(res)));
  }

  logout(): void {
    if (this.getToken()) {
      this.http.post(`${this.apiUrl}/locataire/logout`, {}).subscribe({ error: () => {} });
    }
    this.clearSession();
    this.router.navigate(['/locataire/login']);
  }

  // Par code à 6 chiffres, pas par lien — front-mobile.md §2.3.
  forgotPassword(login: string): Observable<{ message: string }> {
    return this.http.post<{ message: string }>(`${this.apiUrl}/locataire/forgot-password`, { login });
  }

  resetPassword(payload: {
    login: string;
    code: string;
    password: string;
    password_confirmation: string;
  }): Observable<{ message: string }> {
    return this.http.post<{ message: string }>(`${this.apiUrl}/locataire/reset-password`, payload);
  }

  changePassword(payload: {
    current_password: string;
    password: string;
    password_confirmation: string;
  }): Observable<{ message: string }> {
    return this.http.put<{ message: string }>(`${this.apiUrl}/locataire/profile/password`, payload);
  }

  refreshUser(): Observable<LocatairePortalUser> {
    return this.http.get<LocatairePortalUser>(`${this.apiUrl}/locataire/me`).pipe(
      tap((user) => {
        this._user.set(user);
        localStorage.setItem(USER_KEY, JSON.stringify(user));
      }),
    );
  }

  getToken(): string | null {
    return localStorage.getItem(TOKEN_KEY);
  }

  // Utilisé par l'interceptor sur un 401 : on efface la session localement
  // sans révoquer le jeton (déjà invalide côté serveur), pour éviter une
  // boucle d'appels si /locataire/logout échoue lui aussi.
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
    try {
      const raw = localStorage.getItem(USER_KEY);
      return raw ? (JSON.parse(raw) as LocatairePortalUser) : null;
    } catch {
      return null;
    }
  }
}
