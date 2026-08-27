import './EmptyState.css';

/**
 * A friendly empty/zero-data state: an icon, a title, a short direction, and
 * an optional call to action. Copy should tell the reader what to do next.
 */
export default function EmptyState({ icon, title, description, action }) {
  return (
    <div className="empty-state">
      {icon && <div className="empty-state__icon">{icon}</div>}
      <h3 className="empty-state__title">{title}</h3>
      {description && <p className="empty-state__desc">{description}</p>}
      {action && <div className="empty-state__action">{action}</div>}
    </div>
  );
}
