import { inject, Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';

import { environment } from '../../../../environments/environment';
import { ApiResponse } from '../../../shared/interfaces/api-response.interface';
import {
  ILateFeeSettingsOverrides,
  ILateFeeSettingsScoped,
  ILateFeeSettingsValues,
} from '../models/late-fee-settings.model';

@Injectable({ providedIn: 'root' })
export class LateFeeSettingsService {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = environment.baseUrl;

  // ── Plateforme (super admin) ──────────────────────────────────
  getPlatform(): Observable<ApiResponse<ILateFeeSettingsValues>> {
    return this.http.get<ApiResponse<ILateFeeSettingsValues>>(`${this.baseUrl}/admin/late-fee-settings`);
  }

  updatePlatform(
    payload: Partial<ILateFeeSettingsValues>,
  ): Observable<ApiResponse<ILateFeeSettingsValues>> {
    return this.http.put<ApiResponse<ILateFeeSettingsValues>>(`${this.baseUrl}/admin/late-fee-settings`, payload);
  }

  // ── Agence ───────────────────────────────────────────────────
  getAgency(): Observable<ApiResponse<ILateFeeSettingsScoped>> {
    return this.http.get<ApiResponse<ILateFeeSettingsScoped>>(`${this.baseUrl}/late-fee-settings`);
  }

  updateAgency(payload: ILateFeeSettingsOverrides): Observable<ApiResponse<ILateFeeSettingsScoped>> {
    return this.http.put<ApiResponse<ILateFeeSettingsScoped>>(`${this.baseUrl}/late-fee-settings`, payload);
  }

  // ── Bien ─────────────────────────────────────────────────────
  getProperty(propertyId: number): Observable<ApiResponse<ILateFeeSettingsScoped>> {
    return this.http.get<ApiResponse<ILateFeeSettingsScoped>>(
      `${this.baseUrl}/properties/${propertyId}/late-fee-settings`,
    );
  }

  updateProperty(
    propertyId: number,
    payload: ILateFeeSettingsOverrides,
  ): Observable<ApiResponse<ILateFeeSettingsScoped>> {
    return this.http.put<ApiResponse<ILateFeeSettingsScoped>>(
      `${this.baseUrl}/properties/${propertyId}/late-fee-settings`,
      payload,
    );
  }

  // ── Locataire ────────────────────────────────────────────────
  getTenant(locataireId: number): Observable<ApiResponse<ILateFeeSettingsScoped>> {
    return this.http.get<ApiResponse<ILateFeeSettingsScoped>>(
      `${this.baseUrl}/locataires/${locataireId}/late-fee-settings`,
    );
  }

  updateTenant(
    locataireId: number,
    payload: ILateFeeSettingsOverrides,
  ): Observable<ApiResponse<ILateFeeSettingsScoped>> {
    return this.http.put<ApiResponse<ILateFeeSettingsScoped>>(
      `${this.baseUrl}/locataires/${locataireId}/late-fee-settings`,
      payload,
    );
  }
}
