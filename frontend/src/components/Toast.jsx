import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useState,
} from 'react';
import { createPortal } from 'react-dom';
import './Toast.css';
import { IconCheckCircle, IconAlert, IconInfo, IconX } from './icons';

/**
 * Lightweight toast notifications.
 *
 * Wrap the app in <ToastProvider> and call const toast = useToast();
 * then toast.success('Saved'), toast.error('...'), toast.info('...').
 */

const ToastContext = createContext(null);

let counter = 0;

const ICONS = {
  success: IconCheckCircle,
  error: IconAlert,
  info: IconInfo,
};

export function ToastProvider({ children }) {
  const [toasts, setToasts] = useState([]);

  const dismiss = useCallback((id) => {
    setToasts((list) => list.filter((t) => t.id !== id));
  }, []);

  const show = useCallback(
    (type, message, options = {}) => {
      counter += 1;
      const id = counter;
      setToasts((list) => [...list, { id, type, message }]);
      const duration = options.duration ?? 4500;
      if (duration > 0) {
        window.setTimeout(() => dismiss(id), duration);
      }
      return id;
    },
    [dismiss],
  );

  const api = useMemo(
    () => ({
      show,
      dismiss,
      success: (message, options) => show('success', message, options),
      error: (message, options) => show('error', message, options),
      info: (message, options) => show('info', message, options),
    }),
    [show, dismiss],
  );

  return (
    <ToastContext.Provider value={api}>
      {children}
      {createPortal(
        <div className="toast-viewport" role="region" aria-label="Notifications">
          {toasts.map((t) => {
            const Icon = ICONS[t.type] || IconInfo;
            return (
              <div key={t.id} className="toast" data-type={t.type} role="status">
                <span className="toast__icon">
                  <Icon size={18} />
                </span>
                <p className="toast__message">{t.message}</p>
                <button
                  type="button"
                  className="toast__close"
                  onClick={() => dismiss(t.id)}
                  aria-label="Dismiss notification"
                >
                  <IconX size={15} />
                </button>
              </div>
            );
          })}
        </div>,
        document.body,
      )}
    </ToastContext.Provider>
  );
}

export function useToast() {
  const ctx = useContext(ToastContext);
  if (!ctx) {
    throw new Error('useToast must be used within a ToastProvider');
  }
  return ctx;
}
