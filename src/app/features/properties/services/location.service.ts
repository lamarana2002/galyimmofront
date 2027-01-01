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
import { IRentReviewHistoryEntry } from '../../rent-review-settings/models/rent-review-settings.model';

// term filtre les baux à traiter côté serveur (front-changes.md §7.3 bis) :
// ?term=ending_soon ou ?term=ended.
export interface LocationQueryParam extends IQueryParam {
  term?: 'ending_soon' | 'ended';
  // ?review=due : baux dont la révision de loyer est due ou en retard
  // (front-changes.md §7.5 bis).
  review?: 'due';
}

// POST /locations/{id}/rent-review (rent-review-response.md §7.4).
export interface CreateRentReviewPayload {
  decision: 'revise' | 'skip';
  new_rent_amount?: number;
  new_monthly_charges?: number;
  effective_from?: string;
  confirm_large_increase?: boolean;
  note?: string;
}

// La réponse renvoie la ligne d'historique ET le bail à jour, pas imbriqués
// l'un dans l'autre (rent-review-delivery.md §1.7) — pas le format ApiResponse<T> habituel.
export interface RentReviewDecisionResponse {
  success: boolean;
  message?: string;
  data: IRentReviewHistoryEntry;
  lease: ILocationModel;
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
    if (params?.review) {
      httpParams = httpParams.set('review', params.review);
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

  // Cadence propre à ce bail : la date suivante se recalcule, le contrat PDF
  // n'est pas régénéré (rent-review-response.md §7.3).
  updateReviewSettings(id: number, payload: { cadence_months: number }): Observable<ApiResponse<ILocationModel>> {
    return this.http.put<ApiResponse<ILocationModel>>(`${this.baseUrl}/${id}/review-settings`, payload);
  }

  getRentReviews(id: number): Observable<ApiResponse<IRentReviewHistoryEntry[]>> {
    return this.http.get<ApiResponse<IRentReviewHistoryEntry[]>>(`${this.baseUrl}/${id}/rent-reviews`);
  }

  // Refus métier en 422 avec un `code` stable (rent_review_not_due,
  // effective_date_in_the_past, effective_date_not_a_period_start,
  // no_due_from_effective_date, large_increase_unconfirmed) — rent-review-delivery.md §1.4.
  createRentReview(id: number, payload: CreateRentReviewPayload): Observable<RentReviewDecisionResponse> {
    return this.http.post<RentReviewDecisionResponse>(`${this.baseUrl}/${id}/rent-review`, payload);
  }

  // L'avenant montre le loyer d'un locataire : route authentifiée, pas de lien
  // public (rent-review-delivery.md §1.8) — téléchargé en blob avec le jeton.
  openRentReviewAmendment(amendmentUrl: string): void {
    this.http.get(amendmentUrl, { responseType: 'blob' }).subscribe({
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
}
