/**
 * Shared enums, labels, and option lists that mirror the backend contract.
 * Kept in one place so pages, badges, and charts stay in sync.
 */

export const PAGE_SIZE = 10;

export const STATUS_VALUES = [
  'OPEN',
  'IN_PROGRESS',
  'PENDING',
  'RESOLVED',
  'CLOSED',
];

export const PRIORITY_VALUES = ['LOW', 'MEDIUM', 'HIGH', 'URGENT'];

export const STATUS_OPTIONS = [
  { value: 'OPEN', label: 'Open' },
  { value: 'IN_PROGRESS', label: 'In progress' },
  { value: 'PENDING', label: 'Pending' },
  { value: 'RESOLVED', label: 'Resolved' },
  { value: 'CLOSED', label: 'Closed' },
];

export const PRIORITY_OPTIONS = [
  { value: 'LOW', label: 'Low' },
  { value: 'MEDIUM', label: 'Medium' },
  { value: 'HIGH', label: 'High' },
  { value: 'URGENT', label: 'Urgent' },
];

/** Sort options map 1:1 to the backend `ordering` query values. */
export const ORDERING_OPTIONS = [
  { value: '-created_at', label: 'Newest first' },
  { value: 'created_at', label: 'Oldest first' },
  { value: '-updated_at', label: 'Recently updated' },
  { value: '-priority', label: 'Priority (high to low)' },
  { value: 'priority', label: 'Priority (low to high)' },
  { value: 'status', label: 'Status (A–Z)' },
  { value: '-status', label: 'Status (Z–A)' },
];

export const ROLE_OPTIONS = [
  { value: 'AGENT', label: 'Agent' },
  { value: 'CUSTOMER', label: 'Customer' },
];

export const ROLE_LABELS = {
  ADMIN: 'Admin',
  AGENT: 'Agent',
  CUSTOMER: 'Customer',
};

export const STATUS_LABELS = Object.fromEntries(
  STATUS_OPTIONS.map((o) => [o.value, o.label]),
);

export const PRIORITY_LABELS = Object.fromEntries(
  PRIORITY_OPTIONS.map((o) => [o.value, o.label]),
);

/** Chart fills — harmonized with the badge palette in theme.css. */
export const STATUS_CHART_COLORS = {
  OPEN: '#3b82f6',
  IN_PROGRESS: '#f59e0b',
  PENDING: '#8b5cf6',
  RESOLVED: '#22c55e',
  CLOSED: '#94a3b8',
};

export const PRIORITY_CHART_COLORS = {
  LOW: '#94a3b8',
  MEDIUM: '#3b82f6',
  HIGH: '#f97316',
  URGENT: '#ef4444',
};

export const DEMO_CREDENTIALS = {
  admin: { email: 'admin@acme.test', password: 'demo12345' },
  agent: { email: 'agent@acme.test', password: 'demo12345' },
  customer: { email: 'customer@acme.test', password: 'demo12345' },
};
