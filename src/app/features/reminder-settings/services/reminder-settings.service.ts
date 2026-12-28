import { inject, Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';

import { environment } from '../../../../environments/environment';
import { ApiResponse } from '../../../shared/interfaces/api-response.interface';
import {
  IReminderSettingsOverrides,
  IReminderSettingsScoped,
  IReminderSettingsValues,
} from '../models/reminder-settings.model';

@Injectable({ providedIn: 'root' })
export class ReminderSettingsService {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = environment.baseUrl;

  // ── Plateforme (super admin) ──────────────────────────────────
  getPlatform(): Observable<ApiResponse<IReminderSettingsValues>> {
    return this.http.get<ApiResponse<IReminderSettingsValues>>(`${this.baseUrl}/admin/reminder-settings`);
  }

  updatePlatform(payload: Partial<IReminderSettingsValues>): Observable<ApiResponse<IReminderSettingsValues>> {
    return this.http.put<ApiResponse<IReminderSettingsValues>>(`${this.baseUrl}/admin/reminder-settings`, payload);
  }

  // ── Agence ───────────────────────────────────────────────────
  getAgency(): Observable<ApiResponse<IReminderSettingsScoped>> {
    return this.http.get<ApiResponse<IReminderSettingsScoped>>(`${this.baseUrl}/reminder-settings`);
  }

  updateAgency(payload: IReminderSettingsOverrides): Observable<ApiResponse<IReminderSettingsScoped>> {
    return this.http.put<ApiResponse<IReminderSettingsScoped>>(`${this.baseUrl}/reminder-settings`, payload);
  }

  // ── Locataire ────────────────────────────────────────────────
  getTenant(locataireId: number): Observable<ApiResponse<IReminderSettingsScoped>> {
    return this.http.get<ApiResponse<IReminderSettingsScoped>>(
      `${this.baseUrl}/locataires/${locataireId}/reminder-settings`,
    );
  }

  updateTenant(
    locataireId: number,
    payload: IReminderSettingsOverrides,
  ): Observable<ApiResponse<IReminderSettingsScoped>> {
    return this.http.put<ApiResponse<IReminderSettingsScoped>>(
      `${this.baseUrl}/locataires/${locataireId}/reminder-settings`,
      payload,
    );
  }

  deleteTenant(locataireId: number): Observable<ApiResponse<IReminderSettingsScoped>> {
    return this.http.delete<ApiResponse<IReminderSettingsScoped>>(
      `${this.baseUrl}/locataires/${locataireId}/reminder-settings`,
    );
  }
}
