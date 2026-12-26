import { Component, input, output, signal } from '@angular/core';
import { NgIcon, provideIcons } from '@ng-icons/core';
import { lucideKeyRound, lucideCopy, lucideCheck, lucideX } from '@ng-icons/lucide';

@Component({
  selector: 'app-credentials-modal',
  standalone: true,
  imports: [NgIcon],
  templateUrl: './credentials-modal.html',
  viewProviders: [
    provideIcons({ lucideKeyRound, lucideCopy, lucideCheck, lucideX }),
  ],
})
export class CredentialsModal {
  login    = input.required<string>();
  password = input.required<string>();
  message  = input<string>(
    "Remettez ces identifiants au locataire : le mot de passe ne pourra plus être affiché ensuite.",
  );

  closed = output<void>();

  copied = signal<'login' | 'password' | null>(null);

  async copyToClipboard(value: string, field: 'login' | 'password'): Promise<void> {
    await navigator.clipboard.writeText(value);
    this.copied.set(field);
    setTimeout(() => this.copied.set(null), 2000);
  }

  close(): void {
    this.closed.emit();
  }
}
