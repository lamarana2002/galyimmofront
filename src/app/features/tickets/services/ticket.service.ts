import { HttpClient, HttpParams } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import { environment } from '../../../../environments/environment';
import { ApiResponse } from '../../../shared/interfaces/api-response.interface';
import { ITicket, TicketCategory, TicketListResponse, TicketStatus, UpdateTicketPayload } from '../models/ticket.model';

export interface TicketFilters {
  status?: TicketStatus;
  category?: TicketCategory;
  unite_locations_id?: number;
  per_page?: number;
  page?: number;
}

@Injectable({ providedIn: 'root' })
export class TicketService {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = `${environment.baseUrl}/tickets`;

  findAll(params?: TicketFilters): Observable<TicketListResponse> {
    return this.http.get<TicketListResponse>(this.baseUrl, { params: this.buildParams(params) });
  }

  findById(id: number): Observable<ApiResponse<ITicket>> {
    return this.http.get<ApiResponse<ITicket>>(`${this.baseUrl}/${id}`);
  }

  // Au moins status ou note_agence (front-changes.md §6 bis), permission tickets.manage.
  update(id: number, payload: UpdateTicketPayload): Observable<ApiResponse<ITicket>> {
    return this.http.put<ApiResponse<ITicket>>(`${this.baseUrl}/${id}`, payload);
  }

  private buildParams(params?: TicketFilters): HttpParams {
    let httpParams = new HttpParams();
    if (!params) return httpParams;

    const map: Record<string, string | number | undefined> = {
      status: params.status,
      category: params.category,
      unite_locations_id: params.unite_locations_id,
      per_page: params.per_page,
      page: params.page,
    };

    Object.entries(map).forEach(([key, value]) => {
      if (value !== undefined && value !== null && value !== '') {
        httpParams = httpParams.set(key, value.toString());
      }
    });

    return httpParams;
  }
}
