import { useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import './Modal.css';
import { IconX } from './icons';

/**
 * Accessible modal dialog rendered in a portal.
 * - Locks body scroll while open.
 * - Closes on Escape and (optionally) on overlay click.
 * - Moves focus into the dialog and restores it on close.
 */
export default function Modal({
  open,
  onClose,
  title,
  description,
  children,
  footer,
  size = 'md',
  closeOnOverlay = true,
}) {
  const dialogRef = useRef(null);
  const lastFocused = useRef(null);

  useEffect(() => {
    if (!open) return undefined;

    lastFocused.current = document.activeElement;
    const { body } = document;
    const prevOverflow = body.style.overflow;
    body.style.overflow = 'hidden';

    function onKey(e) {
      if (e.key === 'Escape' && onClose) onClose();
    }
    document.addEventListener('keydown', onKey);

    const focusTimer = window.setTimeout(() => {
      if (dialogRef.current) dialogRef.current.focus();
    }, 0);

    return () => {
      document.removeEventListener('keydown', onKey);
      body.style.overflow = prevOverflow;
      window.clearTimeout(focusTimer);
      if (lastFocused.current instanceof HTMLElement) {
        lastFocused.current.focus();
      }
    };
  }, [open, onClose]);

  if (!open) return null;

  const titleId = 'modal-title';

  return createPortal(
    <div
      className="modal-overlay"
      onMouseDown={(e) => {
        if (closeOnOverlay && e.target === e.currentTarget && onClose) onClose();
      }}
    >
      <div
        className={`modal modal--${size}`}
        role="dialog"
        aria-modal="true"
        aria-labelledby={title ? titleId : undefined}
        ref={dialogRef}
        tabIndex={-1}
      >
        <div className="modal__head">
          <div className="modal__heading">
            {title && (
              <h2 id={titleId} className="modal__title">
                {title}
              </h2>
            )}
            {description && <p className="modal__desc">{description}</p>}
          </div>
          {onClose && (
            <button
              type="button"
              className="btn btn-ghost btn-icon modal__close"
              onClick={onClose}
              aria-label="Close dialog"
            >
              <IconX size={18} />
            </button>
          )}
        </div>

        <div className="modal__body">{children}</div>

        {footer && <div className="modal__foot">{footer}</div>}
      </div>
    </div>,
    document.body,
  );
}
