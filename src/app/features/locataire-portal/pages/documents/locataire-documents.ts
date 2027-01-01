import { Component, OnInit, inject, signal } from '@angular/core';
import { CommonModule, DatePipe } from '@angular/common';
import { NgIconComponent, provideIcons } from '@ng-icons/core';
import { lucideFolderOpen, lucideDownload, lucideTriangleAlert } from '@ng-icons/lucide';

import { LocatairePortalService } from '../../services/locataire-portal.service';
import { ILocataireDocument } from '../../models/locataire-portal.model';
import { LoadingComponent } from '../../../../shared/components/loading/loading';
import { EmptyStateComponent } from '../../../../shared/components/empty-state/empty-state';

@Component({
  selector: 'app-locataire-documents',
  standalone: true,
  imports: [CommonModule, DatePipe, NgIconComponent, LoadingComponent, EmptyStateComponent],
  templateUrl: './locataire-documents.html',
  viewProviders: [provideIcons({ lucideFolderOpen, lucideDownload, lucideTriangleAlert })],
})
export class LocataireDocuments implements OnInit {
  private readonly service = inject(LocatairePortalService);

  loading = signal(true);
  error = signal<string | null>(null);
  documents = signal<ILocataireDocument[]>([]);

  ngOnInit(): void {
    this.service.getDocuments().subscribe({
      next: (res) => {
        this.documents.set(res.data);
        this.loading.set(false);
      },
      error: (err) => {
        this.error.set(err?.error?.message ?? 'Erreur lors du chargement.');
        this.loading.set(false);
      },
    });
  }

  download(doc: ILocataireDocument): void {
    this.service.openDocument(doc.id);
  }

  formatSize(bytes: number | null): string {
    if (!bytes) return '';
    const kb = bytes / 1024;
    return kb < 1024 ? `${kb.toFixed(0)} Ko` : `${(kb / 1024).toFixed(1)} Mo`;
  }
}
