import { inject, Injectable } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable } from 'rxjs';

import { environment } from '../../../../environments/environment';
import { ApiResponse } from '../../../shared/interfaces/api-response.interface';
import { PaginatedResponse } from '../../../shared/interfaces/paginated-response.interface';
import { IQueryParam } from '../../../shared/interfaces/query-parms.interface';
import { ILocationModel } from '../models/location.model';
import { CreateLocationPayload } from '../interfaces/create-location-payload.interface';
import { RenewLocationPayload } from '../interfaces/renew-location-payload.interface';
import { CollectDepositPayload } from '../interfaces/collect-deposit-payload.interface';
import { TerminateLocationPayload } from '../interfaces/terminate-location-payload.interface';
import { ILateFeeTerms } from '../../late-fee-settings/models/late-fee-settings.model';

// term filtre les baux à traiter côté serveur (front-changes.md §7.3 bis) :
// ?term=ending_soon ou ?term=ended.
export interface LocationQueryParam extends IQueryParam {
  term?: 'ending_soon' | 'ended';
}

@Injectable({ providedIn: 'root' })
export class LocationService {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = `${environment.baseUrl}/locations`;

  create(payload: CreateLocationPayload): Observable<ApiResponse<ILocationModel>> {
    return this.http.post<ApiResponse<ILocationModel>>(this.baseUrl, payload);
  }

  findAll(params?: LocationQueryParam): Observable<PaginatedResponse<ILocationModel>> {
    let httpParams = new HttpParams();
    if (params?.page) {
      httpParams = httpParams.set('page', params.page.toString());
    }
    if (params?.perPage) {
      httpParams = httpParams.set('per_page', params.perPage.toString());
    }
    if (params?.search) {
      httpParams = httpParams.set('search', params.search);
    }
    if (params?.term) {
      httpParams = httpParams.set('term', params.term);
    }

    return this.http.get<PaginatedResponse<ILocationModel>>(this.baseUrl, {
      params: httpParams,
    });
  }

  renew(id: number, payload: RenewLocationPayload): Observable<ApiResponse<ILocationModel>> {
    return this.http.post<ApiResponse<ILocationModel>>(`${this.baseUrl}/${id}/renew`, payload);
  }

  // payload est obligatoire uniquement si le bail a une caution conservée
  // (caution.held > 0) — voir TerminateLocationPayload.
  terminate(id: number, payload?: TerminateLocationPayload): Observable<ApiResponse<ILocationModel>> {
    return this.http.delete<ApiResponse<ILocationModel>>(`${this.baseUrl}/${id}/terminate`, {
      body: payload,
    });
  }

  collectDeposit(id: number, payload: CollectDepositPayload): Observable<ApiResponse<ILocationModel>> {
    return this.http.post<ApiResponse<ILocationModel>>(`${this.baseUrl}/${id}/deposit`, payload);
  }

  // Avenant/geste commercial : remplace les conditions de pénalité d'un bail en
  // cours. Ne touche jamais une pénalité déjà posée sur une échéance passée
  // (late-fee-response.md §7.3, late-fee-delivery.md §4).
  setLateFeeTerms(
    id: number,
    payload: Omit<ILateFeeTerms, 'since'>,
  ): Observable<ApiResponse<ILocationModel>> {
    return this.http.put<ApiResponse<ILocationModel>>(`${this.baseUrl}/${id}/late-fee-terms`, payload);
  }

  removeLateFeeTerms(id: number): Observable<ApiResponse<ILocationModel>> {
    return this.http.delete<ApiResponse<ILocationModel>>(`${this.baseUrl}/${id}/late-fee-terms`);
  }
}
