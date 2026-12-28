import { Injectable, computed, signal } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Router } from '@angular/router';
import { Observable, tap } from 'rxjs';

import { environment } from '../../../../environments/environment';
import { BailleurPortalUser } from '../interfaces/bailleur-auth-user.interface';

export interface BailleurLoginPayload {
  login: string;
  password: string;
}

export interface BailleurAuthResponse {
  token: string;
  user: BailleurPortalUser;
}

// Session du portail bailleur : clés dédiées, jamais partagées avec celles du
// personnel (core/auth/services/auth.service.ts) — un bailleur et un membre du
// personnel peuvent être connectés en même temps, dans le même navigateur.
const TOKEN_KEY = 'bailleur_auth_token';
const USER_KEY  = 'bailleur_auth_user';

@Injectable({ providedIn: 'root' })
export class BailleurAuthService {
  private readonly apiUrl = environment.baseUrl;

  private _user = signal<BailleurPortalUser | null>(this.loadUserFromStorage());
  readonly user = this._user.asReadonly();
  readonly isLoggedIn = computed(() => !!this._user());

  readonly fullName = computed(() => this._user()?.bailleur.full_name ?? '');
  readonly agencyName = computed(() => this._user()?.bailleur.agency.name ?? '');
  readonly initials = computed(() => {
    const name = this._user()?.bailleur.full_name ?? '';
    return name
      .split(' ')
      .filter(Boolean)
      .map((p) => p[0])
      .slice(0, 2)
      .join('')
      .toUpperCase();
  });

  constructor(private http: HttpClient, private router: Router) {}

  login(payload: BailleurLoginPayload): Observable<BailleurAuthResponse> {
    return this.http
      .post<BailleurAuthResponse>(`${this.apiUrl}/bailleur/login`, { ...payload, device_name: 'web' })
      .pipe(tap((res) => this.saveSession(res)));
  }

  logout(): void {
    if (this.getToken()) {
      this.http.post(`${this.apiUrl}/bailleur/logout`, {}).subscribe({ error: () => {} });
    }
    this.clearSession();
    this.router.navigate(['/bailleur/login']);
  }

  forgotPassword(email: string): Observable<{ message: string }> {
    return this.http.post<{ message: string }>(`${this.apiUrl}/bailleur/forgot-password`, { email });
  }

  resetPassword(payload: {
    email: string;
    token: string;
    password: string;
    password_confirmation: string;
  }): Observable<{ message: string }> {
    return this.http.post<{ message: string }>(`${this.apiUrl}/bailleur/reset-password`, payload);
  }

  changePassword(payload: {
    current_password: string;
    password: string;
    password_confirmation: string;
  }): Observable<{ message: string }> {
    return this.http.put<{ message: string }>(`${this.apiUrl}/bailleur/password`, payload);
  }

  refreshUser(): Observable<BailleurPortalUser> {
    return this.http.get<BailleurPortalUser>(`${this.apiUrl}/bailleur/me`).pipe(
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
  // sans révoquer le jeton (déjà invalide côté serveur), pour éviter une boucle
  // d'appels si /bailleur/logout échoue lui aussi.
  clearSession(): void {
    localStorage.removeItem(TOKEN_KEY);
    localStorage.removeItem(USER_KEY);
    this._user.set(null);
  }

  private saveSession(res: BailleurAuthResponse): void {
    localStorage.setItem(TOKEN_KEY, res.token);
    localStorage.setItem(USER_KEY, JSON.stringify(res.user));
    this._user.set(res.user);
  }

  private loadUserFromStorage(): BailleurPortalUser | null {
    try {
      const raw = localStorage.getItem(USER_KEY);
      return raw ? (JSON.parse(raw) as BailleurPortalUser) : null;
    } catch {
      return null;
    }
  }
}
