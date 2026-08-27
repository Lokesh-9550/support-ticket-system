import './Badge.css';
import { PRIORITY_LABELS } from '../lib/constants';

/**
 * Color-coded priority pill. Colors come from the [data-priority] selector in
 * Badge.css and match the priority "spine" used on ticket rows/detail.
 */
export default function PriorityBadge({ priority }) {
  const label = PRIORITY_LABELS[priority] || priority || 'Unknown';
  return (
    <span className="badge badge-priority" data-priority={priority}>
      <span className="badge__dot" aria-hidden="true" />
      {label}
    </span>
  );
}
