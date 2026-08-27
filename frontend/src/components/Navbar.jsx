import { useEffect, useState } from 'react';
import { Link, NavLink, useLocation, useNavigate } from 'react-router-dom';
import './Navbar.css';
import { useAuth } from '../context/AuthContext';
import Avatar from './Avatar';
import RoleBadge from './RoleBadge';
import BrandMark from './BrandMark';
import {
  IconDashboard,
  IconTicket,
  IconUsers,
  IconLogOut,
  IconBuilding,
  IconMenu,
  IconX,
} from './icons';
import { displayName } from '../lib/format';

function navClass({ isActive }) {
  return isActive ? 'nav-link nav-link--active' : 'nav-link';
}

export default function Navbar() {
  const { user, isStaff, logout } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [menuOpen, setMenuOpen] = useState(false);

  // Close the mobile menu whenever the route changes.
  useEffect(() => {
    setMenuOpen(false);
  }, [location.pathname]);

  function handleLogout() {
    logout();
    navigate('/login', { replace: true });
  }

  const org = user && user.organization ? user.organization.name : null;

  const links = (
    <>
      <NavLink to="/dashboard" className={navClass}>
        <IconDashboard size={17} />
        Dashboard
      </NavLink>
      <NavLink to="/tickets" className={navClass}>
        <IconTicket size={17} />
        Tickets
      </NavLink>
      {isStaff && (
        <NavLink to="/workspace" className={navClass}>
          <IconUsers size={17} />
          Workspace
        </NavLink>
      )}
    </>
  );

  return (
    <header className="navbar">
      <div className="navbar__inner container">
        <div className="navbar__left">
          <Link to="/dashboard" className="brand" aria-label="Helpdesk home">
            <BrandMark />
            <span className="brand__name">Helpdesk</span>
          </Link>
          <nav className="navbar__links" aria-label="Primary">
            {links}
          </nav>
        </div>

        <div className="navbar__right">
          {org && (
            <span className="navbar__org">
              <IconBuilding size={15} />
              <span className="truncate">{org}</span>
            </span>
          )}
          <div className="navbar__me">
            <Avatar person={user} size={34} />
            <span className="navbar__me-text">
              <span className="navbar__me-name">{displayName(user)}</span>
              <RoleBadge role={user && user.role} />
            </span>
          </div>
          <button
            type="button"
            className="btn btn-ghost btn-icon navbar__logout"
            onClick={handleLogout}
            title="Log out"
            aria-label="Log out"
          >
            <IconLogOut size={18} />
          </button>
        </div>

        <button
          type="button"
          className="btn btn-ghost btn-icon navbar__toggle"
          onClick={() => setMenuOpen((v) => !v)}
          aria-expanded={menuOpen}
          aria-label={menuOpen ? 'Close menu' : 'Open menu'}
        >
          {menuOpen ? <IconX size={20} /> : <IconMenu size={20} />}
        </button>
      </div>

      {menuOpen && (
        <div className="navbar__drawer">
          <div className="navbar__drawer-user">
            <Avatar person={user} size={40} />
            <div>
              <div className="navbar__me-name">{displayName(user)}</div>
              <div className="row" style={{ gap: 'var(--space-2)', marginTop: 4 }}>
                <RoleBadge role={user && user.role} />
                {org && <span className="muted navbar__drawer-org">{org}</span>}
              </div>
            </div>
          </div>
          <nav className="navbar__drawer-links" aria-label="Primary">
            {links}
          </nav>
          <button
            type="button"
            className="btn btn-block navbar__drawer-logout"
            onClick={handleLogout}
          >
            <IconLogOut size={17} />
            Log out
          </button>
        </div>
      )}
    </header>
  );
}
