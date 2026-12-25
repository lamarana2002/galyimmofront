export function formatPaymentPeriod(start: string | undefined | null, end: string | undefined | null): string {
  if (!start || !end) return 'N/A';
  const d1 = new Date(start);
  const d2 = new Date(end);
  
  const isSameMonth = d1.getMonth() === d2.getMonth() && d1.getFullYear() === d2.getFullYear();
  const isFullMonth = d1.getDate() === 1 && 
    d2.getDate() === new Date(d2.getFullYear(), d2.getMonth() + 1, 0).getDate();

  const monthNames = ['Jan', 'Fév', 'Mar', 'Avr', 'Mai', 'Juin', 'Juil', 'Août', 'Sep', 'Oct', 'Nov', 'Déc'];
  
  if (isSameMonth && isFullMonth) {
    return `${monthNames[d1.getMonth()]} ${d1.getFullYear()}`;
  } else if (isSameMonth) {
    return `Du ${d1.getDate()} au ${d2.getDate()} ${monthNames[d1.getMonth()]} ${d1.getFullYear()}`;
  } else {
    return `${monthNames[d1.getMonth()]} ${d1.getFullYear()} - ${monthNames[d2.getMonth()]} ${d2.getFullYear()}`;
  }
}

import { FactureStatus } from '../models/facture.model';

const FACTURE_STATUS_LABELS: Record<FactureStatus, string> = {
  paid: 'Soldée',
  partial: 'Partiellement payée',
  unpaid: 'En attente',
  cancelled: 'Annulée',
};

const FACTURE_STATUS_DOT_CLASSES: Record<FactureStatus, string> = {
  paid: 'bg-green-500',
  partial: 'bg-amber-400 animate-pulse',
  unpaid: 'bg-amber-400',
  cancelled: 'bg-gray-300',
};

const FACTURE_STATUS_BADGE_CLASSES: Record<FactureStatus, string> = {
  paid: 'bg-green-50 text-green-700 border-green-100',
  partial: 'bg-amber-50 text-amber-700 border-amber-100',
  unpaid: 'bg-amber-50 text-amber-700 border-amber-100',
  cancelled: 'bg-gray-50 text-gray-500 border-gray-100',
};

export function getFactureStatusLabel(status: FactureStatus): string {
  return FACTURE_STATUS_LABELS[status] ?? status;
}

export function getFactureStatusDotClass(status: FactureStatus): string {
  return FACTURE_STATUS_DOT_CLASSES[status] ?? 'bg-gray-300';
}

export function getFactureStatusBadgeClass(status: FactureStatus): string {
  return FACTURE_STATUS_BADGE_CLASSES[status] ?? 'bg-gray-50 text-gray-500 border-gray-100';
}

export function getPaymentMethodLabel(method: string): string {
  const labels: Record<string, string> = {
    'cash': 'Espèces',
    'cheque': 'Chèque',
    'bank_transfer': 'Virement',
    'mobile_money_manual': 'Mobile Money'
  };
  return labels[method] || method;
}
