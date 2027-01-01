import { inject, Injectable } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable, of } from 'rxjs';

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
  TICKET_CATEGORIES,
} from '../models/locataire-portal.model';
import { LocatairePortalUser } from '../../../core/locataire-auth/interfaces/locataire-auth-user.interface';
import { ToastService } from '../../../shared/services/toast.service';
import { LOCATAIRE_MOCK_MODE } from '../mock/locataire-mock.flag';
import {
  MOCK_CONTRACTS,
  MOCK_DASHBOARD,
  MOCK_DOCUMENTS,
  MOCK_LOCATAIRE_USER,
  MOCK_NOTIFICATIONS,
  MOCK_PAYMENTS,
  MOCK_TICKETS,
  MOCK_UNIT_DETAIL,
} from '../mock/locataire-mock-data';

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
  private readonly toast  = inject(ToastService);
  private readonly apiUrl = environment.baseUrl;

  // ── Accueil ──────────────────────────────────────────────────────
  getDashboard(): Observable<ApiResponse<ILocataireDashboard>> {
    if (LOCATAIRE_MOCK_MODE) return of({ success: true, data: MOCK_DASHBOARD });
    return this.http.get<ApiResponse<ILocataireDashboard>>(`${this.apiUrl}/locataire/dashboard`);
  }

  // ── Profil ───────────────────────────────────────────────────────
  getProfile(): Observable<ApiResponse<LocatairePortalUser>> {
    if (LOCATAIRE_MOCK_MODE) return of({ success: true, data: MOCK_LOCATAIRE_USER });
    return this.http.get<ApiResponse<LocatairePortalUser>>(`${this.apiUrl}/locataire/profile`);
  }

  // Champs facultatifs, un champ vide n'est pas modifié (front-mobile.md §2.4).
  updateProfile(
    payload: Partial<IUpdateProfilePayload>,
    image?: File | null,
  ): Observable<ApiResponse<LocatairePortalUser>> {
    if (LOCATAIRE_MOCK_MODE) {
      return of({ success: true, data: { ...MOCK_LOCATAIRE_USER, ...payload } as LocatairePortalUser });
    }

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
    if (LOCATAIRE_MOCK_MODE) return of({ success: true, data: MOCK_UNIT_DETAIL });
    return this.http.get<ApiResponse<ILocataireUnit>>(`${this.apiUrl}/locataire/unit`);
  }

  // ── Contrats ─────────────────────────────────────────────────────
  getContracts(): Observable<ApiResponse<ILocataireContract[]>> {
    if (LOCATAIRE_MOCK_MODE) return of({ success: true, data: MOCK_CONTRACTS });
    return this.http.get<ApiResponse<ILocataireContract[]>>(`${this.apiUrl}/locataire/contracts`);
  }

  getContract(id: number): Observable<ApiResponse<ILocataireContract>> {
    if (LOCATAIRE_MOCK_MODE) {
      const contract = MOCK_CONTRACTS.find((c) => c.id === id) ?? MOCK_CONTRACTS[0];
      return of({ success: true, data: contract });
    }
    return this.http.get<ApiResponse<ILocataireContract>>(`${this.apiUrl}/locataire/contracts/${id}`);
  }

  getContractPayments(id: number): Observable<ApiResponse<ILocatairePayment[]>> {
    if (LOCATAIRE_MOCK_MODE) return of({ success: true, data: MOCK_PAYMENTS });
    return this.http.get<ApiResponse<ILocatairePayment[]>>(`${this.apiUrl}/locataire/contracts/${id}/payments`);
  }

  // ── Documents de l'immeuble ──────────────────────────────────────
  getDocuments(): Observable<ApiResponse<ILocataireDocument[]>> {
    if (LOCATAIRE_MOCK_MODE) return of({ success: true, data: MOCK_DOCUMENTS });
    return this.http.get<ApiResponse<ILocataireDocument[]>>(`${this.apiUrl}/locataire/documents`);
  }

  // Authentifié : jamais ouvrir file_url directement dans le navigateur
  // (front-mobile.md §5).
  openDocument(documentId: number): void {
    if (LOCATAIRE_MOCK_MODE) {
      this.toast.info('Téléchargement non disponible en mode mock.');
      return;
    }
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
    if (LOCATAIRE_MOCK_MODE) {
      this.toast.info('Téléchargement non disponible en mode mock.');
      return;
    }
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
    if (LOCATAIRE_MOCK_MODE) {
      this.toast.info('Téléchargement non disponible en mode mock.');
      return;
    }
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
    if (LOCATAIRE_MOCK_MODE) return of(MOCK_NOTIFICATIONS);
    const params = new HttpParams().set('per_page', '20').set('page', page.toString());
    return this.http.get<NotificationsResponse>(`${this.apiUrl}/locataire/notifications`, { params });
  }

  markNotificationRead(id: number): Observable<ApiResponse<ILocataireNotification>> {
    if (LOCATAIRE_MOCK_MODE) {
      const notif = MOCK_NOTIFICATIONS.data.find((n) => n.id === id);
      if (notif && !notif.lu) {
        notif.lu = true;
        MOCK_NOTIFICATIONS.non_lues = Math.max(0, MOCK_NOTIFICATIONS.non_lues - 1);
      }
      return of({ success: true, data: notif! });
    }
    return this.http.put<ApiResponse<ILocataireNotification>>(
      `${this.apiUrl}/locataire/notifications/${id}/read`,
      {},
    );
  }

  markAllNotificationsRead(): Observable<ApiResponse<null>> {
    if (LOCATAIRE_MOCK_MODE) {
      MOCK_NOTIFICATIONS.data.forEach((n) => (n.lu = true));
      MOCK_NOTIFICATIONS.non_lues = 0;
      return of({ success: true, data: null });
    }
    return this.http.put<ApiResponse<null>>(`${this.apiUrl}/locataire/notifications/read-all`, {});
  }

  // ── Signalements (tickets) ───────────────────────────────────────
  getTickets(): Observable<ApiResponse<ILocataireTicket[]>> {
    if (LOCATAIRE_MOCK_MODE) return of({ success: true, data: MOCK_TICKETS });
    return this.http.get<ApiResponse<ILocataireTicket[]>>(`${this.apiUrl}/locataire/tickets`);
  }

  getTicket(id: number): Observable<ApiResponse<ILocataireTicket>> {
    if (LOCATAIRE_MOCK_MODE) {
      const ticket = MOCK_TICKETS.find((t) => t.id === id) ?? MOCK_TICKETS[0];
      return of({ success: true, data: ticket });
    }
    return this.http.get<ApiResponse<ILocataireTicket>>(`${this.apiUrl}/locataire/tickets/${id}`);
  }

  createTicket(payload: ICreateTicketPayload): Observable<ApiResponse<ILocataireTicket>> {
    if (LOCATAIRE_MOCK_MODE) {
      const ticket: ILocataireTicket = {
        id: Math.max(0, ...MOCK_TICKETS.map((t) => t.id)) + 1,
        titre: payload.titre,
        description: payload.description,
        category: payload.category,
        category_label: TICKET_CATEGORIES.find((c) => c.value === payload.category)?.label ?? payload.category,
        status: 'open',
        status_label: 'Ouvert',
        images: [],
        note_agence: null,
        is_resolved: false,
        resolved_at: null,
        created_at: new Date().toISOString(),
      };
      MOCK_TICKETS.unshift(ticket);
      return of({ success: true, data: ticket });
    }

    const form = new FormData();
    form.append('titre', payload.titre);
    form.append('description', payload.description);
    form.append('category', payload.category);
    (payload.images ?? []).forEach((file) => form.append('images[]', file));

    return this.http.post<ApiResponse<ILocataireTicket>>(`${this.apiUrl}/locataire/tickets`, form);
  }
}
