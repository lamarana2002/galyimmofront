import { inject, Injectable } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable } from 'rxjs';

import { environment } from '../../../../environments/environment';
import { ILandlord } from '../models/landlord.model';
import { PaginatedResponse } from '../../../shared/interfaces/paginated-response.interface';
import { ApiResponse } from '../../../shared/interfaces/api-response.interface';
import { IQueryParam } from '../../../shared/interfaces/query-parms.interface';
import {
  CreateLandlordPayload,
  LandlordCredentials,
  UpdateLandlordPayload,
} from '../interfaces/landlord-payload.interface';

export type LandlordArchivedFilter = 'only' | 'with';

@Injectable({ providedIn: 'root' })
export class LandlordService {
  private readonly http    = inject(HttpClient);
  private readonly baseUrl = `${environment.baseUrl}/bailleurs`;

  // ── READ ──────────────────────────────────────────────────────

  findAll(
    params?: IQueryParam & { search?: string; archived?: LandlordArchivedFilter },
  ): Observable<PaginatedResponse<ILandlord>> {
    return this.http.get<PaginatedResponse<ILandlord>>(
      this.baseUrl,
      { params: this.buildParams(params) },
    );
  }

  findById(id: number): Observable<ApiResponse<ILandlord>> {
    return this.http.get<ApiResponse<ILandlord>>(`${this.baseUrl}/${id}`);
  }

  // ── CREATE ────────────────────────────────────────────────────

  create(payload: CreateLandlordPayload): Observable<ApiResponse<ILandlord>> {
    return this.http.post<ApiResponse<ILandlord>>(this.baseUrl, payload);
  }

  // ── UPDATE ────────────────────────────────────────────────────

  update(payload: UpdateLandlordPayload): Observable<ApiResponse<ILandlord>> {
    const { id, ...data } = payload;
    return this.http.put<ApiResponse<ILandlord>>(`${this.baseUrl}/${id}`, data);
  }

  // ── DELETE / ARCHIVE ──────────────────────────────────────────

  // 422 tant qu'un mandat est en cours. S'il a eu des mandats, la fiche est
  // archivée (bailleur-response.md §6.1) plutôt que réellement supprimée.
  delete(id: number): Observable<ApiResponse<null>> {
    return this.http.delete<ApiResponse<null>>(`${this.baseUrl}/${id}`);
  }

  restore(id: number): Observable<ApiResponse<ILandlord>> {
    return this.http.put<ApiResponse<ILandlord>>(`${this.baseUrl}/${id}/restore`, {});
  }

  // ── Accès au portail (bailleur-response.md §6.4) ───────────────

  grantAccess(id: number, email?: string): Observable<ApiResponse<ILandlord> & { credentials: LandlordCredentials }> {
    return this.http.post<ApiResponse<ILandlord> & { credentials: LandlordCredentials }>(
      `${this.baseUrl}/${id}/access`,
      email ? { email } : {},
    );
  }

  resetAccess(id: number): Observable<ApiResponse<null> & { credentials: LandlordCredentials }> {
    return this.http.post<ApiResponse<null> & { credentials: LandlordCredentials }>(
      `${this.baseUrl}/${id}/access/reset`,
      {},
    );
  }

  revokeAccess(id: number): Observable<ApiResponse<null>> {
    return this.http.delete<ApiResponse<null>>(`${this.baseUrl}/${id}/access`);
  }

  // ── PRIVATE ───────────────────────────────────────────────────

  private buildParams(params?: IQueryParam & { search?: string; archived?: LandlordArchivedFilter }): HttpParams {
    let p = new HttpParams();
    if (!params) return p;

    const map: Record<string, string | number | null | undefined> = {
      page:     params.page,
      per_page: params.perPage,
      search:   params.search,
      archived: params.archived,
    };

    Object.entries(map).forEach(([key, value]) => {
      if (value !== undefined && value !== null && value !== '') {
        p = p.set(key, value.toString());
      }
    });

    return p;
  }
}
