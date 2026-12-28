import { Component, Input, OnInit, OnDestroy, computed, inject, signal } from '@angular/core';
import { CommonModule, DatePipe } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { NgIconComponent, provideIcons } from '@ng-icons/core';
import {
  lucideHandshake,
  lucideFileSignature,
  lucidePencil,
  lucideCalendarX,
  lucideHistory,
  lucideX,
  lucideSave,
} from '@ng-icons/lucide';
import { Subject, takeUntil } from 'rxjs';

import { IMandate } from '../../models/mandate.model';
import { MandateService } from '../../services/mandate.service';
import { ToastService } from '../../../../shared/services/toast.service';
import { HasPermissionDirective } from '../../../../shared/directives/has-permission.directive';
import { MandateModal } from '../modals/mandate-modal/mandate-modal';

@Component({
  selector: 'app-property-mandate-card',
  standalone: true,
  imports: [CommonModule, FormsModule, DatePipe, RouterLink, NgIconComponent, HasPermissionDirective, MandateModal],
  templateUrl: './property-mandate-card.html',
  viewProviders: [
    provideIcons({
      lucideHandshake,
      lucideFileSignature,
      lucidePencil,
      lucideCalendarX,
      lucideHistory,
      lucideX,
      lucideSave,
    }),
  ],
})
export class PropertyMandateCard implements OnInit, OnDestroy {
  @Input({ required: true }) propertyId!: number;
  @Input() mandate: IMandate | null = null;

  private readonly service  = inject(MandateService);
  private readonly toast    = inject(ToastService);
  private readonly destroy$ = new Subject<void>();

  // ── État ──────────────────────────────────────────────────────
  showAssignModal = signal(false);
  showEndPrompt   = signal(false);
  endingOn        = signal<string>(new Date().toISOString().slice(0, 10));
  ending          = signal(false);
  endError        = signal<string | null>(null);

  showHistory  = signal(false);
  history      = signal<IMandate[] | null>(null);
  loadingHistory = signal(false);

  currentMandate = signal<IMandate | null>(null);

  statusLabel = computed(() => {
    const m = this.currentMandate();
    return m ? { upcoming: 'À venir', running: 'En cours', ended: 'Terminé' }[m.status] : '';
  });

  ngOnInit(): void {
    this.currentMandate.set(this.mandate);
  }

  ngOnDestroy(): void {
    this.destroy$.next();
    this.destroy$.complete();
  }

  // ── Historique ────────────────────────────────────────────────
  toggleHistory(): void {
    this.showHistory.update((v) => !v);
    if (this.showHistory() && this.history() === null) {
      this.loadingHistory.set(true);
      this.service.findHistory(this.propertyId)
        .pipe(takeUntil(this.destroy$))
        .subscribe({
          next: (res) => {
            this.history.set(res.data);
            this.loadingHistory.set(false);
          },
          error: () => this.loadingHistory.set(false),
        });
    }
  }

  // ── Confier / Corriger ───────────────────────────────────────
  openAssign(): void {
    this.showAssignModal.set(true);
  }

  openCorrect(): void {
    this.showAssignModal.set(true);
  }

  closeAssignModal(): void {
    this.showAssignModal.set(false);
  }

  onMandateSaved(mandate: IMandate): void {
    this.currentMandate.set(mandate);
    this.mandate = mandate;
    this.showAssignModal.set(false);
    this.history.set(null);
    this.toast.success('Mandat enregistré.');
  }

  // ── Mettre fin ────────────────────────────────────────────────
  openEndPrompt(): void {
    this.endingOn.set(new Date().toISOString().slice(0, 10));
    this.endError.set(null);
    this.showEndPrompt.set(true);
  }

  closeEndPrompt(): void {
    this.showEndPrompt.set(false);
  }

  confirmEnd(): void {
    const m = this.currentMandate();
    if (!m || this.ending()) return;

    this.ending.set(true);
    this.endError.set(null);

    this.service.end(m.id, this.endingOn())
      .pipe(takeUntil(this.destroy$))
      .subscribe({
        next: (res) => {
          this.ending.set(false);
          this.showEndPrompt.set(false);
          this.currentMandate.set(res.data.status === 'ended' ? null : res.data);
          this.mandate = this.currentMandate();
          this.history.set(null);
          this.toast.success('Mandat terminé.');
        },
        error: (err) => {
          this.ending.set(false);
          this.endError.set(err?.error?.message ?? 'Erreur lors de la clôture du mandat.');
        },
      });
  }
}
