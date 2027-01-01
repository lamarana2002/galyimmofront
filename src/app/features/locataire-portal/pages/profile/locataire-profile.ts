import { Component, OnInit, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { NgIconComponent, provideIcons } from '@ng-icons/core';
import { lucideUser, lucideCamera, lucideCheck, lucideTriangleAlert } from '@ng-icons/lucide';

import { LocatairePortalService } from '../../services/locataire-portal.service';
import { LocataireAuthService } from '../../../../core/locataire-auth/services/locataire-auth.service';
import { LoadingComponent } from '../../../../shared/components/loading/loading';

@Component({
  selector: 'app-locataire-profile',
  standalone: true,
  imports: [CommonModule, FormsModule, NgIconComponent, LoadingComponent],
  templateUrl: './locataire-profile.html',
  viewProviders: [provideIcons({ lucideUser, lucideCamera, lucideCheck, lucideTriangleAlert })],
})
export class LocataireProfile implements OnInit {
  private readonly service = inject(LocatairePortalService);
  readonly auth = inject(LocataireAuthService);

  loading = signal(true);
  saving = signal(false);
  error = signal<string | null>(null);
  success = signal(false);

  nom = signal('');
  prenom = signal('');
  email = signal('');
  telephone = signal('');

  selectedImage = signal<File | null>(null);
  imagePreview = signal<string | null>(null);

  ngOnInit(): void {
    this.service.getProfile().subscribe({
      next: (res) => {
        this.nom.set(res.data.nom);
        this.prenom.set(res.data.prenom);
        this.email.set(res.data.email ?? '');
        this.telephone.set(res.data.telephone);
        this.loading.set(false);
      },
      error: (err) => {
        this.error.set(err?.error?.message ?? 'Erreur lors du chargement.');
        this.loading.set(false);
      },
    });
  }

  onImageSelected(event: Event): void {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    if (!file) return;

    this.selectedImage.set(file);
    const reader = new FileReader();
    reader.onload = () => this.imagePreview.set(reader.result as string);
    reader.readAsDataURL(file);
  }

  submit(): void {
    this.error.set(null);
    this.success.set(false);
    this.saving.set(true);

    this.service
      .updateProfile(
        {
          nom: this.nom(),
          prenom: this.prenom(),
          email: this.email() || null,
          telephone: this.telephone(),
        },
        this.selectedImage(),
      )
      .subscribe({
        next: () => {
          this.saving.set(false);
          this.success.set(true);
          this.auth.refreshUser().subscribe({ error: () => {} });
        },
        error: (err) => {
          this.saving.set(false);
          const errors = err?.error?.errors;
          if (errors) {
            const firstKey = Object.keys(errors)[0];
            this.error.set(errors[firstKey][0]);
          } else {
            this.error.set(err?.error?.message ?? 'Erreur lors de la mise à jour.');
          }
        },
      });
  }
}
