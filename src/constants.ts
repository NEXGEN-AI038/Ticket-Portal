import type { Priority, TicketStatus, Category, Role } from '@/types';

export const PRIORITIES: Priority[] = ['Low', 'Medium', 'High', 'Urgent'];
export const STATUSES: TicketStatus[] = [
  'Open',
  'In Progress',
  'On Hold',
  'Waiting on Customer',
  'Resolved',
  'Closed',
];

/** Statuses that end the ticket and require closure details. */
export const CLOSING_STATUSES: TicketStatus[] = ['Resolved', 'Closed'];
/** Statuses that pause the SLA clock. */
export const PAUSED_STATUSES: TicketStatus[] = ['On Hold', 'Waiting on Customer'];
export const CATEGORIES: Category[] = [
  'General Inquiry',
  'Bug Report',
  'Feature Request',
  'Billing',
  'Technical Issue',
  'Account',
];

export const PRIORITY_COLORS: Record<Priority, string> = {
  Low: 'bg-gray-100 text-gray-700 dark:bg-gray-700 dark:text-gray-300',
  Medium: 'bg-blue-100 text-blue-700 dark:bg-blue-900/40 dark:text-blue-300',
  High: 'bg-amber-100 text-amber-700 dark:bg-amber-900/40 dark:text-amber-300',
  Urgent: 'bg-red-100 text-red-700 dark:bg-red-900/40 dark:text-red-300',
};

export const PRIORITY_DOT: Record<Priority, string> = {
  Low: 'bg-gray-400',
  Medium: 'bg-blue-500',
  High: 'bg-amber-500',
  Urgent: 'bg-red-500',
};

export const STATUS_COLORS: Record<TicketStatus, string> = {
  Open: 'bg-blue-100 text-blue-700 dark:bg-blue-900/40 dark:text-blue-300',
  'In Progress': 'bg-purple-100 text-purple-700 dark:bg-purple-900/40 dark:text-purple-300',
  'On Hold': 'bg-orange-100 text-orange-700 dark:bg-orange-900/40 dark:text-orange-300',
  'Waiting on Customer': 'bg-amber-100 text-amber-700 dark:bg-amber-900/40 dark:text-amber-300',
  Resolved: 'bg-green-100 text-green-700 dark:bg-green-900/40 dark:text-green-300',
  Closed: 'bg-gray-200 text-gray-700 dark:bg-gray-700 dark:text-gray-300',
};

export const STATUS_DOT: Record<TicketStatus, string> = {
  Open: 'bg-blue-500',
  'In Progress': 'bg-purple-500',
  'On Hold': 'bg-orange-500',
  'Waiting on Customer': 'bg-amber-500',
  Resolved: 'bg-green-500',
  Closed: 'bg-gray-400',
};

export const ROLE_BADGE: Record<Role, { label: string; class: string }> = {
  admin: { label: 'Admin', class: 'bg-brand-100 text-brand-700 dark:bg-brand-950/40 dark:text-brand-300' },
  agent: { label: 'Agent', class: 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300' },
  client: { label: 'Client', class: 'bg-amber-100 text-amber-700 dark:bg-amber-950/40 dark:text-amber-300' },
};
