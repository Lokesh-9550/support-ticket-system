import './EmptyState.css';
import { IconAlert, IconRefresh } from './icons';

/**
 * Error state for failed data loads. States what happened and offers a retry.
 * Reuses the empty-state layout with a danger accent.
 */
export default function ErrorState({
  title = 'We couldn’t load this',
  message = 'The request failed. Check your connection and try again.',
  onRetry,
  retryLabel = 'Try again',
}) {
  return (
    <div className="empty-state empty-state--error">
      <div className="empty-state__icon">
        <IconAlert size={26} />
      </div>
      <h3 className="empty-state__title">{title}</h3>
      <p className="empty-state__desc">{message}</p>
      {onRetry && (
        <div className="empty-state__action">
          <button type="button" className="btn" onClick={onRetry}>
            <IconRefresh size={16} />
            {retryLabel}
          </button>
        </div>
      )}
    </div>
  );
}
