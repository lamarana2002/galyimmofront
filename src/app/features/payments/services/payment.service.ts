import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { CreateRentPaymentPayload, FacturePayment } from '../models/facture.model';
import { BASE_URL } from '../../../shared/constants/app.constant';
import { ApiResponse } from '../../../shared/interfaces/api-response.interface';

@Injectable({ providedIn: 'root' })
export class PaymentService {
  private http = inject(HttpClient);
  private apiUrl = `${BASE_URL}/factures`;

  // Le back affecte automatiquement le montant aux plus anciennes échéances
  // impayées du bail (voir front-changes.md §8.2) : pas de facture_id à choisir.
  createPayment(payload: CreateRentPaymentPayload): Observable<ApiResponse<FacturePayment>> {
    return this.http.post<ApiResponse<FacturePayment>>(this.apiUrl, payload);
  }
}
