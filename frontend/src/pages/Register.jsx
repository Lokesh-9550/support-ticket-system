import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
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
  IconBuilding,
  IconUser,
  IconArrowRight,
} from '../components/icons';

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export default function Register() {
  const { register } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();

  const [form, setForm] = useState({
    organization_name: '',
    first_name: '',
    last_name: '',
    email: '',
    password: '',
  });
  const [showPw, setShowPw] = useState(false);
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  function update(key) {
    return (e) => setForm((f) => ({ ...f, [key]: e.target.value }));
  }

  function validate() {
    if (!form.organization_name.trim()) return 'Give your organization a name.';
    if (!form.first_name.trim() || !form.last_name.trim())
      return 'Enter your first and last name.';
    if (!EMAIL_RE.test(form.email.trim())) return 'Enter a valid email address.';
    if (form.password.length < 8)
      return 'Choose a password with at least 8 characters.';
    return '';
  }

  async function handleSubmit(e) {
    e.preventDefault();
    if (submitting) return;

    const validationError = validate();
    if (validationError) {
      setError(validationError);
      return;
    }

    setError('');
    setSubmitting(true);
    try {
      const user = await register({
        organization_name: form.organization_name.trim(),
        first_name: form.first_name.trim(),
        last_name: form.last_name.trim(),
        email: form.email.trim(),
        password: form.password,
      });
      toast.success(`Workspace created. Welcome, ${user.first_name || 'admin'}.`);
      navigate('/dashboard', { replace: true });
    } catch (err) {
      setError(
        extractError(err, 'We couldn’t create your workspace. Please try again.'),
      );
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="auth">
      <AuthBrandPanel
        title="Stand up a support desk in minutes."
        subtitle="Create your organization and you’ll be its first admin — invite agents, add categories, and start taking tickets right away."
      />

      <main className="auth__panel">
        <div className="auth__form-wrap">
          <div className="auth__form-head">
            <h1>Create your workspace</h1>
            <p className="muted">
              This sets up a new organization with you as the admin.
            </p>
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
              <label className="label" htmlFor="org">
                Organization name
              </label>
              <div className="input-group">
                <span className="input-icon">
                  <IconBuilding size={16} />
                </span>
                <input
                  id="org"
                  className="input"
                  type="text"
                  placeholder="Acme Inc."
                  value={form.organization_name}
                  onChange={update('organization_name')}
                  disabled={submitting}
                />
              </div>
            </div>

            <div className="auth__grid-2">
              <div className="field">
                <label className="label" htmlFor="first">
                  First name
                </label>
                <div className="input-group">
                  <span className="input-icon">
                    <IconUser size={16} />
                  </span>
                  <input
                    id="first"
                    className="input"
                    type="text"
                    autoComplete="given-name"
                    placeholder="Jordan"
                    value={form.first_name}
                    onChange={update('first_name')}
                    disabled={submitting}
                  />
                </div>
              </div>
              <div className="field">
                <label className="label" htmlFor="last">
                  Last name
                </label>
                <input
                  id="last"
                  className="input"
                  type="text"
                  autoComplete="family-name"
                  placeholder="Rivera"
                  value={form.last_name}
                  onChange={update('last_name')}
                  disabled={submitting}
                />
              </div>
            </div>

            <div className="field">
              <label className="label" htmlFor="reg-email">
                Work email
              </label>
              <div className="input-group">
                <span className="input-icon">
                  <IconMail size={16} />
                </span>
                <input
                  id="reg-email"
                  className="input"
                  type="email"
                  autoComplete="email"
                  placeholder="you@company.com"
                  value={form.email}
                  onChange={update('email')}
                  disabled={submitting}
                />
              </div>
            </div>

            <div className="field">
              <label className="label" htmlFor="reg-password">
                Password
              </label>
              <div className="input-group">
                <span className="input-icon">
                  <IconLock size={16} />
                </span>
                <input
                  id="reg-password"
                  className="input"
                  type={showPw ? 'text' : 'password'}
                  autoComplete="new-password"
                  placeholder="At least 8 characters"
                  value={form.password}
                  onChange={update('password')}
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
              <span className="field-hint">Use at least 8 characters.</span>
            </div>

            <button
              type="submit"
              className="btn btn-primary btn-lg btn-block auth__submit"
              disabled={submitting}
            >
              {submitting ? (
                <>
                  <Spinner size={16} /> Creating workspace…
                </>
              ) : (
                <>
                  Create workspace <IconArrowRight size={16} />
                </>
              )}
            </button>
          </form>

          <p className="auth__alt">
            Already have an account? <Link to="/login">Sign in</Link>
          </p>
        </div>
      </main>
    </div>
  );
}
