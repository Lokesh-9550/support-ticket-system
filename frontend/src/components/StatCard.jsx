import './StatCard.css';

/**
 * A single dashboard metric: label, large mono value, optional icon and hint.
 * `accent` tints the icon chip; `loading` shows a skeleton in place of value.
 */
export default function StatCard({
  label,
  value,
  icon,
  hint,
  accent = 'indigo',
  loading = false,
}) {
  return (
    <div className="stat-card" data-accent={accent}>
      <div className="stat-card__top">
        <span className="stat-card__label">{label}</span>
        {icon && <span className="stat-card__icon">{icon}</span>}
      </div>
      {loading ? (
        <div className="skeleton stat-card__skeleton" />
      ) : (
        <div className="stat-card__value mono">{value}</div>
      )}
      {hint && !loading && <div className="stat-card__hint">{hint}</div>}
    </div>
  );
}
