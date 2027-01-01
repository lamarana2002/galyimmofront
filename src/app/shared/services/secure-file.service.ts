import { inject, Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';

import { environment } from '../../../environments/environment';

// Téléchargement authentifié d'un fichier (contrat, quittance, relevé…) :
// jamais un lien simple, toujours un appel avec le jeton, ouvert ensuite en
// local (locataire-portal-response.md §3 — ces fichiers étaient jusque-là
// publics et leur nom se devinait).
//
// L'API peut renvoyer soit une URL absolue, soit un chemin relatif
// (ex. "/api/v1/mobile/contracts/107/document") : dans ce second cas on le
// résout contre l'origine de l'API, pas celle du front.
@Injectable({ providedIn: 'root' })
export class SecureFileService {
  private readonly http = inject(HttpClient);
  private readonly apiOrigin = new URL(environment.baseUrl).origin;

  open(pathOrUrl: string): void {
    const url = /^https?:\/\//.test(pathOrUrl) ? pathOrUrl : `${this.apiOrigin}${pathOrUrl}`;

    this.http.get(url, { responseType: 'blob' }).subscribe({
      next: (blob) => {
        const blobUrl = window.URL.createObjectURL(blob);
        window.open(blobUrl, '_blank');
        // Révoquer trop tôt casse l'ouverture : window.open navigue de façon
        // asynchrone, il faut laisser le temps au nouvel onglet de charger le blob.
        setTimeout(() => window.URL.revokeObjectURL(blobUrl), 10_000);
      },
      error: () => {},
    });
  }
}
