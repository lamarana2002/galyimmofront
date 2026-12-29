import { inject, Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';

import { environment } from '../../../../environments/environment';
import { ApiResponse } from '../../../shared/interfaces/api-response.interface';
import { CreateMandatePayload, IMandate } from '../models/mandate.model';

export interface UpdateMandatePayload {
  bailleur_id?: number;
  commission_rate?: number;
  starts_on?: string;
  charges_to_bailleur?: boolean;
  late_fees_to_bailleur?: boolean;
}

@Injectable({ providedIn: 'root' })
export class MandateService {
  private readonly http   = inject(HttpClient);
  private readonly apiUrl = environment.baseUrl;

  // L'historique des mandats d'un bien, du plus récent au plus ancien
  // (bailleur-response.md §6.2).
  findHistory(propertyId: number): Observable<ApiResponse<IMandate[]>> {
    return this.http.get<ApiResponse<IMandate[]>>(`${this.apiUrl}/properties/${propertyId}/mandates`);
  }

  create(propertyId: number, payload: CreateMandatePayload): Observable<ApiResponse<IMandate>> {
    return this.http.post<ApiResponse<IMandate>>(`${this.apiUrl}/properties/${propertyId}/mandates`, payload);
  }

  // 422 tant qu'un relevé clôturé a déjà compté ce mandat.
  update(mandateId: number, payload: UpdateMandatePayload): Observable<ApiResponse<IMandate>> {
    return this.http.put<ApiResponse<IMandate>>(`${this.apiUrl}/mandates/${mandateId}`, payload);
  }

  // 422 si `endsOn` est antérieure à la dernière ligne déjà comptée par un relevé clôturé.
  end(mandateId: number, endsOn: string): Observable<ApiResponse<IMandate>> {
    return this.http.put<ApiResponse<IMandate>>(`${this.apiUrl}/mandates/${mandateId}/end`, { ends_on: endsOn });
  }
}
