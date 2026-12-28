import { inject, Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';

import { environment } from '../../../../environments/environment';
import { ApiResponse } from '../../../shared/interfaces/api-response.interface';
import {
  CreateAdjustmentPayload,
  IStatement,
  IStatementAdjustment,
  IStatementList,
  PayoutPayload,
} from '../models/statement.model';

@Injectable({ providedIn: 'root' })
export class StatementService {
  private readonly http   = inject(HttpClient);
  private readonly apiUrl = environment.baseUrl;

  findList(bailleurId: number): Observable<ApiResponse<IStatementList>> {
    return this.http.get<ApiResponse<IStatementList>>(`${this.apiUrl}/bailleurs/${bailleurId}/statements`);
  }

  findOne(bailleurId: number, period: string): Observable<ApiResponse<IStatement>> {
    return this.http.get<ApiResponse<IStatement>>(`${this.apiUrl}/bailleurs/${bailleurId}/statements/${period}`);
  }

  // 422 si le mois n'est pas encore terminé.
  close(bailleurId: number, period: string): Observable<ApiResponse<IStatement>> {
    return this.http.post<ApiResponse<IStatement>>(
      `${this.apiUrl}/bailleurs/${bailleurId}/statements/${period}/close`,
      {},
    );
  }

  payout(bailleurId: number, period: string, payload: PayoutPayload): Observable<ApiResponse<IStatement>> {
    return this.http.post<ApiResponse<IStatement>>(
      `${this.apiUrl}/bailleurs/${bailleurId}/statements/${period}/payout`,
      payload,
    );
  }

  // Le relevé contient les revenus du bailleur : route authentifiée, pas de lien
  // public (bailleur-response.md §6.3) — téléchargé en blob avec le jeton.
  downloadPdf(bailleurId: number, period: string): Observable<Blob> {
    return this.http.get(`${this.apiUrl}/bailleurs/${bailleurId}/statements/${period}/pdf`, {
      responseType: 'blob',
    });
  }

  openPdf(bailleurId: number, period: string): void {
    this.downloadPdf(bailleurId, period).subscribe({
      next: (blob) => {
        const url = window.URL.createObjectURL(blob);
        window.open(url, '_blank');
        // Révoquer trop tôt casse l'ouverture : window.open navigue de façon
        // asynchrone, il faut laisser le temps au nouvel onglet de charger le blob.
        setTimeout(() => window.URL.revokeObjectURL(url), 10_000);
      },
      error: () => {},
    });
  }

  // Ajustements pas encore comptés par un relevé clôturé.
  findPendingAdjustments(bailleurId: number): Observable<ApiResponse<IStatementAdjustment[]>> {
    return this.http.get<ApiResponse<IStatementAdjustment[]>>(`${this.apiUrl}/bailleurs/${bailleurId}/adjustments`);
  }

  addAdjustment(bailleurId: number, payload: CreateAdjustmentPayload): Observable<ApiResponse<IStatementAdjustment>> {
    return this.http.post<ApiResponse<IStatementAdjustment>>(
      `${this.apiUrl}/bailleurs/${bailleurId}/adjustments`,
      payload,
    );
  }

  // Tant que l'ajustement n'est pas encore compté par un relevé clôturé.
  deleteAdjustment(adjustmentId: number): Observable<ApiResponse<null>> {
    return this.http.delete<ApiResponse<null>>(`${this.apiUrl}/adjustments/${adjustmentId}`);
  }
}
