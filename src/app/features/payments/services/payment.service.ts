import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { CreateFacturePaymentPayload, CreateRentPaymentPayload, FacturePayment } from '../models/facture.model';
import { environment } from '../../../../environments/environment';
import { ApiResponse } from '../../../shared/interfaces/api-response.interface';

@Injectable({ providedIn: 'root' })
export class PaymentService {
  private http = inject(HttpClient);
  private apiUrl = `${environment.baseUrl}/factures`;

  // Le back affecte automatiquement le montant aux plus anciennes échéances
  // impayées du bail (voir front-changes.md §8.2 A) : pas de facture_id à choisir.
  createPayment(payload: CreateRentPaymentPayload): Observable<ApiResponse<FacturePayment>> {
    return this.http.post<ApiResponse<FacturePayment>>(this.apiUrl, payload);
  }

  // Paiement ciblé sur une échéance précise (front-changes.md §8.2 B).
  createPaymentForFacture(
    factureId: number,
    payload: CreateFacturePaymentPayload,
  ): Observable<ApiResponse<FacturePayment>> {
    return this.http.post<ApiResponse<FacturePayment>>(
      `${this.apiUrl}/${factureId}/payments`,
      payload,
    );
  }
}
