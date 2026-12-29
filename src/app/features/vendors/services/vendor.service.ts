import { inject, Injectable } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable } from 'rxjs';

import { environment } from '../../../../environments/environment';
import { ApiResponse } from '../../../shared/interfaces/api-response.interface';
import { PaginatedResponse } from '../../../shared/interfaces/paginated-response.interface';
import { IQueryParam } from '../../../shared/interfaces/query-parms.interface';
import { TicketCategory } from '../../tickets/models/ticket.model';
import { CreateVendorPayload, IVendor, UpdateVendorPayload } from '../models/vendor.model';

export type VendorArchivedFilter = 'only' | 'with';

@Injectable({ providedIn: 'root' })
export class VendorService {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = `${environment.baseUrl}/vendors`;

  findAll(
    params?: IQueryParam & { specialty?: TicketCategory; archived?: VendorArchivedFilter },
  ): Observable<PaginatedResponse<IVendor>> {
    return this.http.get<PaginatedResponse<IVendor>>(this.baseUrl, { params: this.buildParams(params) });
  }

  findById(id: number): Observable<ApiResponse<IVendor>> {
    return this.http.get<ApiResponse<IVendor>>(`${this.baseUrl}/${id}`);
  }

  create(payload: CreateVendorPayload): Observable<ApiResponse<IVendor>> {
    return this.http.post<ApiResponse<IVendor>>(this.baseUrl, payload);
  }

  update(payload: UpdateVendorPayload): Observable<ApiResponse<IVendor>> {
    const { id, ...data } = payload;
    return this.http.put<ApiResponse<IVendor>>(`${this.baseUrl}/${id}`, data);
  }

  // Supprime vraiment un prestataire que personne n'a assigné ; archive sinon
  // (vendor-workflow-delivery.md §1).
  delete(id: number): Observable<ApiResponse<null>> {
    return this.http.delete<ApiResponse<null>>(`${this.baseUrl}/${id}`);
  }

  restore(id: number): Observable<ApiResponse<IVendor>> {
    return this.http.put<ApiResponse<IVendor>>(`${this.baseUrl}/${id}/restore`, {});
  }

  private buildParams(
    params?: IQueryParam & { specialty?: TicketCategory; archived?: VendorArchivedFilter },
  ): HttpParams {
    let p = new HttpParams();
    if (!params) return p;

    const map: Record<string, string | number | null | undefined> = {
      page: params.page,
      per_page: params.perPage,
      search: params.search,
      specialty: params.specialty,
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
