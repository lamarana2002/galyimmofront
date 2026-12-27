// services/location-unit.service.ts

import { HttpClient, HttpParams } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import { environment } from '../../../../environments/environment';
import { ApiResponse } from '../../../shared/interfaces/api-response.interface';
import { PaginatedResponse } from '../../../shared/interfaces/paginated-response.interface';
import { ILocationUnit } from '../models/location-unit.model';
import { CreateUnitPayload, UpdateUnitPayload } from '../interfaces/unit-payload.interface';
import { UnitStatutEnum } from '../enums/unit-status.enum';
import { IQueryParam } from '../../../shared/interfaces/query-parms.interface';
import { UnitStats } from '../models/unit-stats.model';
import { UnitFilters } from '../interfaces/filter-unit.interface';
import { IUnitGallery } from '../models/unit-gallery.model';

@Injectable({ providedIn: 'root' })
export class LocationUnitService {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = `${environment.baseUrl}/units`; // ou /location-units selon ton API

  // ── READ ──────────────────────────────────────────────────────────

  /**
   * Liste paginée des unités
   * Filtres : property_id, status, search, etc.
   */
  findAll(params?: UnitFilters & IQueryParam): Observable<PaginatedResponse<ILocationUnit>> {
    return this.http.get<PaginatedResponse<ILocationUnit>>(this.baseUrl, {
      params: this.buildParams(params),
    });
  }

  /**
   * Détail d'une unité par ID
   */
  findById(id: number): Observable<ApiResponse<ILocationUnit>> {
    return this.http.get<ApiResponse<ILocationUnit>>(`${this.baseUrl}/${id}`);
  }

  /**
   * Récupère toutes les unités d'une propriété spécifique
   */
  findByPropertyId(
    propertyId: number,
    params?: UnitFilters & IQueryParam,
  ): Observable<PaginatedResponse<ILocationUnit>> {
    return this.http.get<PaginatedResponse<ILocationUnit>>(
      `${environment.baseUrl}/properties/${propertyId}/units`,
      { params: this.buildParams(params) },
    );
  }

  /**
   * Récupère l'unité principale d'une propriété (is_primary = true)
   * Utile pour les biens simples (has_units = false)
   */
  findPrimaryByPropertyId(propertyId: number): Observable<ApiResponse<ILocationUnit>> {
    return this.http.get<ApiResponse<ILocationUnit>>(
      `${environment.baseUrl}/properties/${propertyId}/primary-unit`,
    );
  }

  /**
   * Récupère les unités par statut
   */
  findByStatus(
    status: UnitStatutEnum,
    params?: IQueryParam,
  ): Observable<PaginatedResponse<ILocationUnit>> {
    return this.http.get<PaginatedResponse<ILocationUnit>>(`${this.baseUrl}/status/${status}`, {
      params: this.buildParams(params),
    });
  }

  /**
   * Récupère les unités disponibles (libres)
   */
  findAvailable(params?: IQueryParam): Observable<PaginatedResponse<ILocationUnit>> {
    return this.http.get<PaginatedResponse<ILocationUnit>>(`${this.baseUrl}/available`, {
      params: this.buildParams(params),
    });
  }

  /**
   * Récupère les unités louées
   */
  findRented(params?: IQueryParam): Observable<PaginatedResponse<ILocationUnit>> {
    return this.http.get<PaginatedResponse<ILocationUnit>>(`${this.baseUrl}/rented`, {
      params: this.buildParams(params),
    });
  }

  // ── CREATE ────────────────────────────────────────────────────────

  /**
   * Crée une nouvelle unité locative
   */
  create(payload: CreateUnitPayload): Observable<ApiResponse<ILocationUnit>> {
    const body = payload.model_3d instanceof File ? this.toFormData(payload) : payload;
    return this.http.post<ApiResponse<ILocationUnit>>(this.baseUrl, body);
  }

  /**
   * Crée plusieurs unités en une seule fois (pour un immeuble)
   */
  createMultiple(payloads: CreateUnitPayload[]): Observable<ApiResponse<ILocationUnit[]>> {
    return this.http.post<ApiResponse<ILocationUnit[]>>(`${this.baseUrl}/bulk`, {
      units: payloads,
    });
  }

  // ── UPDATE ────────────────────────────────────────────────────────

  /**
   * Met à jour une unité
   */
  update(payload: UpdateUnitPayload): Observable<ApiResponse<ILocationUnit>> {
    const { id, ...data } = payload;

    if (data.model_3d instanceof File) {
      // Laravel ne lit pas un corps multipart envoyé en PUT : POST + _method=PUT
      const formData = this.toFormData(data);
      formData.append('_method', 'PUT');
      return this.http.post<ApiResponse<ILocationUnit>>(`${this.baseUrl}/${id}`, formData);
    }

    return this.http.put<ApiResponse<ILocationUnit>>(`${this.baseUrl}/${id}`, data);
  }

  /**
   * Change le statut d'une unité (loué, disponible, en travaux...)
   */
  changeStatus(id: number, status: UnitStatutEnum): Observable<ApiResponse<ILocationUnit>> {
    return this.http.patch<ApiResponse<ILocationUnit>>(`${this.baseUrl}/${id}/status`, { status });
  }

  /**
   * Publie/dépublie une unité sur le site vitrine (front-changes.md §5.5). Sans corps.
   * N'est visible sur la vitrine que si le bien est publié lui aussi.
   */
  publish(id: number): Observable<ApiResponse<ILocationUnit>> {
    return this.http.put<ApiResponse<ILocationUnit>>(`${this.baseUrl}/${id}/publish`, {});
  }

  unpublish(id: number): Observable<ApiResponse<ILocationUnit>> {
    return this.http.put<ApiResponse<ILocationUnit>>(`${this.baseUrl}/${id}/unpublish`, {});
  }

  /**
   * Met à jour uniquement les informations financières d'une unité
   */
  updateFinancials(
    id: number,
    financials: {
      rent_amount?: number;
      security_deposit?: number;
      monthly_charges?: number;
      sale_price?: number;
    },
  ): Observable<ApiResponse<ILocationUnit>> {
    return this.http.patch<ApiResponse<ILocationUnit>>(
      `${this.baseUrl}/${id}/financials`,
      financials,
    );
  }

  // ── GALERIE ───────────────────────────────────────────────────────

  /**
   * Upload d'une image dans la galerie d'une unité
   */
  uploadGalleryImage(uniteLocationId: number, file: File): Observable<ApiResponse<IUnitGallery>> {
    const formData = new FormData();
    formData.append('unite_location_id', uniteLocationId.toString());
    formData.append('image', file);

    return this.http.post<ApiResponse<IUnitGallery>>(`${this.baseUrl}/gallery`, formData);
  }

  /**
   * Supprime une image de la galerie d'une unité
   */
  deleteGalleryImage(id: number): Observable<ApiResponse<null>> {
    return this.http.delete<ApiResponse<null>>(`${this.baseUrl}/gallery/${id}`);
  }

  // ── DELETE ────────────────────────────────────────────────────────

  /**
   * Suppression définitive d'une unité
   */
  delete(id: number): Observable<ApiResponse<null>> {
    return this.http.delete<ApiResponse<null>>(`${this.baseUrl}/${id}`);
  }

  /**
   * Archive une unité (soft delete)
   */
  archive(id: number): Observable<ApiResponse<null>> {
    return this.http.delete<ApiResponse<null>>(`${this.baseUrl}/${id}/archive`);
  }

  /**
   * Restaure une unité archivée
   */
  restore(id: number): Observable<ApiResponse<ILocationUnit>> {
    return this.http.post<ApiResponse<ILocationUnit>>(`${this.baseUrl}/${id}/restore`, {});
  }

  // ── STATS ─────────────────────────────────────────────────────────

  /**
   * Récupère les statistiques pour une propriété
   */
  getStatsByPropertyId(propertyId: number): Observable<ApiResponse<UnitStats>> {
    return this.http.get<ApiResponse<UnitStats>>(
      `${environment.baseUrl}/properties/${propertyId}/units/stats`,
    );
  }

  // ── PRIVATE ───────────────────────────────────────────────────────

  private toFormData(payload: object): FormData {
    const formData = new FormData();

    Object.entries(payload).forEach(([key, value]) => {
      if (value === undefined) return;

      if (value instanceof File) {
        formData.append(key, value);
      } else if (typeof value === 'boolean') {
        formData.append(key, value ? '1' : '0');
      } else if (value === null) {
        formData.append(key, '');
      } else if (typeof value === 'object') {
        Object.entries(value).forEach(([k, v]) => formData.append(`${key}[${k}]`, String(v)));
      } else {
        formData.append(key, String(value));
      }
    });

    return formData;
  }

  private buildParams(params?: UnitFilters & IQueryParam): HttpParams {
    let httpParams = new HttpParams();
    if (!params) return httpParams;

    const map: Record<string, string | number | boolean | null | undefined> = {
      page: params.page,
      per_page: params.perPage,
      search: params.search,
      property_id: params.property_id,
      status: params.status,
      unit_type_id: params.unit_type_id,
      is_active: params.is_active,
      is_primary: params.is_primary,
      floor: params.floor,
      min_rent: params.min_rent,
      max_rent: params.max_rent,
      min_surface: params.min_surface,
      max_surface: params.max_surface,
    };

    Object.entries(map).forEach(([key, value]) => {
      if (value !== undefined && value !== null && value !== '') {
        httpParams = httpParams.set(key, value.toString());
      }
    });

    return httpParams;
  }
}
