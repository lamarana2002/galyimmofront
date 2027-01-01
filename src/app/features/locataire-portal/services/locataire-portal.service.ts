import { inject, Injectable } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable, of } from 'rxjs';

import { environment } from '../../../../environments/environment';
import { ApiResponse } from '../../../shared/interfaces/api-response.interface';
import { SecureFileService } from '../../../shared/services/secure-file.service';
import {
  ICreateTicketPayload,
  ILocataireContract,
  ILocataireDashboard,
  ILocataireDocument,
  ILocataireNotification,
  ILocatairePayment,
  ILocataireProfile,
  ILocataireTicket,
  ILocataireUnit,
  IUpdateProfilePayload,
  TICKET_CATEGORIES,
} from '../models/locataire-portal.model';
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

// Toutes les routes sous /mobile/... : ce préfixe sert l'app mobile ET le
// portail web du locataire (locataire-portal-response.md §2 — rien ne
// distingue les deux côté back, device_name suffit).
@Injectable({ providedIn: 'root' })
export class LocatairePortalService {
  private readonly http        = inject(HttpClient);
  private readonly toast       = inject(ToastService);
  private readonly fileService = inject(SecureFileService);
  private readonly apiUrl      = environment.baseUrl;

  // ── Accueil ──────────────────────────────────────────────────────
  getDashboard(): Observable<ApiResponse<ILocataireDashboard>> {
    if (LOCATAIRE_MOCK_MODE) return of({ success: true, data: MOCK_DASHBOARD });
    return this.http.get<ApiResponse<ILocataireDashboard>>(`${this.apiUrl}/mobile/dashboard`);
  }

  // ── Profil ───────────────────────────────────────────────────────
  getProfile(): Observable<ApiResponse<ILocataireProfile>> {
    if (LOCATAIRE_MOCK_MODE) return of({ success: true, data: { ...MOCK_LOCATAIRE_USER.locataire, description: null, status: 'active' } });
    return this.http.get<ApiResponse<ILocataireProfile>>(`${this.apiUrl}/mobile/profile`);
  }

  // Champs facultatifs, un champ vide n'est pas modifié (front-mobile.md §2.4).
  updateProfile(
    payload: Partial<IUpdateProfilePayload>,
    image?: File | null,
  ): Observable<ApiResponse<ILocataireProfile>> {
    if (LOCATAIRE_MOCK_MODE) {
      return of({
        success: true,
        data: { ...MOCK_LOCATAIRE_USER.locataire, description: null, status: 'active', ...payload },
      });
    }

    const form = new FormData();
    if (payload.nom) form.append('nom', payload.nom);
    if (payload.prenom) form.append('prenom', payload.prenom);
    if (payload.email) form.append('email', payload.email);
    if (payload.telephone) form.append('telephone', payload.telephone);
    if (image) form.append('image', image);
    // Laravel ne lit pas un corps multipart envoyé en PUT : POST + _method=PUT.
    form.append('_method', 'PUT');

    return this.http.post<ApiResponse<ILocataireProfile>>(`${this.apiUrl}/mobile/profile`, form);
  }

  // ── Logement ─────────────────────────────────────────────────────
  getUnit(): Observable<ApiResponse<ILocataireUnit>> {
    if (LOCATAIRE_MOCK_MODE) return of({ success: true, data: MOCK_UNIT_DETAIL });
    return this.http.get<ApiResponse<ILocataireUnit>>(`${this.apiUrl}/mobile/unit`);
  }

  // ── Contrats ─────────────────────────────────────────────────────
  getContracts(): Observable<ApiResponse<ILocataireContract[]>> {
    if (LOCATAIRE_MOCK_MODE) return of({ success: true, data: MOCK_CONTRACTS });
    return this.http.get<ApiResponse<ILocataireContract[]>>(`${this.apiUrl}/mobile/contracts`);
  }

  getContract(id: number): Observable<ApiResponse<ILocataireContract>> {
    if (LOCATAIRE_MOCK_MODE) {
      const contract = MOCK_CONTRACTS.find((c) => c.id === id) ?? MOCK_CONTRACTS[0];
      return of({ success: true, data: contract });
    }
    return this.http.get<ApiResponse<ILocataireContract>>(`${this.apiUrl}/mobile/contracts/${id}`);
  }

  getContractPayments(id: number): Observable<ApiResponse<ILocatairePayment[]>> {
    if (LOCATAIRE_MOCK_MODE) return of({ success: true, data: MOCK_PAYMENTS });
    return this.http.get<ApiResponse<ILocatairePayment[]>>(`${this.apiUrl}/mobile/contracts/${id}/payments`);
  }

  // ── Documents de l'immeuble ──────────────────────────────────────
  getDocuments(): Observable<ApiResponse<ILocataireDocument[]>> {
    if (LOCATAIRE_MOCK_MODE) return of({ success: true, data: MOCK_DOCUMENTS });
    return this.http.get<ApiResponse<ILocataireDocument[]>>(`${this.apiUrl}/mobile/documents`);
  }

  // Fichiers authentifiés, jamais un lien simple — contrat et quittance sont
  // désormais privés (locataire-portal-response.md §3), comme les documents
  // de l'immeuble l'étaient déjà.
  openDocument(documentId: number): void {
    if (LOCATAIRE_MOCK_MODE) {
      this.toast.info('Téléchargement non disponible en mode mock.');
      return;
    }
    this.fileService.open(`${this.apiUrl}/mobile/documents/${documentId}/download`);
  }

  openQuittance(quittanceUrl: string): void {
    if (LOCATAIRE_MOCK_MODE) {
      this.toast.info('Téléchargement non disponible en mode mock.');
      return;
    }
    this.fileService.open(quittanceUrl);
  }

  openContractPdf(contratPdfUrl: string): void {
    if (LOCATAIRE_MOCK_MODE) {
      this.toast.info('Téléchargement non disponible en mode mock.');
      return;
    }
    this.fileService.open(contratPdfUrl);
  }

  // L'avenant d'une révision de loyer, téléchargeable depuis le portail
  // locataire (locataire-portal-response.md §3.3).
  openRentReviewAmendment(amendmentUrl: string): void {
    if (LOCATAIRE_MOCK_MODE) {
      this.toast.info('Téléchargement non disponible en mode mock.');
      return;
    }
    this.fileService.open(amendmentUrl);
  }

  // ── Notifications ────────────────────────────────────────────────
  getNotifications(page = 1): Observable<NotificationsResponse> {
    if (LOCATAIRE_MOCK_MODE) return of(MOCK_NOTIFICATIONS);
    const params = new HttpParams().set('per_page', '20').set('page', page.toString());
    return this.http.get<NotificationsResponse>(`${this.apiUrl}/mobile/notifications`, { params });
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
      `${this.apiUrl}/mobile/notifications/${id}/read`,
      {},
    );
  }

  markAllNotificationsRead(): Observable<ApiResponse<null>> {
    if (LOCATAIRE_MOCK_MODE) {
      MOCK_NOTIFICATIONS.data.forEach((n) => (n.lu = true));
      MOCK_NOTIFICATIONS.non_lues = 0;
      return of({ success: true, data: null });
    }
    return this.http.put<ApiResponse<null>>(`${this.apiUrl}/mobile/notifications/read-all`, {});
  }

  // ── Signalements (tickets) ───────────────────────────────────────
  getTickets(): Observable<ApiResponse<ILocataireTicket[]>> {
    if (LOCATAIRE_MOCK_MODE) return of({ success: true, data: MOCK_TICKETS });
    return this.http.get<ApiResponse<ILocataireTicket[]>>(`${this.apiUrl}/mobile/tickets`);
  }

  getTicket(id: number): Observable<ApiResponse<ILocataireTicket>> {
    if (LOCATAIRE_MOCK_MODE) {
      const ticket = MOCK_TICKETS.find((t) => t.id === id) ?? MOCK_TICKETS[0];
      return of({ success: true, data: ticket });
    }
    return this.http.get<ApiResponse<ILocataireTicket>>(`${this.apiUrl}/mobile/tickets/${id}`);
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

    return this.http.post<ApiResponse<ILocataireTicket>>(`${this.apiUrl}/mobile/tickets`, form);
  }
}
