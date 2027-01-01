import { Component, input, output, inject, ChangeDetectionStrategy } from '@angular/core';
import { CommonModule } from '@angular/common';
import { NgIconComponent, provideIcons } from '@ng-icons/core';
import {
  lucideX,
  lucideUser,
  lucideMail,
  lucidePhone,
  lucideShieldCheck,
  lucideBanknote,
  lucideDownload,
  lucideReceipt,
} from '@ng-icons/lucide';

import { ILocationModel } from '../../../models/location.model';
import { LocationHelper } from '../../../utils/location.utils';
import { getInitials as getInitialsFromName } from '../../../../structures/utils/structure.utils';
import { SecureFileService } from '../../../../../shared/services/secure-file.service';

@Component({
  selector: 'app-lease-detail-drawer',
  standalone: true,
  imports: [CommonModule, NgIconComponent],
  templateUrl: './lease-detail-drawer.html',
  viewProviders: [
    provideIcons({
      lucideX,
      lucideUser,
      lucideMail,
      lucidePhone,
      lucideShieldCheck,
      lucideBanknote,
      lucideDownload,
      lucideReceipt,
    }),
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class LeaseDetailDrawer {
  readonly fileService = inject(SecureFileService);

  location = input.required<ILocationModel>();

  closed = output<void>();

  LocationHelper = LocationHelper;

  getInitials(nom?: string, prenom?: string): string {
    return getInitialsFromName(`${prenom ?? ''} ${nom ?? ''}`);
  }

  close(): void {
    this.closed.emit();
  }
}
