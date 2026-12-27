import { inject, Injectable } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable } from 'rxjs';
import { toFormDataIfNeeded } from '../../../shared/utils/form-data.utils';

import { environment } from '../../../../environments/environment';
import { ILocataire } from '../models/locataire.model';
import { PaginatedResponse } from '../../../shared/interfaces/paginated-response.interface';
import { ApiResponse } from '../../../shared/interfaces/api-response.interface';
import { IQueryParam } from '../../../shared/interfaces/query-parms.interface';
import {
  CreateLocatairePayload,
  LocataireCredentials,
  UpdateLocatairePayload,
} from '../interfaces/locataire-payload.interface';

export interface LocataireCreateResponse extends ApiResponse<ILocataire> {
  // Présent uniquement si le locataire a été créé sans email (§6).
  credentials?: LocataireCredentials;
}

@Injectable({ providedIn: 'root' })
export class LocataireService {
  private readonly http    = inject(HttpClient);
  private readonly baseUrl = `${environment.baseUrl}/locataires`;

  // ── READ ──────────────────────────────────────────────────────

  findAll(params?: IQueryParam & { search?: string }): Observable<PaginatedResponse<ILocataire>> {
    return this.http.get<PaginatedResponse<ILocataire>>(
      this.baseUrl,
      { params: this.buildParams(params) }
    );
  }

  findById(id: number): Observable<ApiResponse<ILocataire>> {
    return this.http.get<ApiResponse<ILocataire>>(`${this.baseUrl}/${id}`);
  }

  // ── CREATE ────────────────────────────────────────────────────

  create(payload: CreateLocatairePayload): Observable<LocataireCreateResponse> {
    return this.http.post<LocataireCreateResponse>(
      this.baseUrl,
      toFormDataIfNeeded(payload)
    );
  }

  // ── UPDATE ────────────────────────────────────────────────────

  update(payload: UpdateLocatairePayload): Observable<ApiResponse<ILocataire>> {
    const { id, ...data } = payload;
    const body = toFormDataIfNeeded(data);

    // Laravel nécessite _method=PUT pour les FormData
    if (body instanceof FormData) {
      body.append('_method', 'PUT');
      return this.http.post<ApiResponse<ILocataire>>(`${this.baseUrl}/${id}`, body);
    }

    return this.http.put<ApiResponse<ILocataire>>(`${this.baseUrl}/${id}`, body);
  }

  // ── DELETE ────────────────────────────────────────────────────

  delete(id: number): Observable<ApiResponse<null>> {
    return this.http.delete<ApiResponse<null>>(`${this.baseUrl}/${id}`);
  }

  archive(id: number): Observable<ApiResponse<null>> {
    return this.http.delete<ApiResponse<null>>(`${this.baseUrl}/${id}/archive`);
  }

  restore(id: number): Observable<ApiResponse<ILocataire>> {
    return this.http.post<ApiResponse<ILocataire>>(`${this.baseUrl}/${id}/restore`, {});
  }

  // Génère un nouveau mot de passe, affiché une seule fois (front-changes.md §6).
  // Le locataire est déconnecté de l'app mobile. 422 s'il n'a pas de compte mobile.
  resetPassword(id: number): Observable<ApiResponse<null> & { credentials: LocataireCredentials }> {
    return this.http.post<ApiResponse<null> & { credentials: LocataireCredentials }>(
      `${this.baseUrl}/${id}/reset-password`,
      {},
    );
  }

  // ── PRIVATE ───────────────────────────────────────────────────

  private buildParams(params?: IQueryParam & { search?: string }): HttpParams {
    let p = new HttpParams();
    if (!params) return p;

    const map: Record<string, string | number | null | undefined> = {
      page:     params.page,
      per_page: params.perPage,
      search:   params.search,
    };

    Object.entries(map).forEach(([key, value]) => {
      if (value !== undefined && value !== null && value !== '') {
        p = p.set(key, value.toString());
      }
    });

    return p;
  }

}