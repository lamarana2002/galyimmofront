import { Injectable, signal } from '@angular/core';

export type AgencyAccessStatus = 'pending' | 'rejected' | 'blocked';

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
