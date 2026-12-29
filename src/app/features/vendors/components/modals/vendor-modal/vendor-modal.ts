import { Component, Input, OnInit, OnDestroy, output, signal, computed, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { NgIconComponent, provideIcons } from '@ng-icons/core';
import {
  lucideX,
  lucideSave,
  lucideHammer,
  lucidePhone,
  lucideAlignLeft,
  lucideWrench,
  lucideZap,
  lucideWind,
  lucideKey,
  lucidePaintbrush,
  lucideCircleHelp,
} from '@ng-icons/lucide';
import { Subject, takeUntil } from 'rxjs';

import { TicketCategory } from '../../../../tickets/models/ticket.model';
import { getTicketCategoryLabel } from '../../../../tickets/utils/ticket.utils';
import { IVendor, CreateVendorPayload, emptyVendorForm, vendorToUpdatePayload, UpdateVendorPayload } from '../../../models/vendor.model';
import { VendorService } from '../../../services/vendor.service';

const SPECIALTY_ICONS: Record<TicketCategory, string> = {
  plumbing: 'lucideWrench',
  electrical: 'lucideZap',
  air_conditioning: 'lucideWind',
  carpentry: 'lucideHammer',
  locksmith: 'lucideKey',
  painting: 'lucidePaintbrush',
  other: 'lucideCircleHelp',
};

@Component({
  selector: 'app-vendor-modal',
  standalone: true,
  imports: [CommonModule, FormsModule, NgIconComponent],
  templateUrl: './vendor-modal.html',
  viewProviders: [
    provideIcons({
      lucideX,
      lucideSave,
      lucideHammer,
      lucidePhone,
      lucideAlignLeft,
      lucideWrench,
      lucideZap,
      lucideWind,
      lucideKey,
      lucidePaintbrush,
      lucideCircleHelp,
    }),
  ],
})
export class VendorModal implements OnInit, OnDestroy {
  // null = création, IVendor = modification
  @Input() vendor: IVendor | null = null;

  readonly saved = output<IVendor>();
  readonly cancel = output<void>();

  private readonly service = inject(VendorService);
  private readonly destroy$ = new Subject<void>();

  saving = signal(false);
  error = signal<string | null>(null);

  form = signal<CreateVendorPayload>(emptyVendorForm());

  readonly specialtyOptions: { value: TicketCategory; label: string; icon: string }[] = (
    ['plumbing', 'electrical', 'air_conditioning', 'carpentry', 'locksmith', 'painting', 'other'] as TicketCategory[]
  ).map((value) => ({ value, label: getTicketCategoryLabel(value), icon: SPECIALTY_ICONS[value] }));

  isEdit = computed(() => !!this.vendor);
  title = computed(() => (this.isEdit() ? 'Modifier le prestataire' : 'Ajouter un prestataire'));

  isValid = computed(() => {
    const f = this.form();
    return f.nom.trim() !== '' && f.telephone.trim() !== '' && f.specialties.length > 0;
  });

  ngOnInit(): void {
    this.saving.set(false);
    this.error.set(null);
    this.form.set(this.vendor ? vendorToUpdatePayload(this.vendor) : emptyVendorForm());
  }

  ngOnDestroy(): void {
    this.destroy$.next();
    this.destroy$.complete();
  }

  toggleSpecialty(value: TicketCategory): void {
    this.form.update((f) => {
      const has = f.specialties.includes(value);
      return { ...f, specialties: has ? f.specialties.filter((s) => s !== value) : [...f.specialties, value] };
    });
  }

  save(): void {
    if (!this.isValid() || this.saving()) return;

    this.saving.set(true);
    this.error.set(null);

    const f = this.form();
    const payload: CreateVendorPayload = { ...f, notes: f.notes?.trim() || null };

    const request$ = this.vendor
      ? this.service.update({ id: this.vendor.id, ...payload } as UpdateVendorPayload)
      : this.service.create(payload);

    request$.pipe(takeUntil(this.destroy$)).subscribe({
      next: (response) => {
        this.saving.set(false);
        this.saved.emit(response.data);
      },
      error: (err) => {
        this.saving.set(false);
        this.error.set(err?.error?.message ?? "Erreur lors de l'enregistrement.");
      },
    });
  }

  close(): void {
    this.cancel.emit();
  }
}
