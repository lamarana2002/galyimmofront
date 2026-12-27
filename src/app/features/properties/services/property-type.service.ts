import { inject, Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import { PropertyTypeModel } from '../models/property-type.model';
import { HttpClient } from '@angular/common/http';
import { environment } from '../../../../environments/environment';
import { ApiResponse } from '../../../shared/interfaces/api-response.interface';

@Injectable({ providedIn: 'root' })
export class PropertyTypeService {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = `${environment.baseUrl}/property-types`;

  // ── READ ──────────────────────────────────────────────────────────

  /**
   * Liste des types de propriete
   */
  findAll(): Observable<ApiResponse<PropertyTypeModel[]>> {
    return this.http.get<ApiResponse<PropertyTypeModel[]>>(this.baseUrl);
  }
}
