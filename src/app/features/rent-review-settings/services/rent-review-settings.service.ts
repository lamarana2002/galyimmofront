import { inject, Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';

import { environment } from '../../../../environments/environment';
import { ApiResponse } from '../../../shared/interfaces/api-response.interface';
import {
  IRentReviewSettingsOverrides,
  IRentReviewSettingsScoped,
  IRentReviewSettingsValues,
} from '../models/rent-review-settings.model';

@Injectable({ providedIn: 'root' })
export class RentReviewSettingsService {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = environment.baseUrl;

  // ── Plateforme (super admin) ──────────────────────────────────
  getPlatform(): Observable<ApiResponse<IRentReviewSettingsValues>> {
    return this.http.get<ApiResponse<IRentReviewSettingsValues>>(`${this.baseUrl}/admin/rent-review-settings`);
  }

  updatePlatform(payload: Partial<IRentReviewSettingsValues>): Observable<ApiResponse<IRentReviewSettingsValues>> {
    return this.http.put<ApiResponse<IRentReviewSettingsValues>>(`${this.baseUrl}/admin/rent-review-settings`, payload);
  }

  // ── Agence ───────────────────────────────────────────────────
  getAgency(): Observable<ApiResponse<IRentReviewSettingsScoped>> {
    return this.http.get<ApiResponse<IRentReviewSettingsScoped>>(`${this.baseUrl}/rent-review-settings`);
  }

  updateAgency(payload: IRentReviewSettingsOverrides): Observable<ApiResponse<IRentReviewSettingsScoped>> {
    return this.http.put<ApiResponse<IRentReviewSettingsScoped>>(`${this.baseUrl}/rent-review-settings`, payload);
  }
}
