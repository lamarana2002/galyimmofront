import { Component, Input, OnInit, OnDestroy, output, signal, computed, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { NgIconComponent, provideIcons } from '@ng-icons/core';
import {
  lucideX,
  lucideSave,
  lucideHandshake,
  lucideMail,
  lucidePhone,
  lucideMapPin,
  lucideAlignLeft,
  lucidePercent,
} from '@ng-icons/lucide';
import { Subject, takeUntil } from 'rxjs';
import { ILandlord } from '../../../models/landlord.model';
import { LandlordService } from '../../../services/landlord.service';
import {
  CreateLandlordPayload,
  emptyLandlordForm,
  landlordToUpdatePayload,
  UpdateLandlordPayload,
} from '../../../interfaces/landlord-payload.interface';

@Component({
  selector: 'app-landlord-modal',
  standalone: true,
  imports: [CommonModule, FormsModule, NgIconComponent],
  templateUrl: './landlord-modal.html',
  viewProviders: [
    provideIcons({
      lucideX,
      lucideSave,
      lucideHandshake,
      lucideMail,
      lucidePhone,
      lucideMapPin,
      lucideAlignLeft,
      lucidePercent,
    }),
  ],
})
export class LandlordModal implements OnInit, OnDestroy {
  // null = création, ILandlord = modification
  @Input() landlord: ILandlord | null = null;

  readonly saved  = output<ILandlord>();
  readonly cancel = output<void>();

  private readonly service  = inject(LandlordService);
  private readonly destroy$ = new Subject<void>();

  // ── État ──────────────────────────────────────────────────────
  saving = signal(false);
  error  = signal<string | null>(null);

  // ── Formulaire ────────────────────────────────────────────────
  form = signal<CreateLandlordPayload>(emptyLandlordForm());

  // ── Computed ──────────────────────────────────────────────────
  isEdit = computed(() => !!this.landlord);
  title  = computed(() => (this.isEdit() ? 'Modifier le bailleur' : 'Ajouter un bailleur'));

  isValid = computed(() => {
    const f = this.form();
    return (f.nom || '').trim() !== '' && (f.prenom || '').trim() !== '' && (f.telephone || '').trim() !== '';
  });

  // ── Lifecycle ─────────────────────────────────────────────────
  ngOnInit(): void {
    this.saving.set(false);
    this.error.set(null);
    this.form.set(this.landlord ? landlordToUpdatePayload(this.landlord) : emptyLandlordForm());
  }

  ngOnDestroy(): void {
    this.destroy$.next();
    this.destroy$.complete();
  }

  // ── Actions ───────────────────────────────────────────────────
  save(): void {
    if (!this.isValid() || this.saving()) return;

    this.saving.set(true);
    this.error.set(null);

    const f = this.form();
    const payload: CreateLandlordPayload = {
      ...f,
      email: f.email?.trim() || null,
      adresse: f.adresse?.trim() || null,
      notes: f.notes?.trim() || null,
      default_commission_rate:
        f.default_commission_rate === null || `${f.default_commission_rate}` === ''
          ? null
          : Number(f.default_commission_rate),
    };

    if (this.landlord) {
      this.service
        .update({ id: this.landlord.id, ...payload } as UpdateLandlordPayload)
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
          this.saved.emit(response.data);
        },
        error: (err) => {
          this.saving.set(false);
          this.error.set(err?.error?.message ?? 'Erreur lors de la création.');
        },
      });
  }

  close(): void {
    this.cancel.emit();
  }

  // Helper pour les initiales dans l'avatar placeholder
  get initials(): string {
    const f = this.form();
    return `${f.prenom?.[0] ?? ''}${f.nom?.[0] ?? ''}`.toUpperCase() || '?';
  }
}
