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
  vendor_id?: number;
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

  // Au moins status, note_agence ou cost (front-changes.md §6 bis), permission tickets.manage.
  update(id: number, payload: UpdateTicketPayload): Observable<ApiResponse<ITicket>> {
    return this.http.put<ApiResponse<ITicket>>(`${this.baseUrl}/${id}`, payload);
  }

  // null pour retirer. 422 si archivé, ou pas dans le carnet de l'agence
  // (vendor-workflow-delivery.md §2).
  assignVendor(id: number, vendorId: number | null): Observable<ApiResponse<ITicket>> {
    return this.http.put<ApiResponse<ITicket>>(`${this.baseUrl}/${id}/vendor`, { vendor_id: vendorId });
  }

  uploadInvoice(id: number, file: File): Observable<ApiResponse<ITicket>> {
    const formData = new FormData();
    formData.append('file', file);
    return this.http.post<ApiResponse<ITicket>>(`${this.baseUrl}/${id}/invoice`, formData);
  }

  deleteInvoice(id: number): Observable<ApiResponse<ITicket>> {
    return this.http.delete<ApiResponse<ITicket>>(`${this.baseUrl}/${id}/invoice`);
  }

  // Jeton requis : blob, pas un lien direct (vendor-workflow-delivery.md §2).
  downloadInvoice(id: number): Observable<Blob> {
    return this.http.get(`${this.baseUrl}/${id}/invoice`, { responseType: 'blob' });
  }

  openInvoice(id: number): void {
    this.downloadInvoice(id).subscribe({
      next: (blob) => {
        const url = window.URL.createObjectURL(blob);
        window.open(url, '_blank');
        setTimeout(() => window.URL.revokeObjectURL(url), 10_000);
      },
      error: () => {},
    });
  }

  // 422 si le ticket n'est pas résolu/fermé, sans coût, déjà facturé, ou si le
  // bien n'était pas sous mandat le jour de la réparation
  // (vendor-workflow-delivery.md §3). Permission tickets.manage ET
  // statements.manage.
  billLandlord(id: number, label?: string): Observable<ApiResponse<ITicket>> {
    return this.http.post<ApiResponse<ITicket>>(`${this.baseUrl}/${id}/bill-landlord`, label ? { label } : {});
  }

  private buildParams(params?: TicketFilters): HttpParams {
    let httpParams = new HttpParams();
    if (!params) return httpParams;

    const map: Record<string, string | number | undefined> = {
      status: params.status,
      category: params.category,
      unite_locations_id: params.unite_locations_id,
      vendor_id: params.vendor_id,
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
