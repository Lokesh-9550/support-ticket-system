import './Badge.css';
import { STATUS_LABELS } from '../lib/constants';

/**
 * Color-coded status pill. Colors are driven by the [data-status] selector in
 * Badge.css so they stay consistent everywhere a status appears.
 */
export default function StatusBadge({ status }) {
  const label = STATUS_LABELS[status] || status || 'Unknown';
  return (
    <span className="badge badge-status" data-status={status}>
      <span className="badge__dot" aria-hidden="true" />
      {label}
    </span>
  );
}
