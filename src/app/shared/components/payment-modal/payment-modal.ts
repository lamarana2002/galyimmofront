import { Component, EventEmitter, Input, Output, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormBuilder, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { NgIconComponent, provideIcons } from '@ng-icons/core';
import {
  lucideX,
  lucideCreditCard,
  lucideBanknote,
  lucideSmartphone,
  lucideLandmark,
  lucideCheckCircle
} from '@ng-icons/lucide';
import { PaymentService } from '../../../features/payments/services/payment.service';
import { CreateFacturePaymentPayload, CreateRentPaymentPayload, FacturePayment, PaymentMethod } from '../../../features/payments/models/facture.model';

@Component({
  selector: 'app-payment-modal',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule, NgIconComponent],
  providers: [
    provideIcons({
      lucideX,
      lucideCreditCard,
      lucideBanknote,
      lucideSmartphone,
      lucideLandmark,
      lucideCheckCircle
    })
  ],
  templateUrl: './payment-modal.html',
})
export class PaymentModalComponent {
  @Input() contractId!: number;
  // Si renseigné, le versement cible uniquement cette échéance
  // (POST /factures/{id}/payments) au lieu du bail entier.
  @Input() factureId?: number;
  @Input() balanceDue: number = 0;
  // Rappel affiché sous le titre (ex: "Mariama Diallo — APT-005"), utile quand la
  // modale est ouverte depuis un contexte qui n'affiche pas déjà le bail concerné.
  @Input() contextLabel?: string;
  @Output() close = new EventEmitter<void>();
  @Output() paymentSuccess = new EventEmitter<FacturePayment>();

  private fb = inject(FormBuilder);
  private paymentService = inject(PaymentService);

  paymentForm: FormGroup;
  isSubmitting = false;
  errorMessage = '';

  methods: { id: PaymentMethod, label: string, icon: string }[] = [
    { id: 'mobile_money_manual', label: 'Mobile Money', icon: 'lucideSmartphone' },
    { id: 'cash', label: 'Espèces', icon: 'lucideBanknote' },
    { id: 'bank_transfer', label: 'Virement', icon: 'lucideLandmark' },
    { id: 'cheque', label: 'Chèque', icon: 'lucideCreditCard' }
  ];

  constructor() {
    const today = new Date().toISOString().substring(0, 10);

    this.paymentForm = this.fb.group({
      amount: [0, [Validators.required, Validators.min(1)]],
      method: ['mobile_money_manual', Validators.required],
      paid_at: [today, Validators.required],
      notes: ['']
    });
  }

  ngOnInit() {
    if (this.balanceDue > 0) {
      this.paymentForm.patchValue({ amount: this.balanceDue });
    }
  }

  onClose() {
    this.close.emit();
  }

  onSubmit() {
    if (this.paymentForm.invalid) return;

    this.isSubmitting = true;
    this.errorMessage = '';

    const payment$ = this.factureId
      ? this.paymentService.createPaymentForFacture(
          this.factureId,
          this.paymentForm.value as CreateFacturePaymentPayload,
        )
      : this.paymentService.createPayment({
          ...this.paymentForm.value,
          contract_id: this.contractId,
        } as CreateRentPaymentPayload);

    payment$.subscribe({
      next: (res) => {
        this.isSubmitting = false;
        this.paymentSuccess.emit(res.data);
      },
      error: (err) => {
        this.isSubmitting = false;
        // Ex: "Le montant versé (…) dépasse le reste dû sur ce bail (…)."
        this.errorMessage = err?.error?.message ?? 'Erreur lors de l\'enregistrement du paiement.';
      }
    });
  }
}
