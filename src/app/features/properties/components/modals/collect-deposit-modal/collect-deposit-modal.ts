import { Component, EventEmitter, Input, Output, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormBuilder, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { NgIconComponent, provideIcons } from '@ng-icons/core';
import {
  lucideX,
  lucideWallet,
  lucideBanknote,
  lucideSmartphone,
  lucideLandmark,
  lucideCreditCard,
} from '@ng-icons/lucide';

import { LocationService } from '../../../services/location.service';
import { ILocationModel } from '../../../models/location.model';
import { CollectDepositPayload } from '../../../interfaces/collect-deposit-payload.interface';

@Component({
  selector: 'app-collect-deposit-modal',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule, NgIconComponent],
  providers: [
    provideIcons({
      lucideX,
      lucideWallet,
      lucideBanknote,
      lucideSmartphone,
      lucideLandmark,
      lucideCreditCard,
    }),
  ],
  templateUrl: './collect-deposit-modal.html',
})
export class CollectDepositModal {
  @Input() locationId!: number;
  @Input() outstanding: number = 0;
  @Output() close = new EventEmitter<void>();
  @Output() collected = new EventEmitter<ILocationModel>();

  private readonly fb = inject(FormBuilder);
  private readonly locationService = inject(LocationService);

  form: FormGroup;
  isSubmitting = false;
  errorMessage = '';

  methods: { id: string; label: string; icon: string }[] = [
    { id: 'especes', label: 'Espèces', icon: 'lucideBanknote' },
    { id: 'virement', label: 'Virement', icon: 'lucideLandmark' },
    { id: 'orange_money', label: 'Orange Money', icon: 'lucideSmartphone' },
    { id: 'cheque', label: 'Chèque', icon: 'lucideCreditCard' },
  ];

  constructor() {
    const today = new Date().toISOString().substring(0, 10);
    this.form = this.fb.group({
      amount: [0, [Validators.required, Validators.min(1)]],
      method: ['especes', Validators.required],
      paid_at: [today, Validators.required],
    });
  }

  ngOnInit(): void {
    if (this.outstanding > 0) {
      this.form.patchValue({ amount: this.outstanding });
    }
  }

  onClose(): void {
    this.close.emit();
  }

  onSubmit(): void {
    if (this.form.invalid || this.isSubmitting) return;

    this.isSubmitting = true;
    this.errorMessage = '';

    this.locationService
      .collectDeposit(this.locationId, this.form.value as CollectDepositPayload)
      .subscribe({
        next: (res) => {
          this.isSubmitting = false;
          this.collected.emit(res.data);
        },
        error: (err) => {
          this.isSubmitting = false;
          // Ex: "Le montant versé (…) dépasse le reste à encaisser sur cette caution (…)."
          this.errorMessage = err?.error?.message ?? "Erreur lors de l'encaissement de la caution.";
        },
      });
  }
}
