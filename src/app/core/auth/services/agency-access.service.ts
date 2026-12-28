import { Injectable, signal } from '@angular/core';

// 'deleted' : agence supprimée par la plateforme (front-changes.md 2.3).
export type AgencyAccessStatus = 'pending' | 'rejected' | 'blocked' | 'deleted';

export interface AgencyAccessState {
  status: AgencyAccessStatus;
  message: string;
}

// Alimenté par l'intercepteur HTTP à la réception d'un 403 contenant
// `structure_status` ; lu par l'écran d'attente/refus/blocage de l'agence.
@Injectable({ providedIn: 'root' })
export class AgencyAccessService {
  private _state = signal<AgencyAccessState | null>(null);
  readonly state = this._state.asReadonly();

  set(state: AgencyAccessState): void {
    this._state.set(state);
  }

  clear(): void {
    this._state.set(null);
  }
}
