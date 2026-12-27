import { TicketCategory, TicketStatus } from '../models/ticket.model';

const TICKET_STATUS_LABELS: Record<TicketStatus, string> = {
  open: 'Ouvert',
  in_progress: 'En cours de traitement',
  resolved: 'Résolu',
  closed: 'Fermé',
};

const TICKET_STATUS_BADGE_CLASSES: Record<TicketStatus, string> = {
  open: 'bg-red-50 text-red-700 border-red-100',
  in_progress: 'bg-amber-50 text-amber-700 border-amber-100',
  resolved: 'bg-green-50 text-green-700 border-green-100',
  closed: 'bg-gray-50 text-gray-500 border-gray-100',
};

const TICKET_STATUS_DOT_CLASSES: Record<TicketStatus, string> = {
  open: 'bg-red-500',
  in_progress: 'bg-amber-400 animate-pulse',
  resolved: 'bg-green-500',
  closed: 'bg-gray-300',
};

const TICKET_CATEGORY_LABELS: Record<TicketCategory, string> = {
  plumbing: 'Plomberie',
  electrical: 'Électricité',
  air_conditioning: 'Climatisation',
  carpentry: 'Menuiserie',
  locksmith: 'Serrurerie',
  painting: 'Peinture',
  other: 'Autre',
};

export function getTicketStatusLabel(status: TicketStatus): string {
  return TICKET_STATUS_LABELS[status] ?? status;
}

export function getTicketStatusBadgeClass(status: TicketStatus): string {
  return TICKET_STATUS_BADGE_CLASSES[status] ?? 'bg-gray-50 text-gray-500 border-gray-100';
}

export function getTicketStatusDotClass(status: TicketStatus): string {
  return TICKET_STATUS_DOT_CLASSES[status] ?? 'bg-gray-300';
}

export function getTicketCategoryLabel(category: TicketCategory): string {
  return TICKET_CATEGORY_LABELS[category] ?? category;
}
