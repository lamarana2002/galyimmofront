import { Component, Input, OnInit, output, signal, computed, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { NgIconComponent, provideIcons } from '@ng-icons/core';
import {
  lucideX,
  lucideSave,
  lucideUser,
  lucideMail,
  lucidePhone,
  lucideAlignLeft,
  lucideUpload,
  lucideLoader,
  lucideCopy,
  lucideCheck,
  lucideKeyRound,
} from '@ng-icons/lucide';
import { Subject, takeUntil } from 'rxjs';
import { ILocataire } from '../../../models/locataire.model';
import { LocataireService } from '../../../services/locataire.service';
import {
  CreateLocatairePayload,
  emptyLocataireForm,
  LocataireCredentials,
  locataireToUpdatePayload,
  UpdateLocatairePayload,
} from '../../../interfaces/locataire-payload.interface';
import { GenreEnum } from '../../../../../shared/enums/genre.enum';

@Component({
  selector: 'app-locataire-modal',
  standalone: true,
  imports: [CommonModule, FormsModule, NgIconComponent],
  templateUrl: './locataire-modal.html',
  viewProviders: [
    provideIcons({
      lucideX,
      lucideSave,
      lucideUser,
      lucideMail,
      lucidePhone,
      lucideAlignLeft,
      lucideUpload,
      lucideLoader,
      lucideCopy,
      lucideCheck,
      lucideKeyRound,
    }),
  ],
})
export class LocataireModal implements OnInit {
  // null = création, ILocataire = modification
  @Input() locataire: ILocataire | null = null;

  // Emis après sauvegarde réussie — renvoie le locataire créé/modifié
  // Utile pour pré-sélectionner le locataire dans le formulaire de location
  readonly saved = output<ILocataire>();
  readonly cancel = output<void>();

  private readonly service = inject(LocataireService);
  private readonly destroy$ = new Subject<void>();

  // ── État ──────────────────────────────────────────────────────
  saving = signal(false);
  error = signal<string | null>(null);
  imagePreview = signal<string | null>(null);

  // Identifiants générés quand le locataire est créé sans email (§6) :
  // affichés une seule fois, le mot de passe n'est plus récupérable ensuite.
  credentials = signal<LocataireCredentials | null>(null);
  private createdLocataire: ILocataire | null = null;
  copied = signal<'login' | 'password' | null>(null);

  // ── Genre Enum ─────────────────────────────────────────────────
  genreOptions = [
    { value: GenreEnum.MALE, label: GenreEnum.MALE },
    { value: GenreEnum.FEMALE, label: GenreEnum.FEMALE },
  ];

  // ── Formulaire ────────────────────────────────────────────────
  form = signal<CreateLocatairePayload>(emptyLocataireForm());

  // ── Computed ──────────────────────────────────────────────────
  isEdit = computed(() => !!this.locataire);

  title = computed(() => (this.isEdit() ? 'Modifier le locataire' : 'Ajouter un locataire'));

  // Validation simple — champs obligatoires
  isValid = computed(() => {
    const f = this.form();
    return (
      (f.nom || '').trim() !== '' &&
      (f.prenom || '').trim() !== '' &&
      (f.sexe || '').trim() !== '' &&
      (f.telephone || '').trim() !== '' &&
      (this.isEdit() || (f.description || '').trim() !== '') // description requis seulement en création
    );
  });

  // ── Lifecycle ─────────────────────────────────────────────────
  ngOnInit(): void {
    // Réinitialiser l'état complètement
    this.saving.set(false);
    this.error.set(null);
    this.imagePreview.set(null);
    this.form.set(emptyLocataireForm());
    this.credentials.set(null);
    this.createdLocataire = null;

    if (this.locataire) {
      // Mode édition — pré-remplir le formulaire
      const payload = locataireToUpdatePayload(this.locataire);
      this.form.set({
        nom: payload.nom || '',
        prenom: payload.prenom || '',
        sexe: payload.sexe || '',
        telephone: payload.telephone || '',
        email: payload.email || '',
        description: payload.description || '',
        image: undefined,
      });

      // Afficher l'image actuelle
      if (this.locataire.image) {
        this.imagePreview.set(this.locataire.image);
      }
    }
  }

  // ── Actions ───────────────────────────────────────────────────
  onImageSelected(event: Event): void {
    const file = (event.target as HTMLInputElement).files?.[0];
    if (!file) return;

    // Preview immédiat
    const reader = new FileReader();
    reader.onload = (e) => this.imagePreview.set(e.target?.result as string);
    reader.readAsDataURL(file);

    // Stocker le fichier dans le formulaire
    this.form.update((f) => ({ ...f, image: file }));
  }

  save(): void {
    if (!this.isValid() || this.saving()) return;

    this.saving.set(true);
    this.error.set(null);

    const payload = { ...this.form(), email: this.form().email?.trim() || null };

    if (this.locataire) {
      this.service
        .update({ id: this.locataire.id, ...payload } as UpdateLocatairePayload)
        .pipe(takeUntil(this.destroy$))
        .subscribe({
          next: (response) => {
            this.saving.set(false);
            this.saved.emit(response.data);
          },
          error: (err) => {
            this.saving.set(false);
            this.error.set(err?.error?.message ?? 'Erreur lors de la modification.');
          },
        });
      return;
    }

    this.service
      .create(payload)
      .pipe(takeUntil(this.destroy$))
      .subscribe({
        next: (response) => {
          this.saving.set(false);
          if (response.credentials) {
            // Pas d'email : identifiants à remettre à l'agent, à afficher
            // une seule fois avant de fermer (le mot de passe est perdu ensuite).
            this.createdLocataire = response.data;
            this.credentials.set(response.credentials);
          } else {
            this.saved.emit(response.data);
          }
        },
        error: (err) => {
          this.saving.set(false);
          this.error.set(err?.error?.message ?? 'Erreur lors de la création.');
        },
      });
  }

  async copyToClipboard(value: string, field: 'login' | 'password'): Promise<void> {
    await navigator.clipboard.writeText(value);
    this.copied.set(field);
    setTimeout(() => this.copied.set(null), 2000);
  }

  acknowledgeCredentials(): void {
    if (this.createdLocataire) {
      this.saved.emit(this.createdLocataire);
    }
  }

  close(): void {
    // Une fois le locataire créé, il n'y a plus rien à "annuler" : fermer
    // revient à avoir pris connaissance des identifiants.
    if (this.credentials()) {
      this.acknowledgeCredentials();
      return;
    }
    this.cancel.emit();
  }

  ngOnDestroy(): void {
    this.destroy$.next();
    this.destroy$.complete();
  }

  // Helper pour les initiales dans l'avatar placeholder
  get initials(): string {
    const f = this.form();
    return `${f.prenom?.[0] ?? ''}${f.nom?.[0] ?? ''}`.toUpperCase() || '?';
  }
}
