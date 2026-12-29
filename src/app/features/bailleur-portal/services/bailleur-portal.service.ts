import { inject, Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';

import { environment } from '../../../../environments/environment';
import { ApiResponse } from '../../../shared/interfaces/api-response.interface';
import { IBailleurProperty } from '../models/bailleur-property.model';
import { IStatement, IStatementClosedItem } from '../../bailleurs/models/statement.model';

@Injectable({ providedIn: 'root' })
export class BailleurPortalService {
  private readonly http   = inject(HttpClient);
  private readonly apiUrl = environment.baseUrl;

  // Les biens actuellement confiés au bailleur, unités vacantes comprises.
  findProperties(): Observable<ApiResponse<IBailleurProperty[]>> {
    return this.http.get<ApiResponse<IBailleurProperty[]>>(`${this.apiUrl}/bailleur/properties`);
  }

  // Relevés clôturés uniquement : un brouillon peut encore changer, le
  // bailleur ne doit jamais voir un chiffre qui bougera ensuite.
  findStatements(): Observable<ApiResponse<IStatementClosedItem[]>> {
    return this.http.get<ApiResponse<IStatementClosedItem[]>>(`${this.apiUrl}/bailleur/statements`);
  }

  findStatement(period: string): Observable<ApiResponse<IStatement>> {
    return this.http.get<ApiResponse<IStatement>>(`${this.apiUrl}/bailleur/statements/${period}`);
  }

  downloadStatementPdf(period: string): Observable<Blob> {
    return this.http.get(`${this.apiUrl}/bailleur/statements/${period}/pdf`, { responseType: 'blob' });
  }

  openStatementPdf(period: string): void {
    this.downloadStatementPdf(period).subscribe({
      next: (blob) => {
        const url = window.URL.createObjectURL(blob);
        window.open(url, '_blank');
        setTimeout(() => window.URL.revokeObjectURL(url), 10_000);
      },
      error: () => {},
    });
  }

  // Preuve (facture du prestataire) d'un ajustement de réparation, seulement
  // sur un relevé clôturé et seulement pour ses propres ajustements, 404 sinon
  // (vendor-workflow-delivery.md §4).
  downloadAdjustmentProof(adjustmentId: number): Observable<Blob> {
    return this.http.get(`${this.apiUrl}/bailleur/adjustments/${adjustmentId}/proof`, { responseType: 'blob' });
  }

  openAdjustmentProof(adjustmentId: number): void {
    this.downloadAdjustmentProof(adjustmentId).subscribe({
      next: (blob) => {
        const url = window.URL.createObjectURL(blob);
        window.open(url, '_blank');
        setTimeout(() => window.URL.revokeObjectURL(url), 10_000);
      },
      error: () => {},
    });
  }
}
