import { Fragment } from 'react';
import BrandMark from './BrandMark';
import StatusBadge from './StatusBadge';
import { IconZap, IconUsers, IconCheckCircle, IconChevronRight } from './icons';
import { STATUS_VALUES } from '../lib/constants';

/**
 * Left-hand marketing panel for the auth pages. Presentational only; relies on
 * the auth styles imported by the Login/Register pages that render it.
 */
export default function AuthBrandPanel({ title, subtitle }) {
  return (
    <aside className="auth__brand">
      <div className="auth__logo">
        <BrandMark size={30} />
        Helpdesk
      </div>

      <div>
        <h2 className="auth__hero-title">{title}</h2>
        <p className="auth__hero-sub">{subtitle}</p>

        <ul className="auth__features">
          <li className="auth__feature">
            <span className="auth__feature-icon">
              <IconZap size={17} />
            </span>
            <span>
              <strong>Triage in seconds.</strong> Filter, sort, and assign
              without losing the thread.
            </span>
          </li>
          <li className="auth__feature">
            <span className="auth__feature-icon">
              <IconUsers size={17} />
            </span>
            <span>
              <strong>One workspace per team.</strong> Roles keep customers,
              agents, and admins in their lane.
            </span>
          </li>
          <li className="auth__feature">
            <span className="auth__feature-icon">
              <IconCheckCircle size={17} />
            </span>
            <span>
              <strong>Resolve with context.</strong> Every ticket carries its
              full history and internal notes.
            </span>
          </li>
        </ul>
      </div>

      <div>
        <div className="auth__flow">
          <span className="auth__flow-label">The lifecycle of every ticket</span>
          {STATUS_VALUES.map((status, i) => (
            <Fragment key={status}>
              <StatusBadge status={status} />
              {i < STATUS_VALUES.length - 1 && (
                <span className="auth__flow-arrow">
                  <IconChevronRight size={14} />
                </span>
              )}
            </Fragment>
          ))}
        </div>
        <p className="auth__footnote" style={{ marginTop: 'var(--space-6)' }}>
          Built for support teams that keep every request moving.
        </p>
      </div>
    </aside>
  );
}
