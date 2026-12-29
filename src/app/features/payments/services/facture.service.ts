import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from '../../../../environments/environment';
import { ApiResponse } from '../../../shared/interfaces/api-response.interface';
import { Facture, FactureListResponse } from '../models/facture.model';

@Injectable({ providedIn: 'root' })
export class FactureService {
  private http = inject(HttpClient);
  private baseUrl = `${environment.baseUrl}/factures`;

  getByLocation(locationId: number): Observable<FactureListResponse> {
    const params = new HttpParams()
      .set('location_id', locationId.toString())
      .set('per_page', '50');
    return this.http.get<FactureListResponse>(this.baseUrl, { params });
  }

  findAll(params?: { page?: number; perPage?: number }): Observable<FactureListResponse> {
    let httpParams = new HttpParams();
    if (params?.page) httpParams = httpParams.set('page', params.page.toString());
    if (params?.perPage) httpParams = httpParams.set('per_page', params.perPage.toString());

    return this.http.get<FactureListResponse>(this.baseUrl, { params: httpParams });
  }

  getById(id: number): Observable<ApiResponse<Facture>> {
    return this.http.get<ApiResponse<Facture>>(`${this.baseUrl}/${id}`);
  }

  // Annule une pénalité pas encore payée (422 sinon) — définitif, le job ne la
  // repose jamais sur cette échéance (late-fee-response.md §7.5).
  waiveLateFee(id: number): Observable<ApiResponse<Facture>> {
    return this.http.put<ApiResponse<Facture>>(`${this.baseUrl}/${id}/late-fee/waive`, {});
  }
}
