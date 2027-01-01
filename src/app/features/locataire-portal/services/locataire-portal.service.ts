import { inject, Injectable } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable } from 'rxjs';

import { environment } from '../../../../environments/environment';
import { ApiResponse } from '../../../shared/interfaces/api-response.interface';
import {
  ICreateTicketPayload,
  ILocataireContract,
  ILocataireDashboard,
  ILocataireDocument,
  ILocataireNotification,
  ILocatairePayment,
  ILocataireTicket,
  ILocataireUnit,
  IUpdateProfilePayload,
} from '../models/locataire-portal.model';
import { LocatairePortalUser } from '../../../core/locataire-auth/interfaces/locataire-auth-user.interface';

// Calqué sur front-mobile.md §6 : le compteur non-lues arrive à côté des
// données, pas dans `meta`.
export interface NotificationsResponse {
  success: boolean;
  non_lues: number;
  data: ILocataireNotification[];
  meta: { current_page: number; last_page: number; per_page: number; total: number };
}

// Toutes les routes sous /locataire/... — par analogie avec /bailleur/...,
// en attendant la confirmation du back sur la route exacte qui ouvre l'accès
// web du locataire (front-mobile.md réserve /mobile/... à l'app mobile).
@Injectable({ providedIn: 'root' })
export class LocatairePortalService {
  private readonly http   = inject(HttpClient);
  private readonly apiUrl = environment.baseUrl;

  // ── Accueil ──────────────────────────────────────────────────────
  getDashboard(): Observable<ApiResponse<ILocataireDashboard>> {
    return this.http.get<ApiResponse<ILocataireDashboard>>(`${this.apiUrl}/locataire/dashboard`);
  }

  // ── Profil ───────────────────────────────────────────────────────
  getProfile(): Observable<ApiResponse<LocatairePortalUser>> {
    return this.http.get<ApiResponse<LocatairePortalUser>>(`${this.apiUrl}/locataire/profile`);
  }

  // Champs facultatifs, un champ vide n'est pas modifié (front-mobile.md §2.4).
  updateProfile(
    payload: Partial<IUpdateProfilePayload>,
    image?: File | null,
  ): Observable<ApiResponse<LocatairePortalUser>> {
    const form = new FormData();
    if (payload.nom) form.append('nom', payload.nom);
    if (payload.prenom) form.append('prenom', payload.prenom);
    if (payload.email) form.append('email', payload.email);
    if (payload.telephone) form.append('telephone', payload.telephone);
    if (image) form.append('image', image);
    // Laravel ne lit pas un corps multipart envoyé en PUT : POST + _method=PUT.
    form.append('_method', 'PUT');

    return this.http.post<ApiResponse<LocatairePortalUser>>(`${this.apiUrl}/locataire/profile`, form);
  }

  // ── Logement ─────────────────────────────────────────────────────
  getUnit(): Observable<ApiResponse<ILocataireUnit>> {
    return this.http.get<ApiResponse<ILocataireUnit>>(`${this.apiUrl}/locataire/unit`);
  }

  // ── Contrats ─────────────────────────────────────────────────────
  getContracts(): Observable<ApiResponse<ILocataireContract[]>> {
    return this.http.get<ApiResponse<ILocataireContract[]>>(`${this.apiUrl}/locataire/contracts`);
  }

  getContract(id: number): Observable<ApiResponse<ILocataireContract>> {
    return this.http.get<ApiResponse<ILocataireContract>>(`${this.apiUrl}/locataire/contracts/${id}`);
  }

  getContractPayments(id: number): Observable<ApiResponse<ILocatairePayment[]>> {
    return this.http.get<ApiResponse<ILocatairePayment[]>>(`${this.apiUrl}/locataire/contracts/${id}/payments`);
  }

  // ── Documents de l'immeuble ──────────────────────────────────────
  getDocuments(): Observable<ApiResponse<ILocataireDocument[]>> {
    return this.http.get<ApiResponse<ILocataireDocument[]>>(`${this.apiUrl}/locataire/documents`);
  }

  // Authentifié : jamais ouvrir file_url directement dans le navigateur
  // (front-mobile.md §5).
  openDocument(documentId: number): void {
    this.http
      .get(`${this.apiUrl}/locataire/documents/${documentId}/download`, { responseType: 'blob' })
      .subscribe({
        next: (blob) => {
          const url = window.URL.createObjectURL(blob);
          window.open(url, '_blank');
          setTimeout(() => window.URL.revokeObjectURL(url), 10_000);
        },
        error: () => {},
      });
  }

  openQuittance(quittanceUrl: string): void {
    this.http.get(quittanceUrl, { responseType: 'blob' }).subscribe({
      next: (blob) => {
        const url = window.URL.createObjectURL(blob);
        window.open(url, '_blank');
        setTimeout(() => window.URL.revokeObjectURL(url), 10_000);
      },
      error: () => {},
    });
  }

  openContractPdf(contratPdfUrl: string): void {
    this.http.get(contratPdfUrl, { responseType: 'blob' }).subscribe({
      next: (blob) => {
        const url = window.URL.createObjectURL(blob);
        window.open(url, '_blank');
        setTimeout(() => window.URL.revokeObjectURL(url), 10_000);
      },
      error: () => {},
    });
  }

  // ── Notifications ────────────────────────────────────────────────
  getNotifications(page = 1): Observable<NotificationsResponse> {
    const params = new HttpParams().set('per_page', '20').set('page', page.toString());
    return this.http.get<NotificationsResponse>(`${this.apiUrl}/locataire/notifications`, { params });
  }

  markNotificationRead(id: number): Observable<ApiResponse<ILocataireNotification>> {
    return this.http.put<ApiResponse<ILocataireNotification>>(
      `${this.apiUrl}/locataire/notifications/${id}/read`,
      {},
    );
  }

  markAllNotificationsRead(): Observable<ApiResponse<null>> {
    return this.http.put<ApiResponse<null>>(`${this.apiUrl}/locataire/notifications/read-all`, {});
  }

  // ── Signalements (tickets) ───────────────────────────────────────
  getTickets(): Observable<ApiResponse<ILocataireTicket[]>> {
    return this.http.get<ApiResponse<ILocataireTicket[]>>(`${this.apiUrl}/locataire/tickets`);
  }

  getTicket(id: number): Observable<ApiResponse<ILocataireTicket>> {
    return this.http.get<ApiResponse<ILocataireTicket>>(`${this.apiUrl}/locataire/tickets/${id}`);
  }

  createTicket(payload: ICreateTicketPayload): Observable<ApiResponse<ILocataireTicket>> {
    const form = new FormData();
    form.append('titre', payload.titre);
    form.append('description', payload.description);
    form.append('category', payload.category);
    (payload.images ?? []).forEach((file) => form.append('images[]', file));

    return this.http.post<ApiResponse<ILocataireTicket>>(`${this.apiUrl}/locataire/tickets`, form);
  }
}
