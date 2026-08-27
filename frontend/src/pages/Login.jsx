import { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import './Auth.css';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../components/Toast';
import { extractError } from '../api/client';
import Spinner from '../components/Spinner';
import AuthBrandPanel from '../components/AuthBrandPanel';
import {
  IconMail,
  IconLock,
  IconEye,
  IconEyeOff,
  IconArrowRight,
} from '../components/icons';
import { DEMO_CREDENTIALS } from '../lib/constants';

export default function Login() {
  const { login } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();
  const location = useLocation();
  const from =
    (location.state && location.state.from && location.state.from.pathname) ||
    '/dashboard';

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPw, setShowPw] = useState(false);
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(e) {
    e.preventDefault();
    if (submitting) return;
    setError('');

    if (!email.trim() || !password) {
      setError('Enter your email and password to continue.');
      return;
    }

    setSubmitting(true);
    try {
      const user = await login(email.trim(), password);
      toast.success(`Welcome back, ${user.first_name || 'there'}.`);
      navigate(from, { replace: true });
    } catch (err) {
      setError(
        extractError(
          err,
          'Those credentials didn’t work. Check your email and password.',
        ),
      );
    } finally {
      setSubmitting(false);
    }
  }

  function fillDemo(kind) {
    const creds = DEMO_CREDENTIALS[kind];
    setEmail(creds.email);
    setPassword(creds.password);
    setError('');
  }

  return (
    <div className="auth">
      <AuthBrandPanel
        title="Welcome back to your support desk."
        subtitle="Sign in to pick up where your team left off — open tickets, live queues, and everything in between."
      />

      <main className="auth__panel">
        <div className="auth__form-wrap">
          <div className="auth__form-head">
            <h1>Sign in</h1>
            <p className="muted">Use your work email and password.</p>
          </div>

          {error && (
            <div className="alert alert-danger" role="alert">
              <span className="alert-icon">
                <IconLock size={16} />
              </span>
              <span>{error}</span>
            </div>
          )}

          <form className="auth__form" onSubmit={handleSubmit} noValidate>
            <div className="field">
              <label className="label" htmlFor="email">
                Email
              </label>
              <div className="input-group">
                <span className="input-icon">
                  <IconMail size={16} />
                </span>
                <input
                  id="email"
                  className="input"
                  type="email"
                  autoComplete="email"
                  placeholder="you@company.com"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  disabled={submitting}
                />
              </div>
            </div>

            <div className="field">
              <label className="label" htmlFor="password">
                Password
              </label>
              <div className="input-group">
                <span className="input-icon">
                  <IconLock size={16} />
                </span>
                <input
                  id="password"
                  className="input"
                  type={showPw ? 'text' : 'password'}
                  autoComplete="current-password"
                  placeholder="••••••••"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  disabled={submitting}
                />
                <button
                  type="button"
                  className="auth__pw-toggle"
                  onClick={() => setShowPw((v) => !v)}
                  aria-label={showPw ? 'Hide password' : 'Show password'}
                >
                  {showPw ? <IconEyeOff size={16} /> : <IconEye size={16} />}
                </button>
              </div>
            </div>

            <button
              type="submit"
              className="btn btn-primary btn-lg btn-block auth__submit"
              disabled={submitting}
            >
              {submitting ? (
                <>
                  <Spinner size={16} /> Signing in…
                </>
              ) : (
                <>
                  Sign in <IconArrowRight size={16} />
                </>
              )}
            </button>
          </form>

          <div className="auth__demo">
            <div className="auth__demo-title">Try a demo account</div>
            <div className="auth__demo-buttons">
              <button
                type="button"
                className="btn btn-sm"
                onClick={() => fillDemo('admin')}
              >
                Admin
              </button>
              <button
                type="button"
                className="btn btn-sm"
                onClick={() => fillDemo('agent')}
              >
                Agent
              </button>
              <button
                type="button"
                className="btn btn-sm"
                onClick={() => fillDemo('customer')}
              >
                Customer
              </button>
            </div>
            <p className="auth__demo-hint">
              Admin is <span className="mono">admin@acme.test</span> /{' '}
              <span className="mono">demo12345</span>. Agent and customer use the
              same password.
            </p>
          </div>

          <p className="auth__alt">
            New to Helpdesk? <Link to="/register">Create an organization</Link>
          </p>
        </div>
      </main>
    </div>
  );
}
