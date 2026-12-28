import { Component, Input, OnInit, OnDestroy, output, signal, computed, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { NgIconComponent, provideIcons } from '@ng-icons/core';
import { lucideX, lucideSave, lucideFileSignature, lucidePercent, lucideCalendar } from '@ng-icons/lucide';
import { Subject, takeUntil } from 'rxjs';

import { IMandate } from '../../../models/mandate.model';
import { ILandlord } from '../../../models/landlord.model';
import { MandateService } from '../../../services/mandate.service';
import { LandlordService } from '../../../services/landlord.service';

@Component({
  selector: 'app-mandate-modal',
  standalone: true,
  imports: [CommonModule, FormsModule, NgIconComponent],
  templateUrl: './mandate-modal.html',
  viewProviders: [
    provideIcons({ lucideX, lucideSave, lucideFileSignature, lucidePercent, lucideCalendar }),
  ],
})
export class MandateModal implements OnInit, OnDestroy {
  @Input({ required: true }) propertyId!: number;
  // null = confier à un nouveau bailleur, IMandate = corriger le mandat en cours
  @Input() mandate: IMandate | null = null;

  readonly saved  = output<IMandate>();
  readonly cancel = output<void>();

  private readonly mandateService = inject(MandateService);
  private readonly landlordService = inject(LandlordService);
  private readonly destroy$ = new Subject<void>();

  // ── État ──────────────────────────────────────────────────────
  saving    = signal(false);
  error     = signal<string | null>(null);
  landlords = signal<ILandlord[]>([]);
  loadingLandlords = signal(false);

  // ── Formulaire ────────────────────────────────────────────────
  bailleurId         = signal<number | null>(null);
  commissionRate      = signal<number | null>(null);
  startsOn            = signal<string>(new Date().toISOString().slice(0, 10));
  chargesToBailleur   = signal(false);
  lateFeesToBailleur  = signal(false);

  isEdit = computed(() => !!this.mandate);
  title  = computed(() => (this.isEdit() ? 'Corriger le mandat' : 'Associer un bailleur'));

  isValid = computed(() => this.isEdit() || this.bailleurId() !== null);

  // ── Lifecycle ─────────────────────────────────────────────────
  ngOnInit(): void {
    if (this.mandate) {
      this.commissionRate.set(this.mandate.commission_rate);
      this.startsOn.set(this.mandate.starts_on);
      this.chargesToBailleur.set(this.mandate.charges_to_bailleur);
      this.lateFeesToBailleur.set(this.mandate.late_fees_to_bailleur);
    } else {
      this.loadLandlords();
    }
  }

  ngOnDestroy(): void {
    this.destroy$.next();
    this.destroy$.complete();
  }

  private loadLandlords(): void {
    this.loadingLandlords.set(true);
    this.landlordService
      .findAll({ perPage: 100 })
      .pipe(takeUntil(this.destroy$))
      .subscribe({
        next: (res) => {
          this.landlords.set(res.data);
          this.loadingLandlords.set(false);
        },
        error: () => this.loadingLandlords.set(false),
      });
  }

  onBailleurChange(id: string): void {
    this.bailleurId.set(id ? Number(id) : null);
    const landlord = this.landlords().find((l) => l.id === Number(id));
    if (landlord?.default_commission_rate != null && this.commissionRate() === null) {
      this.commissionRate.set(landlord.default_commission_rate);
    }
  }

  // ── Actions ───────────────────────────────────────────────────
  save(): void {
    if (!this.isValid() || this.saving()) return;

    this.saving.set(true);
    this.error.set(null);

    if (this.mandate) {
      this.mandateService
        .update(this.mandate.id, {
          commission_rate: this.commissionRate() ?? undefined,
          starts_on: this.startsOn(),
          charges_to_bailleur: this.chargesToBailleur(),
          late_fees_to_bailleur: this.lateFeesToBailleur(),
        })
        .pipe(takeUntil(this.destroy$))
        .subscribe({
          next: (res) => {
            this.saving.set(false);
            this.saved.emit(res.data);
          },
          error: (err) => {
            this.saving.set(false);
            this.error.set(err?.error?.message ?? 'Erreur lors de la correction du mandat.');
          },
        });
      return;
    }

    this.mandateService
      .create(this.propertyId, {
        bailleur_id: this.bailleurId()!,
        commission_rate: this.commissionRate() ?? undefined,
        starts_on: this.startsOn(),
        charges_to_bailleur: this.chargesToBailleur(),
        late_fees_to_bailleur: this.lateFeesToBailleur(),
      })
      .pipe(takeUntil(this.destroy$))
      .subscribe({
        next: (res) => {
          this.saving.set(false);
          this.saved.emit(res.data);
        },
        error: (err) => {
          this.saving.set(false);
          this.error.set(err?.error?.message ?? 'Erreur lors de la création du mandat.');
        },
      });
  }

  close(): void {
    this.cancel.emit();
  }
}
