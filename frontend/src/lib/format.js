/**
 * Formatting helpers. All are defensive: they accept possibly-missing values
 * and never throw, so pages can call them directly on API data.
 */

const dateFmt = new Intl.DateTimeFormat('en-US', {
  year: 'numeric',
  month: 'short',
  day: 'numeric',
});

const dateTimeFmt = new Intl.DateTimeFormat('en-US', {
  year: 'numeric',
  month: 'short',
  day: 'numeric',
  hour: 'numeric',
  minute: '2-digit',
});

const relFmt = new Intl.RelativeTimeFormat('en', { numeric: 'auto' });

function toDate(value) {
  if (!value) return null;
  const d = new Date(value);
  return Number.isNaN(d.getTime()) ? null : d;
}

/** "Aug 27, 2026" */
export function formatDate(value) {
  const d = toDate(value);
  return d ? dateFmt.format(d) : '—';
}

/** "Aug 27, 2026, 3:45 PM" */
export function formatDateTime(value) {
  const d = toDate(value);
  return d ? dateTimeFmt.format(d) : '—';
}

/** "2 hours ago", "just now", "in 3 days" */
export function formatRelative(value) {
  const d = toDate(value);
  if (!d) return '';
  const diffMs = d.getTime() - Date.now();
  const sign = Math.sign(diffMs) || 1;
  const abs = Math.abs(diffMs);

  const minute = 60000;
  const hour = 60 * minute;
  const day = 24 * hour;
  const month = 30 * day;
  const year = 365 * day;

  if (abs < minute) return 'just now';
  if (abs < hour) return relFmt.format(sign * Math.round(abs / minute), 'minute');
  if (abs < day) return relFmt.format(sign * Math.round(abs / hour), 'hour');
  if (abs < month) return relFmt.format(sign * Math.round(abs / day), 'day');
  if (abs < year) return relFmt.format(sign * Math.round(abs / month), 'month');
  return relFmt.format(sign * Math.round(abs / year), 'year');
}

/** Turn avg_resolution_hours (number | null) into a compact duration. */
export function formatDuration(hours) {
  if (hours == null || Number.isNaN(Number(hours))) return '—';
  const h = Number(hours);
  if (h <= 0) return '0m';
  if (h < 1) return `${Math.round(h * 60)}m`;
  if (h < 48) {
    const whole = Math.floor(h);
    const mins = Math.round((h - whole) * 60);
    return mins ? `${whole}h ${mins}m` : `${whole}h`;
  }
  const days = Math.floor(h / 24);
  const rem = Math.round(h - days * 24);
  return rem ? `${days}d ${rem}h` : `${days}d`;
}

/** Compact integers, e.g. 1,204. */
export function formatNumber(n) {
  if (n == null || Number.isNaN(Number(n))) return '—';
  return Number(n).toLocaleString('en-US');
}

/** Best available display name for a user-like object. */
export function displayName(person) {
  if (!person) return 'Unknown';
  return (
    person.full_name ||
    [person.first_name, person.last_name].filter(Boolean).join(' ') ||
    person.email ||
    'Unknown'
  );
}

/** Up-to-two-letter initials for avatars. */
export function initials(person) {
  const name = displayName(person);
  if (name === 'Unknown') return '?';
  const parts = name.trim().split(/\s+/);
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}
