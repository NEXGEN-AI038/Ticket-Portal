export type Role = 'client' | 'agent' | 'admin';

export type Priority = 'Low' | 'Medium' | 'High' | 'Urgent';

export type TicketStatus =
  | 'Open'
  | 'In Progress'
  | 'Waiting on Customer'
  | 'Resolved'
  | 'Closed';

export type Category =
  | 'General Inquiry'
  | 'Bug Report'
  | 'Feature Request'
  | 'Billing'
  | 'Technical Issue'
  | 'Account';
