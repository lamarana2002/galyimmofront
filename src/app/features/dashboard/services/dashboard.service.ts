import { inject, Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';

import { environment } from '../../../../environments/environment';
import { ApiResponse } from '../../../shared/interfaces/api-response.interface';
import { IDashboardSummary } from '../models/dashboard-summary.model';

@Injectable({ providedIn: 'root' })
export class DashboardService {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = `${environment.baseUrl}/dashboard`;

  getSummary(): Observable<ApiResponse<IDashboardSummary>> {
    return this.http.get<ApiResponse<IDashboardSummary>>(this.baseUrl);
  }
}
