import './Badge.css';
import { ROLE_LABELS } from '../lib/constants';

/** Compact role tag (Admin / Agent / Customer), colored per role. */
export default function RoleBadge({ role, className = '' }) {
  const label = ROLE_LABELS[role] || role || '—';
  return (
    <span className={`role-badge ${className}`} data-role={role}>
      {label}
    </span>
  );
}
