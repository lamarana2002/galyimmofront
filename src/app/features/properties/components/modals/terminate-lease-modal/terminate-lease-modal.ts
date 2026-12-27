import { Component, Input, Output, EventEmitter, OnInit, inject, computed, signal } from '@angular/core';
import { CommonModule, DecimalPipe } from '@angular/common';
import { FormBuilder, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { NgIconComponent, provideIcons } from '@ng-icons/core';
import { lucideX, lucideShieldAlert } from '@ng-icons/lucide';

import { ILocationDeposit } from '../../../models/location.model';
import { TerminateLocationPayload } from '../../../interfaces/terminate-location-payload.interface';

export type { TerminateLocationPayload };

@Component({
  selector: 'app-terminate-lease-modal',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule, NgIconComponent, DecimalPipe],
  providers: [provideIcons({ lucideX, lucideShieldAlert })],
  templateUrl: './terminate-lease-modal.html',
})
export class TerminateLeaseModal implements OnInit {
  @Input() caution?: ILocationDeposit;
  @Input() loading: boolean = false;
  @Output() close = new EventEmitter<void>();
  @Output() confirmed = new EventEmitter<TerminateLocationPayload | undefined>();

  private readonly fb = inject(FormBuilder);

  form!: FormGroup;

  // Rien à régler : la caution n'a jamais été reçue ou a déjà été soldée.
  held = computed(() => this.caution?.held ?? 0);
  hasDeposit = computed(() => this.held() > 0);

  // Signal piloté par les valueChanges du form (form.value n'est pas réactif).
  private readonly formValues = signal<{ caution_rendue: number; retenue: number; imputation_loyers: number }>({
    caution_rendue: 0,
    retenue: 0,
    imputation_loyers: 0,
  });

  allocatedTotal = computed(() => {
    const v = this.formValues();
    return (v.caution_rendue || 0) + (v.retenue || 0) + (v.imputation_loyers || 0);
  });

  remaining = computed(() => this.held() - this.allocatedTotal());
  sumMatches = computed(() => this.remaining() === 0);

  ngOnInit(): void {
    const held = this.held();
    this.form = this.fb.group({
      caution_rendue: [held, [Validators.required, Validators.min(0)]],
      retenue: [0, [Validators.required, Validators.min(0)]],
      motif_retenue: [''],
      imputation_loyers: [0, [Validators.required, Validators.min(0)]],
    });

    this.formValues.set(this.form.value);
    this.form.valueChanges.subscribe(v => this.formValues.set(v));
  }

  get needsMotif(): boolean {
    return (this.form?.get('retenue')?.value ?? 0) > 0;
  }

  canSubmit(): boolean {
    if (!this.hasDeposit()) return true;
    if (!this.form || this.form.invalid) return false;
    if (!this.sumMatches()) return false;
    if (this.needsMotif && !this.form.get('motif_retenue')?.value?.trim()) return false;
    return true;
  }

  onClose(): void {
    this.close.emit();
  }

  onSubmit(): void {
    if (!this.canSubmit()) return;

    if (!this.hasDeposit()) {
      this.confirmed.emit(undefined);
      return;
    }

    const raw = this.form.value;
    const payload: TerminateLocationPayload = {
      caution_rendue: Number(raw.caution_rendue),
      retenue: Number(raw.retenue),
      motif_retenue: raw.retenue > 0 ? raw.motif_retenue : undefined,
      imputation_loyers: Number(raw.imputation_loyers),
    };
    this.confirmed.emit(payload);
  }
}
