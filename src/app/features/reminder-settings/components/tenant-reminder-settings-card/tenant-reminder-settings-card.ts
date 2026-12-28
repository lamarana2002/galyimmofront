import { ChangeDetectionStrategy, Component, OnDestroy, OnInit, inject, input, signal } from '@angular/core';
import { NgIconComponent, provideIcons } from '@ng-icons/core';
import { lucideBellRing, lucideChevronDown } from '@ng-icons/lucide';
import { Subject, takeUntil } from 'rxjs';

import { ToastService } from '../../../../shared/services/toast.service';
import { ReminderOverrideFields } from '../reminder-override-fields/reminder-override-fields';
import { IReminderSettingsOverrides, IReminderSettingsScoped } from '../../models/reminder-settings.model';
import { ReminderSettingsService } from '../../services/reminder-settings.service';

@Component({
  selector: 'app-tenant-reminder-settings-card',
  standalone: true,
  imports: [NgIconComponent, ReminderOverrideFields],
  templateUrl: './tenant-reminder-settings-card.html',
  viewProviders: [provideIcons({ lucideBellRing, lucideChevronDown })],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class TenantReminderSettingsCard implements OnInit, OnDestroy {
  locataireId = input.required<number>();

  private readonly service = inject(ReminderSettingsService);
  private readonly toast = inject(ToastService);
  private readonly destroy$ = new Subject<void>();

  expanded = signal(false);
  loading = signal(true);
  saving = signal(false);
  settings = signal<IReminderSettingsScoped | null>(null);

  ngOnInit(): void {
    this.load();
  }

  toggle(): void {
    this.expanded.update((v) => !v);
  }

  ngOnDestroy(): void {
    this.destroy$.next();
    this.destroy$.complete();
  }

  load(): void {
    this.loading.set(true);
    this.service
      .getTenant(this.locataireId())
      .pipe(takeUntil(this.destroy$))
      .subscribe({
        next: (res) => {
          this.settings.set(res.data);
          this.loading.set(false);
        },
        error: () => this.loading.set(false),
      });
  }

  onSave(payload: IReminderSettingsOverrides): void {
    this.saving.set(true);
    this.service
      .updateTenant(this.locataireId(), payload)
      .pipe(takeUntil(this.destroy$))
      .subscribe({
        next: (res) => {
          this.settings.set(res.data);
          this.saving.set(false);
          this.toast.success('Réglages des rappels mis à jour.');
        },
        error: (err) => {
          this.saving.set(false);
          this.toast.error(err?.error?.message ?? 'Erreur lors de la mise à jour.');
        },
      });
  }
}
